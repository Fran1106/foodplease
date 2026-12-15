import os

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import BaseCommand

from apps.products.models import Categories


# Semana 11: el plan gratuito de Render no tiene consola, así que no se puede ejecutar
# loaddata ni createsuperuser a mano. Este comando se ejecuta en cada despliegue y es
# seguro repetirlo:
#  - carga los datos de ejemplo solo si la base está vacía (no pisa lo que edite el local);
#  - crea el administrador del local con DJANGO_SUPERUSER_USERNAME y
#    DJANGO_SUPERUSER_PASSWORD, solo si esas variables existen y el usuario aún no existe.
class Command(BaseCommand):
    help = 'Carga los datos de ejemplo y crea el administrador si todavía no existen.'

    def handle(self, *args, **options):
        if Categories.objects.exists():
            self.stdout.write('Datos de ejemplo: ya hay categorías, no se cargan.')
        else:
            call_command('loaddata', 'demo')

        username = os.environ.get('DJANGO_SUPERUSER_USERNAME')
        password = os.environ.get('DJANGO_SUPERUSER_PASSWORD')
        if not (username and password):
            self.stdout.write('Administrador: faltan las variables, no se crea.')
            return
        User = get_user_model()
        if User.objects.filter(username=username).exists():
            self.stdout.write(f'Administrador: {username} ya existe.')
            return
        User.objects.create_superuser(username=username, password=password,
                                      email=os.environ.get('DJANGO_SUPERUSER_EMAIL', ''))
        self.stdout.write(f'Administrador: {username} creado.')
