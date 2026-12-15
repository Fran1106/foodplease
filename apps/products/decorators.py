from django.contrib.auth.decorators import user_passes_test


# Semana 11: con la app móvil los clientes también tienen cuenta, así que ya no basta con
# haber iniciado sesión para entrar al panel. Este decorador deja pasar solo al personal
# del local (is_staff); el resto vuelve al login.
staff_required = user_passes_test(lambda u: u.is_active and u.is_staff, login_url='/login/')
