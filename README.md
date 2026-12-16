# FoodPlease — menú, pedidos y app móvil

**Prototipo publicado (Semana 11)**

| Qué | URL |
|---|---|
| App del cliente (Ionic, PWA) | https://foodplease-app.onrender.com |
| Panel del local | https://foodplease-api-1nii.onrender.com/login/ |
| Menú web público | https://foodplease-api-1nii.onrender.com/ |
| API REST | https://foodplease-api-1nii.onrender.com/api/productos/ |

> Plan gratuito de Render: si nadie usó la app en los últimos 15 minutos, la primera carga puede
> tardar hasta un minuto mientras el backend se activa.

CRUD en Django 5.2 para que el local administre los productos de su menú, con un menú
público para el cliente que muestra solo los productos disponibles.
Está basado en el ejemplo `simple-crud-django` de clases (APTC106, UNAB).

## Requisitos
- Python 3.11
- Git
- Windows (PowerShell)

## Instalación (solo la primera vez)

```powershell
git clone <URL_DEL_REPOSITORIO> foodplease
cd foodplease
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py loaddata demo
python manage.py createsuperuser
```

- `loaddata demo` carga datos de ejemplo ficticios (5 categorías y 14 productos) desde
  `apps/products/fixtures/demo.json`.
- `createsuperuser` crea tu propio usuario para entrar al panel. El repositorio no incluye
  usuarios ni la base de datos (`db.sqlite3`).

> Si PowerShell bloquea `Activate.ps1`, ejecuta primero
> `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`.
> Este cambio aplica solo a la ventana abierta.

## Variables de entorno (opcionales)

| Variable | Uso | Valor por defecto |
|---|---|---|
| `DJANGO_SECRET_KEY` | Clave secreta de Django | Se genera una aleatoria en cada arranque (las sesiones se cierran al reiniciar) |
| `DJANGO_DEBUG` | Modo de depuración | `True` |
| `DJANGO_ALLOWED_HOSTS` | Dominios permitidos, separados por coma | vacío (solo local) |
| `DATABASE_URL` | Base de datos (Heroku la crea al agregar Postgres) | SQLite local (`db.sqlite3`) |
| `CORS_ALLOWED_ORIGINS` | Orígenes extra que pueden llamar a la API | servidor de Ionic y Capacitor |
| `TOKEN_TTL_HOURS` | Horas de validez del token de la app | `168` (7 días) |
| `API_RATE_AUTH` | Intentos de inicio de sesión y registro por IP | `5/min` |
| `API_RATE_PEDIDOS` | Pedidos que puede crear un cliente | `10/min` |
| `API_RATE_ANON` / `API_RATE_USER` | Límite general sin sesión / por cliente | `60/min` / `120/min` |
| `API_NUM_PROXIES` | Proxies delante de la app, para leer la IP real del cliente | sin definir |
| `DJANGO_HSTS_SECONDS` | Duración de HSTS cuando `DJANGO_DEBUG=False` | `3600` |

Ejemplo para la ventana actual de PowerShell:

```powershell
$env:DJANGO_SECRET_KEY = "<TU_CLAVE_SECRETA>"
```

## Levantar el servidor
```powershell
.\.venv\Scripts\Activate.ps1
python manage.py runserver
```

| Página | URL |
|---|---|
| Menú público (sin login) | http://127.0.0.1:8000/ |
| Login | http://127.0.0.1:8000/login/ |
| Productos | http://127.0.0.1:8000/productos/inicio/ |
| Categorías | http://127.0.0.1:8000/categorias/ |
| Admin de Django | http://127.0.0.1:8000/admin/ |

## Uso
1. Entra al admin y crea o edita las categorías (por ejemplo Pizzas o Pastas).
2. Inicia sesión en `/login/` con tu superusuario (o desde el link **Administrador** del menú).
3. En **Productos** puedes agregar, ver el detalle, editar y eliminar productos.
   Eliminar pide confirmación antes de borrar.
