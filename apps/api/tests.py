from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from apps.orders.models import Order
from apps.products.models import Categories, Products

User = get_user_model()


# Semana 11: pruebas de la API de la app móvil. Se ejecutan con
#   python manage.py test
# sobre una base de datos temporal (no tocan db.sqlite3).
class ApiTestBase(TestCase):
    def setUp(self):
        cache.clear()  # los límites de peticiones se cuentan en la caché
        self.pastas = Categories.objects.create(name='Pastas', menu_order=1)
        self.postres = Categories.objects.create(name='Postres', menu_order=2)
        self.vacia = Categories.objects.create(name='Sin stock', menu_order=3)
        self.lasana = Products.objects.create(name='Lasaña', description='x', price=8500,
                                              category=self.pastas)
        self.flan = Products.objects.create(name='Flan', description='x', price=2500,
                                            category=self.postres)
        self.agotado = Products.objects.create(name='Agotado', description='x', price=1000,
                                               category=self.vacia, available=False)
        self.client = APIClient()

    def login_as(self, username):
        user = User.objects.create_user(username=username, password='ClaveSegura.2026')
        token = Token.objects.create(user=user)
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + token.key)
        return user


class MenuApiTests(ApiTestBase):
    def test_productos_sin_sesion_solo_disponibles(self):
        r = self.client.get('/api/productos/')
        self.assertEqual(r.status_code, 200)
        self.assertEqual([p['name'] for p in r.json()], ['Lasaña', 'Flan'])

    def test_filtro_por_categoria(self):
        r = self.client.get(f'/api/productos/?categoria={self.postres.pk}')
        self.assertEqual([p['name'] for p in r.json()], ['Flan'])

    def test_detalle_de_producto_agotado_no_existe(self):
        self.assertEqual(self.client.get(f'/api/productos/{self.lasana.pk}/').status_code, 200)
        self.assertEqual(self.client.get(f'/api/productos/{self.agotado.pk}/').status_code, 404)

    def test_categorias_sin_productos_disponibles_no_aparecen(self):
        r = self.client.get('/api/categorias/')
        self.assertEqual([c['name'] for c in r.json()], ['Pastas', 'Postres'])


class CuentaApiTests(ApiTestBase):
    def test_registro_devuelve_token_y_crea_cliente(self):
        r = self.client.post('/api/usuarios/', {'username': 'cliente1', 'email': 'c@ejemplo.cl',
                                                'password': 'ClaveSegura.2026'})
        self.assertEqual(r.status_code, 201)
        self.assertIn('token', r.json())
        self.assertFalse(User.objects.get(username='cliente1').is_staff)

    def test_registro_rechaza_clave_debil(self):
        r = self.client.post('/api/usuarios/', {'username': 'cliente2', 'password': '1234'})
        self.assertEqual(r.status_code, 400)

    def test_login_entrega_token(self):
        User.objects.create_user(username='cliente3', password='ClaveSegura.2026')
        r = self.client.post('/api/auth/token/', {'username': 'cliente3', 'password': 'ClaveSegura.2026'})
        self.assertEqual(r.status_code, 200)
        self.assertIn('token', r.json())


