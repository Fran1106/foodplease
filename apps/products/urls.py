
from django.urls import re_path, include
from apps.products import views
from django.conf import settings
from django.conf.urls.static import static

app_name = 'products'

# Rutas del CRUD de productos (panel del local). Mantuve re_path e include como en el
# ejemplo; solo cambié /peliculas/ por /productos/.
products_patterns = [
    re_path(r'^inicio/$', views.product_list, name='home'),
    re_path(r'^(?P<pk>[0-9]+)/$', views.product_detail, name='products-detail'),
    re_path(r'^crear/$', views.product_create, name='products-create'),
    re_path(r'^(?P<pk>[0-9]+)/editar/$', views.product_update, name='products-edit'),
    re_path(r'^(?P<pk>[0-9]+)/eliminar/$', views.product_delete, name='products-delete')
]

urlpatterns = [
    # La página de inicio muestra el menú público, porque el cliente es quien entra
    # primero al sitio. Por eso el login del local quedó en /login/.
    re_path(r'^$', views.public_menu, name='menu'),
    re_path(r'^login/$', views.log_in, name='log-in'),
    re_path(r'^log-out/$', views.log_out, name='log-out'),
    re_path(r'^categorias/$', views.category_list, name='category-list'),
    re_path(r'^productos/', include(products_patterns))
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
