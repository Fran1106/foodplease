from django import forms
from .models import Products


# Usé un ModelForm como en el ejemplo. Con fields = '__all__' el formulario se genera
# a partir del modelo, así que los campos nuevos (precio y disponible) aparecen solos,
# sin modificar las vistas.
class ProductsForm(forms.ModelForm):
    class Meta:
        model = Products
        fields = '__all__'


class LoginForm(forms.Form):
    username = forms.CharField(label='Usuario')
    password = forms.CharField(widget=forms.PasswordInput, label="Contraseña")