class PedidosApiTests(ApiTestBase):
    def test_pedido_exige_sesion(self):
        r = self.client.post('/api/pedidos/', {}, format='json')
        self.assertEqual(r.status_code, 401)

    def test_crear_pedido_calcula_total_con_precios_del_servidor(self):
        self.login_as('cliente')
        r = self.client.post('/api/pedidos/', {
            'address': 'Av. Siempre Viva 123',
            # La app no puede fijar el precio: se ignora cualquier precio que envíe.
            'items': [{'product': self.lasana.pk, 'quantity': 2, 'unit_price': 1},
                      {'product': self.flan.pk, 'quantity': 1}],
        }, format='json')
        self.assertEqual(r.status_code, 201)
        body = r.json()
        self.assertEqual(body['total'], 2 * 8500 + 2500)
        self.assertEqual(body['status'], 'pagado')
        self.assertEqual(len(body['items']), 2)

    def test_no_se_puede_pedir_un_producto_agotado(self):
        self.login_as('cliente')
        r = self.client.post('/api/pedidos/', {
            'address': 'Calle 1', 'items': [{'product': self.agotado.pk, 'quantity': 1}],
        }, format='json')
        self.assertEqual(r.status_code, 400)
        self.assertEqual(Order.objects.count(), 0)

    def test_pedido_vacio_o_cantidad_invalida(self):
        self.login_as('cliente')
        vacio = self.client.post('/api/pedidos/', {'address': 'Calle 1', 'items': []}, format='json')
        cero = self.client.post('/api/pedidos/', {
            'address': 'Calle 1', 'items': [{'product': self.flan.pk, 'quantity': 0}],
        }, format='json')
        self.assertEqual(vacio.status_code, 400)
        self.assertEqual(cero.status_code, 400)

    def test_cada_cliente_ve_solo_sus_pedidos(self):
        otro = User.objects.create_user(username='otro', password='ClaveSegura.2026')
        ajeno = Order.objects.create(customer=otro, address='Otra calle', total=0)
        self.login_as('cliente')
        self.client.post('/api/pedidos/', {
            'address': 'Calle 1', 'items': [{'product': self.flan.pk, 'quantity': 1}],
        }, format='json')
        r = self.client.get('/api/pedidos/')
        self.assertEqual(len(r.json()), 1)
        self.assertEqual(self.client.get(f'/api/pedidos/{ajeno.pk}/').status_code, 404)


# Capa de seguridad de la API (semana 11)
class SeguridadApiTests(ApiTestBase):
    def test_login_limitado_a_5_intentos_por_minuto(self):
        datos = {'username': 'nadie', 'password': 'mala'}
        codigos = [self.client.post('/api/auth/token/', datos, format='json').status_code
                   for _ in range(6)]
        self.assertEqual(codigos, [400] * 5 + [429])

    def test_login_entrega_token_nuevo_e_invalida_el_anterior(self):
        User.objects.create_user(username='cliente', password='ClaveSegura.2026')
        datos = {'username': 'cliente', 'password': 'ClaveSegura.2026'}
        t1 = self.client.post('/api/auth/token/', datos, format='json').json()['token']
        t2 = self.client.post('/api/auth/token/', datos, format='json').json()['token']
        self.assertNotEqual(t1, t2)
        self.client.credentials(HTTP_AUTHORIZATION='Token ' + t1)
        self.assertEqual(self.client.get('/api/pedidos/').status_code, 401)

    def test_logout_revoca_el_token(self):
        self.login_as('cliente')
        self.assertEqual(self.client.post('/api/auth/logout/').status_code, 204)
        self.assertEqual(self.client.get('/api/pedidos/').status_code, 401)

    def test_token_vencido_se_rechaza(self):
        self.login_as('cliente')
        Token.objects.update(created=timezone.now() - timedelta(days=8))
        r = self.client.get('/api/pedidos/')
        self.assertEqual(r.status_code, 401)
        self.assertFalse(Token.objects.exists())

    def test_crear_pedidos_limitado_a_10_por_minuto(self):
        self.login_as('cliente')
        pedido = {'address': 'Calle Ficticia 123', 'items': [{'product': self.flan.id, 'quantity': 1}]}
        codigos = [self.client.post('/api/pedidos/', pedido, format='json').status_code
                   for _ in range(11)]
        self.assertEqual(codigos, [201] * 10 + [429])
        # consultar los pedidos no se bloquea por el límite de creación
        self.assertEqual(self.client.get('/api/pedidos/').status_code, 200)

    def test_login_limitado_por_usuario_aunque_cambie_la_ip(self):
        datos = {'username': 'cliente', 'password': 'mala'}
        codigos = [self.client.post('/api/auth/token/', datos, format='json',
                                    HTTP_CF_CONNECTING_IP=f'203.0.113.{i}').status_code
                   for i in range(6)]
        self.assertEqual(codigos, [400] * 5 + [429])

    def test_ip_del_cliente_se_toma_de_cloudflare(self):
        datos = {'username': 'nadie', 'password': 'mala'}
        codigos = [self.client.post('/api/auth/token/', dict(datos, username=f'u{i}'), format='json',
                                    HTTP_CF_CONNECTING_IP='198.51.100.7',
                                    HTTP_X_FORWARDED_FOR=f'198.51.100.7, 10.0.0.{i}').status_code
                   for i in range(6)]
        self.assertEqual(codigos, [400] * 5 + [429])