4. En **Categorías** ves el listado de las categorías creadas en el admin.
   Una categoría con productos no se puede eliminar.
5. Con **Salir** cierras la sesión.

## Pruebas automáticas

```powershell
python manage.py test
```

Ejecuta 24 pruebas del menú, la API, los pedidos, el acceso al panel y la capa de seguridad sobre una base de datos
temporal (no modifica `db.sqlite3`).

## API para la app móvil (Semana 11)

| Método y ruta | Sesión | Uso |
|---|---|---|
| `GET /api/categorias/` | No | Categorías con productos disponibles, en el orden del menú |
| `GET /api/productos/?categoria=<id>` | No | Productos disponibles (filtro por categoría opcional) |
| `GET /api/productos/<id>/` | No | Detalle de un producto disponible |
| `POST /api/usuarios/` | No | Crear cuenta de cliente (`username`, `email`, `password`); devuelve el token |
| `POST /api/auth/token/` | No | Iniciar sesión (`username`, `password`); devuelve un token nuevo e invalida el anterior |
| `POST /api/auth/logout/` | Sí | Cerrar sesión: borra el token en el servidor |
| `POST /api/pedidos/` | Sí | Crear pedido (`address`, `items: [{product, quantity}]`); el total lo calcula el servidor |
| `GET /api/pedidos/` y `GET /api/pedidos/<id>/` | Sí | Pedidos del cliente que inició sesión |

La sesión se envía en el encabezado `Authorization: Token <TOKEN>`. Las cuentas creadas desde
la app son de cliente y no pueden entrar al panel del local; el panel (`/productos/`,
`/categorias/` y `/pedidos/`) es solo para usuarios con `is_staff` (el superusuario lo tiene).

### Capa de seguridad de la API

- **Límites de peticiones** (DRF throttling): 5 intentos de inicio de sesión o registro por minuto
  por IP y 5 intentos de inicio de sesión por minuto para una misma cuenta (aunque cambie la IP), 10 pedidos por minuto por cliente y un límite general de 60/120 peticiones por minuto. Al
  pasarse, la API responde `429` y la app muestra "Hiciste demasiados intentos".
- **Tokens que vencen** (`apps/api/authentication.py`): un token vale 7 días; al vencer se borra y
  la API responde `401`, y la app vuelve al inicio de sesión.
- **Rotación y revocación**: cada inicio de sesión entrega un token nuevo, y "Cerrar sesión" lo borra
  en el servidor.
- **Producción** (`DJANGO_DEBUG=False`): la API responde solo JSON (sin la interfaz navegable de DRF)
  y se activa HSTS, además de HTTPS obligatorio y cookies seguras.

Los límites se cuentan en la caché en memoria del proceso (gunicorn corre con un solo proceso), así
que se reinician cuando el servicio se reinicia.

**¿Por qué no un API Gateway separado?** Con un solo backend, Django REST Framework ya cumple las
funciones de autenticación, autorización y límite de peticiones que haría el gateway; un servicio
más en el plan gratuito sumaba otro arranque lento y otro punto de falla. El gateway (con un
gestor de secretos como Vault) queda como paso siguiente cuando existan servicios separados, por
ejemplo pagos o repartidor.

## App móvil (Ionic React + Capacitor)

Está en la carpeta `app-movil/`. Parte del mockup de Figma Make de la Semana 9 y consume la
API anterior: menú real, búsqueda, carrito, registro e inicio de sesión, pedido con pago
simulado y comprobante, seguimiento del estado (se actualiza cada 10 segundos) y Mis pedidos.

Requiere Node.js 22 o superior. Con el backend corriendo en `http://localhost:8000`:

```bash
cd app-movil
npm install
npm run dev        # abre http://localhost:8100
```

Para apuntar a otro backend, copia `.env.example` como `.env` y cambia `VITE_API_URL`.
Para generar la app Android con Capacitor (requiere Android Studio):

