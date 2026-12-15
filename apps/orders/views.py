from django.contrib import messages
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from apps.products.decorators import staff_required
from .models import Order


# Semana 11: vista de pedidos del panel del local. El local ve los pedidos que llegan
# desde la app y les cambia el estado; la app lo muestra en "Mis pedidos".
@staff_required
def order_list(request):
    orders = (Order.objects.select_related('customer')
              .prefetch_related('items__product'))
    status = request.GET.get('estado')
    if status:
        orders = orders.filter(status=status)
    return render(request, 'orders/order_list.html', {
        'orders': orders,
        'status_choices': Order.STATUS_CHOICES,
        'current_status': status,
    })


# El cambio de estado solo se acepta por POST, la misma regla que se aplicó al eliminar
# productos en la Semana 9 (un GET no debe modificar datos).
@staff_required
@require_POST
def order_status(request, pk):
    order = get_object_or_404(Order, pk=pk)
    new_status = request.POST.get('status')
    if new_status in dict(Order.STATUS_CHOICES):
        order.status = new_status
        order.save(update_fields=['status', 'updated'])
        messages.success(request, f'{order}: estado cambiado a {order.get_status_display()}')
    else:
        messages.error(request, 'Estado no válido')
    return redirect('orders:order-list')
