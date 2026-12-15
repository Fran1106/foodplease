"""crud URL Configuration

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
"""
from django.conf import settings
from django.contrib import admin
from django.urls import include, re_path
from django.views.static import serve

urlpatterns = [
    re_path(r'^admin/', admin.site.urls),
    # Semana 11: API REST para la app móvil
    re_path(r'^api/', include('apps.api.urls')),
    # Semana 11: panel de pedidos del local
    re_path(r'^pedidos/', include('apps.orders.urls')),
    # registrar urls de nuestra aplicacion products
    re_path(r'^', include('apps.products.urls')),
]

# Cambio de la Semana 11: antes esta línea usaba settings.STATIC_ROOT, que no existía; los
# estáticos ahora los sirve whitenoise, también en producción.
# Las imágenes de los productos (media) se sirven con la vista serve de Django también en
# producción. Es suficiente para un prototipo, pero en Heroku el disco se borra en cada
# reinicio: las fotos que se suban desde el panel se pierden (ver limitaciones en el README).
urlpatterns += [
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),
]
