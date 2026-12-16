from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle, SimpleRateThrottle, UserRateThrottle


# Semana 11 (capa de seguridad): IP real del cliente. Render publica la app detrás de
# Cloudflare y de su balanceador, y X-Forwarded-For cambia entre peticiones (incluye IP de
# los proxies), así que DRF veía cada intento como una IP distinta y el límite no actuaba.
# Cloudflare pone la IP del cliente en CF-Connecting-IP / True-Client-IP y reemplaza lo
# que mande el cliente; si no vienen (en local), se usa el criterio normal de DRF.
class ClientIpMixin:
    def get_ident(self, request):
        for header in ('HTTP_CF_CONNECTING_IP', 'HTTP_TRUE_CLIENT_IP'):
            ip = request.META.get(header, '').strip()
            if ip:
                return ip
        return super().get_ident(request)


class ClientIpAnonThrottle(ClientIpMixin, AnonRateThrottle):
    pass


class ClientIpScopedThrottle(ClientIpMixin, ScopedRateThrottle):
    pass


# Límite por cuenta: máximo de intentos de inicio de sesión para un mismo usuario,
# sin importar desde qué IP vengan. Frena la adivinación de la contraseña de una cuenta.
class LoginUsernameThrottle(SimpleRateThrottle):
    scope = 'auth'

    def get_cache_key(self, request, view):
        username = str(request.data.get('username', '')).strip().lower()
        if not username:
            return None
        return self.cache_format % {'scope': 'auth-usuario', 'ident': username}


# Límite propio para crear pedidos, para que una cuenta no pueda llenar el panel del local
# con pedidos falsos. Solo cuenta los POST; consultar "Mis pedidos" o el seguimiento sigue
# con el límite general.
class OrderCreateThrottle(UserRateThrottle):
    scope = 'pedidos'

    def allow_request(self, request, view):
        if request.method != 'POST':
            return True
        return super().allow_request(request, view)
