from django.contrib.auth import get_user_model
from django.test import TestCase

from apps.products.models import Categories, Products
from .models import Order, OrderItem

User = get_user_model()


# Semana 11: pruebas del panel del local (acceso solo para el personal y pedidos).
class PanelTests(TestCase):
    def setUp(self):
        cat = Categories.objects.create(name='Pastas', menu_order=1)
        self.product = Products.objects.create(name='Lasaña', description='x', price=8500, category=cat)
        self.staff = User.objects.create_user(username='local', password='ClaveSegura.2026', is_staff=True)
        self.customer = User.objects.create_user(username='cliente', password='ClaveSegura.2026')
        self.order = Order.objects.create(customer=self.customer, address='Calle 1', total=8500)
        OrderItem.objects.create(order=self.order, product=self.product, quantity=1, unit_price=8500)

    def test_menu_publico_sin_sesion(self):
        r = self.client.get('/')
        self.assertContains(r, 'Lasaña')

    def test_cliente_no_entra_al_panel(self):
        r = self.client.post('/login/', {'username': 'cliente', 'password': 'ClaveSegura.2026'})
        self.assertContains(r, 'Esta cuenta es de cliente')
        self.client.force_login(self.customer)
        self.assertEqual(self.client.get('/productos/inicio/').status_code, 302)
        self.assertEqual(self.client.get('/pedidos/').status_code, 302)

    def test_local_ve_pedidos_y_cambia_estado(self):
        self.client.force_login(self.staff)
        r = self.client.get('/pedidos/')
        self.assertContains(r, '#%d' % self.order.pk)
        r = self.client.post(f'/pedidos/{self.order.pk}/estado/', {'status': 'en_preparacion'})
        self.assertEqual(r.status_code, 302)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'en_preparacion')

    def test_cambio_de_estado_solo_por_post_y_valido(self):
        self.client.force_login(self.staff)
        self.assertEqual(self.client.get(f'/pedidos/{self.order.pk}/estado/').status_code, 405)
        self.client.post(f'/pedidos/{self.order.pk}/estado/', {'status': 'inventado'})
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'pagado')

    def test_no_se_puede_borrar_producto_con_ventas(self):
        from django.db.models import ProtectedError
        with self.assertRaises(ProtectedError):
            self.product.delete()
