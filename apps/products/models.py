from django.db import models
from django.urls import reverse_lazy


# Create your models here.

# Mantuve el modelo abstracto BaseName del ejemplo, porque el nombre y las fechas de
# creación y actualización se repiten en categorías y productos.
class BaseName(models.Model):
    name = models.CharField(max_length=150, verbose_name='Nombre')
    created = models.DateTimeField(auto_now=False, auto_now_add=True)
    updated = models.DateTimeField(auto_now=True, auto_now_add=False)

    class Meta:
        abstract = True

    def __str__(self):
        return self.name


# Categorías del menú del local (por ejemplo, Pizzas o Pastas).
class Categories(BaseName):
    # Cambié "edad mínima" por el orden de la categoría en el menú público, ya que la
    # edad no tiene sentido para comida. Dejé el mismo tipo de dato (IntegerField).
    menu_order = models.IntegerField(verbose_name='Orden en el menú')

    class Meta:
        verbose_name = 'Categoría'
        verbose_name_plural = 'Categorías'


# Productos del menú. Es la entidad principal del CRUD (en el ejemplo eran las películas).
class Products(BaseName):
    description = models.CharField(max_length=256, verbose_name='Descripción')
    # Dejé la imagen como opcional (blank=True): así el local puede publicar un plato
    # aunque todavía no tenga foto, y en su lugar se muestra un ícono por defecto.
    image = models.ImageField(upload_to='products', verbose_name='Imagen', blank=True)
    # Cambié la fecha de publicación por el precio, que es el dato más importante de un
    # producto en mi propuesta. Usé IntegerField porque los pesos chilenos no llevan
    # decimales.
    price = models.IntegerField(verbose_name='Precio $')
    # Mejora de la Semana 9: cambié CASCADE (heredado del ejemplo) por PROTECT. Con CASCADE,
    # borrar una categoría borraba también todos sus productos; con PROTECT, Django impide
    # borrar una categoría mientras tenga productos asociados.
    category = models.ForeignKey(Categories, on_delete=models.PROTECT, verbose_name='Categoría')
    # Con este campo el local indica si el producto está disponible o agotado.
    # Corresponde a la mejora de mi propuesta de la Semana 3: los productos agotados no
    # aparecen en el menú público, para que el cliente no pida algo que no se puede preparar.
    # No manejé cantidades de stock porque todavía no hay pedidos que las descuenten.
    available = models.BooleanField(default=True, verbose_name='Disponible')

    class Meta:
        verbose_name = 'Producto'
        verbose_name_plural = 'Productos'

    # Métodos que entregan la URL de cada producto, igual que en el ejemplo, así los
    # templates no tienen que escribirlas a mano.
    def get_edit_url(self):
        return reverse_lazy('products:products-edit', kwargs={'pk': self.pk})

    def get_delete_url(self):
        return reverse_lazy('products:products-delete', kwargs={'pk': self.pk})

    def get_detail_url(self):
        return reverse_lazy('products:products-detail', kwargs={'pk': self.pk})
