from rest_framework.throttling import UserRateThrottle


# Semana 11 (capa de seguridad): límite propio para crear pedidos, para que una cuenta no
# pueda llenar el panel del local con pedidos falsos. Solo cuenta los POST; consultar
# "Mis pedidos" o el seguimiento sigue con el límite general.
class OrderCreateThrottle(UserRateThrottle):
    scope = 'pedidos'

    def allow_request(self, request, view):
        if request.method != 'POST':
            return True
        return super().allow_request(request, view)
