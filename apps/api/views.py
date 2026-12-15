from rest_framework import generics, mixins, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.orders.models import Order
from apps.products.models import Categories, Products
from .serializers import (CategorySerializer, OrderCreateSerializer, OrderReadSerializer,
                          ProductSerializer, RegisterSerializer)


# Semana 11: API de la app móvil. Cada vista corresponde a una fila de la tabla
# "Contrato entre las pantallas y la API" del informe de la Sumativa 3.

# Menú: sin sesión, igual que el menú público de la web.
class CategoryList(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        # Solo categorías que tienen al menos un producto disponible, ordenadas como en la web
        return (Categories.objects.filter(products__available=True).distinct()
                .order_by('menu_order', 'pk'))


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = ProductSerializer

    def get_queryset(self):
        # Misma regla que public_menu: solo productos disponibles, ordenados por categoría
        qs = (Products.objects.filter(available=True).select_related('category')
              .order_by('category__menu_order', 'category__pk', 'name'))
        category = self.request.query_params.get('categoria')
        if category and category.isdigit():
            qs = qs.filter(category_id=category)
        return qs


# Crear cuenta: devuelve el token para que la app quede con la sesión iniciada.
class Register(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        token, _ = Token.objects.get_or_create(user=user)
        return Response({'token': token.key, 'username': user.username},
                        status=status.HTTP_201_CREATED)


# Pedidos: exigen sesión (token) y cada cliente ve solo los suyos.
class OrderViewSet(mixins.CreateModelMixin, mixins.ListModelMixin,
                   mixins.RetrieveModelMixin, viewsets.GenericViewSet):

    def get_queryset(self):
        return (Order.objects.filter(customer=self.request.user)
                .prefetch_related('items__product'))

    def get_serializer_class(self):
        return OrderCreateSerializer if self.action == 'create' else OrderReadSerializer

    def create(self, request, *args, **kwargs):
        serializer = OrderCreateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        # Se responde con el pedido completo: es el comprobante digital de la app.
        return Response(OrderReadSerializer(order).data, status=status.HTTP_201_CREATED)
