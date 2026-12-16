from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from rest_framework.authentication import TokenAuthentication
from rest_framework.exceptions import AuthenticationFailed


# Semana 11 (capa de seguridad): los tokens de DRF no vencen nunca. Con esta clase un token
# deja de servir TOKEN_TTL_HOURS después de creado y se borra; el cliente debe volver a
# iniciar sesión. Así, un token robado o olvidado en un teléfono no sirve para siempre.
class ExpiringTokenAuthentication(TokenAuthentication):
    def authenticate_credentials(self, key):
        user, token = super().authenticate_credentials(key)
        if token.created < timezone.now() - timedelta(hours=settings.TOKEN_TTL_HOURS):
            token.delete()
            raise AuthenticationFailed('Tu sesión expiró, vuelve a iniciar sesión.')
        return user, token
