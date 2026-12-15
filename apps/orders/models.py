from django.conf import settings
from django.db import models
from django.urls import reverse_lazy

from apps.products.models import Products


# Semana 11: modelos de pedidos propuestos en la Sumativa 3 (sección 4.3 del informe).
class Order(models.Model):
    # Estados del pedido definidos en la Sumativa 1. El pago es simulado, por eso el
    # pedido nace como "pagado".
    PAID = 'pagado'
    PREPARING = 'en_preparacion'
    READY = 'listo'
    DELIVERING = 'en_reparto'
    DELIVERED = 'entregado'
    RETURNED = 'devuelto'
    STATUS_CHOICES = [
        (PAID, 'Pagado'),
        (PREPARING, 'En preparación'),
        (READY, 'Listo'),
        (DELIVERING, 'En reparto'),
        (DELIVERED, 'Entregado'),
        (RETURNED, 'Devuelto'),
    ]

    # PROTECT: no se puede borrar un usuario que tenga pedidos, para no perder el historial.
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT,
                                 related_name='orders', verbose_name='Cliente')
    address = models.CharField(max_length=200, verbose_name='Dirección de entrega')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=PAID,
                              verbose_name='Estado')
    # El total lo calcula el servidor con los precios de la base de datos, nunca la app.
    total = models.PositiveIntegerField(default=0, verbose_name='Total $')
    created = models.DateTimeField(auto_now_add=True, verbose_name='Fecha')
    updated = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Pedido'
        verbose_name_plural = 'Pedidos'
        ordering = ['-created']

    def __str__(self):
        return f'Pedido #{self.pk}'

    def get_status_url(self):
        return reverse_lazy('orders:order-status', kwargs={'pk': self.pk})


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items',
                              verbose_name='Pedido')
    # PROTECT, la misma decisión que en categorías: borrar un producto no debe borrar las
    # ventas en que aparece.
    product = models.ForeignKey(Products, on_delete=models.PROTECT, verbose_name='Producto')
    quantity = models.PositiveIntegerField(verbose_name='Cantidad')
    # Precio al momento de la compra: si el local cambia el precio después, el pedido no cambia.
    unit_price = models.PositiveIntegerField(verbose_name='Precio unitario $')

    class Meta:
        verbose_name = 'Detalle del pedido'
        verbose_name_plural = 'Detalles del pedido'

    def __str__(self):
        return f'{self.quantity} x {self.product}'

    @property
    def subtotal(self):
        return self.quantity * self.unit_price
