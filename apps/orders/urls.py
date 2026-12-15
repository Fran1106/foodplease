from django.urls import re_path

from . import views

app_name = 'orders'

urlpatterns = [
    re_path(r'^$', views.order_list, name='order-list'),
    re_path(r'^(?P<pk>[0-9]+)/estado/$', views.order_status, name='order-status'),
]
