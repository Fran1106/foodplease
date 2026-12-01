# FoodPlease — CRUD de productos del menú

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
