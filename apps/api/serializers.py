from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from apps.orders.models import Order, OrderItem
from apps.products.models import Categories, Products

User = get_user_model()


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Categories
        fields = ['id', 'name', 'menu_order']


class ProductSerializer(serializers.ModelSerializer):
    category = serializers.IntegerField(source='category_id', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    # URL completa de la imagen (o null si el producto no tiene foto), para que la app
    # la pueda mostrar aunque esté en otro dominio.
    image = serializers.SerializerMethodField()

    class Meta:
        model = Products
        fields = ['id', 'name', 'description', 'price', 'image', 'category', 'category_name']

    def get_image(self, obj):
        if not obj.image:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = ['username', 'email', 'password']

    def validate(self, attrs):
        # Mismas reglas de contraseña que el admin de Django (AUTH_PASSWORD_VALIDATORS)
        validate_password(attrs['password'], User(username=attrs['username'], email=attrs.get('email', '')))
        return attrs

    def create(self, validated_data):
        # Las cuentas creadas desde la app son de cliente: nunca is_staff.
        return User.objects.create_user(**validated_data)


class OrderItemReadSerializer(serializers.ModelSerializer):
    product = serializers.IntegerField(source='product_id')
    product_name = serializers.CharField(source='product.name')

    class Meta:
        model = OrderItem
        fields = ['product', 'product_name', 'quantity', 'unit_price', 'subtotal']


class OrderReadSerializer(serializers.ModelSerializer):
    items = OrderItemReadSerializer(many=True)
    status_display = serializers.CharField(source='get_status_display')

    class Meta:
        model = Order
        fields = ['id', 'address', 'status', 'status_display', 'total', 'created', 'items']


class OrderItemWriteSerializer(serializers.Serializer):
    # Solo se aceptan productos disponibles: lo agotado no se puede pedir, igual que en
    # el menú público.
    product = serializers.PrimaryKeyRelatedField(queryset=Products.objects.filter(available=True))
    quantity = serializers.IntegerField(min_value=1, max_value=20)


class OrderCreateSerializer(serializers.Serializer):
    address = serializers.CharField(max_length=200)
    items = OrderItemWriteSerializer(many=True)

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError('El pedido debe tener al menos un producto.')
        ids = [item['product'].pk for item in items]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError('Hay productos repetidos: usa la cantidad.')
        return items

    @transaction.atomic
    def create(self, validated_data):
        order = Order.objects.create(customer=self.context['request'].user,
                                     address=validated_data['address'])
        total = 0
        for item in validated_data['items']:
            product = item['product']
            # El precio sale de la base de datos, no de lo que envía la app.
            OrderItem.objects.create(order=order, product=product,
                                     quantity=item['quantity'], unit_price=product.price)
            total += item['quantity'] * product.price
        order.total = total
        order.save(update_fields=['total'])
        return order