```bash
npm install @capacitor/android
npx cap add android
npm run cap:sync
npx cap open android   # en Android Studio: Build > Build APK
```

## Despliegue en Render (opción usada en la Semana 11)

Heroku eliminó su plan gratuito en 2022, por eso el prototipo se publica en Render, que usa el
mismo modelo del tutorial del curso (despliegue desde Git, Procfile/comando de inicio y
variables de entorno), con la base de datos PostgreSQL en Neon. El archivo `render.yaml`
define los dos servicios:

| Servicio | Qué es | URL |
|---|---|---|
| `foodplease-api` | Django: panel del local, menú web y API | `https://foodplease-api-1nii.onrender.com` |
| `foodplease-app` | App Ionic publicada como PWA | `https://foodplease-app.onrender.com` |

1. En [neon.tech](https://neon.tech) crea un proyecto y copia su *connection string*.
2. En [render.com](https://render.com): **New > Blueprint**, elige este repositorio y completa
   las variables que pide:
   - `DATABASE_URL`: el *connection string* de Neon.
   - `CORS_ALLOWED_ORIGINS`: la URL de `foodplease-app`.
   - `DJANGO_SUPERUSER_USERNAME` y `DJANGO_SUPERUSER_PASSWORD`: el administrador del local.
   - `VITE_API_URL`: la URL de `foodplease-api`.
3. Render ejecuta `build.sh` (dependencias, estáticos, migraciones, datos de ejemplo y
   administrador) y publica los dos servicios. Cada `git push` vuelve a desplegar.

El nombre `foodplease-api.onrender.com` ya estaba ocupado por otra cuenta, por eso Render le
asignó el sufijo `-1nii`. Si vuelves a crear los servicios y Render asigna otra URL, actualiza `CORS_ALLOWED_ORIGINS` y
`VITE_API_URL` y vuelve a desplegar. En el plan gratuito, el backend se suspende tras 15 minutos
sin uso: la primera carga puede tardar hasta un minuto.

## Despliegue en Heroku (alternativa del tutorial del curso)

Basado en el tutorial del curso (Vargas, 2022), actualizado a Heroku actual: ya no hay plan
gratuito, el addon de Postgres se llama `essential-0` y la rama principal es `main`. La versión
de Python va en `.python-version` y las migraciones se aplican solas en cada despliegue
(línea `release` del `Procfile`).

```bash
heroku login
heroku create <NOMBRE_APP>
heroku addons:create heroku-postgresql:essential-0 --app <NOMBRE_APP>
heroku config:set DJANGO_DEBUG=False DJANGO_SECRET_KEY="<CLAVE_SECRETA>" \
    DJANGO_ALLOWED_HOSTS=<NOMBRE_APP>.herokuapp.com --app <NOMBRE_APP>
git push heroku main
heroku run python manage.py loaddata demo --app <NOMBRE_APP>
heroku run python manage.py createsuperuser --app <NOMBRE_APP>
heroku open --app <NOMBRE_APP>
```

Si Heroku asigna un dominio con sufijo (por ejemplo `nombre-app-1a2b3c.herokuapp.com`), usa ese
dominio en `DJANGO_ALLOWED_HOSTS`; `heroku info` lo muestra en "Web URL".

### Limitaciones conocidas del prototipo
- El disco de Heroku y de Render se borra en cada reinicio: las fotos que se suban desde el panel se
  pierden (las de los datos de ejemplo vienen en el repositorio y no se pierden). La solución
  definitiva es guardar las imágenes en un almacenamiento externo, como Amazon S3.
- El pago es simulado: el pedido se crea directamente en estado "Pagado".
- Render publica la app detrás de Cloudflare: la IP del cliente se toma de `CF-Connecting-IP` /
  `True-Client-IP` (`apps/api/throttles.py`), porque `X-Forwarded-For` cambia entre peticiones. El
  límite por cuenta y el vencimiento de los tokens no dependen de la IP.
