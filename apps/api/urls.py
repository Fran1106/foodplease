from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register('productos', views.ProductViewSet, basename='productos')
router.register('pedidos', views.OrderViewSet, basename='pedidos')

app_name = 'api'

urlpatterns = [
    path('categorias/', views.CategoryList.as_view(), name='categorias'),
    path('auth/token/', views.Login.as_view(), name='token'),
    path('auth/logout/', views.Logout.as_view(), name='logout'),
    path('usuarios/', views.Register.as_view(), name='usuarios'),
    path('', include(router.urls)),
]
