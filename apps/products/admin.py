from django.contrib import admin
from .models import Categories, Products


# Register your models here.

# Al igual que en el ejemplo, las categorías se crean desde el admin de Django.
# Como cambian poco, no vi necesario hacerles un CRUD propio en el panel del local.
@admin.register(Categories, Products)
class BaseAdminRegister(admin.ModelAdmin):
    pass
