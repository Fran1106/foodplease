from django.contrib.auth.decorators import login_required
from django.http import Http404
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import authenticate, login, logout
from .models import Products, Categories
from .forms import ProductsForm, LoginForm
from .decorators import staff_required


# Create your views here.

# Mantuve las vistas basadas en funciones del ejemplo: cada operación del CRUD queda
# en una función simple y fácil de leer.


def log_in(request):
    # Diccionario que almacena los datos que enviamos a la vista
    form = LoginForm(
        request.POST or None
    )
    context = {'message': None, 'form': form}
    if request.POST and form.is_valid():
        # Verificar credenciales
        # Devuelve un objeto User si las credenciales son válidas.
        # Si las credenciales no son válidas, devuelve None
        user = authenticate(**form.cleaned_data)
        if user is not None:
            # Verificar si el usuario esta activo
            # Semana 11: los clientes de la app no pueden entrar al panel del local
            if user.is_active and not user.is_staff:
                context['message'] = 'Esta cuenta es de cliente: usa la app de FoodPlease'
            elif user.is_active:
                # Adjuntar usuario autenticado a la sesión actual
                login(request, user)
                # Redireccionar a una vista utilizando el nombre de la url
                return redirect('products:home')
            else:
                context['message'] = 'Tu usuario está desactivado'
        else:
            context['message'] = 'Usuario o contraseña incorrectos'
    return render(request, 'products/login.html', context)


# decorador para restringir el acceso a solo usuarios autenticados
@login_required
def log_out(request):
    logout(request)
    return redirect('products:log-in')


@staff_required
def product_list(request):
    products = Products.objects.all()
    return render(request, 'products/index.html', {'products': products})


@staff_required
def product_detail(request, pk):
    try:
        # recuperamos el objeto mediante la
        # API de abstracción de base de datos
        # que ofrece Django
        p = Products.objects.get(pk=pk)
    except Products.DoesNotExist:
        raise Http404("Este producto no existe")

    # version con shortcuts de django, equivalente al codigo anterior
    # p = get_object_or_404(Products, pk=pk)
    return render(request, 'products/detail.html', {'product': p})


@staff_required
def product_create(request, **kwargs):
    # Intanciamos la clase form
    # si el diccionario request.POST no esta vacio
    # la instancia se creara con dichos datos, sino estara vacia
    form = ProductsForm(
        request.POST or None,
        request.FILES or None
    )
    # Comprobamos que la peticion es del motodo POST
    # y que el formulario es valido
    if request.POST and form.is_valid():
        # Guardamos el objeto
        form.save()
        # redirigir a una nueva URL
        return redirect('products:home')
    return render(request, 'products/form.html', {'form': form})


@staff_required
def product_update(request, **kwargs):
    # Cambio con respecto al ejemplo: usé get_object_or_404 en lugar de .get(), así si el
    # producto no existe se muestra un error 404 y no un error 500 del servidor.
    product = get_object_or_404(Products, pk=kwargs.get('pk'))
    # Cambio con respecto al ejemplo: agregué request.FILES, que faltaba. Sin esto no se
    # podía cambiar la imagen al editar un producto.
    form = ProductsForm(
        request.POST or None,
        request.FILES or None,
        instance=product
    )
    if request.POST and form.is_valid():
        form.save()
        return redirect('products:home')
    return render(request, 'products/form.html', {'form': form})


@staff_required
def product_delete(request, **kwargs):
    # Al igual que en editar, si el producto no existe se muestra un error 404.
    product = get_object_or_404(Products, pk=kwargs.get('pk'))
    # Mejora de la Semana 9: antes el producto se borraba con solo abrir el enlace (GET) y
    # sin confirmar, lo que permitía borrados accidentales. Ahora el enlace muestra una
    # página de confirmación y el borrado solo ocurre al enviar su formulario (POST).
    if request.method == 'POST':
        product.delete()
        return redirect('products:home')
    return render(request, 'products/confirm_delete.html', {'product': product})


@staff_required
def category_list(request):
    categories = Categories.objects.all()
    return render(request, 'products/category/category_list.html', {'categories': categories})


# Menú público: corresponde a la vista del cliente de mi propuesta de la Semana 3.
# No tiene @login_required porque cualquier persona debe poder ver el menú.
def public_menu(request):
    # Filtré solo los productos disponibles, así lo que el local marca como agotado no le
    # aparece al cliente (una de las mejoras principales de mi propuesta).
    # Los ordené según el orden de su categoría para mostrarlos agrupados en el template.
    products = (Products.objects.filter(available=True)
                .select_related('category')
                .order_by('category__menu_order', 'category__pk', 'name'))
    return render(request, 'products/menu.html', {'products': products})
