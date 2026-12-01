"""crud URL Configuration

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/1.11/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  url(r'^$', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  url(r'^$', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.conf.urls import url, include
    2. Add a URL to urlpatterns:  url(r'^blog/', include('blog.urls'))
"""
from django.urls import re_path, include
from django.contrib import admin
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    re_path(r'^admin/', admin.site.urls),
    # registrar urls de nuestra aplicacion products
    re_path(r'^', include('apps.products.urls'))
]

# Esto no es adecuado para produccion !! 
# Para mas informacion de como servir estos archivos en: 
# https://docs.djangoproject.com/en/1.11/howto/static-files/deployment/
# Cambio con respecto al ejemplo: la línea decía "urlpatterns + static(...)" sin asignar
# el resultado, por lo que no hacía nada. La cambié a +=.
urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)

