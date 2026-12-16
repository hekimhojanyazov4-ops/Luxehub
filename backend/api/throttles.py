import hashlib

from rest_framework.throttling import SimpleRateThrottle


class LoginAccountRateThrottle(SimpleRateThrottle):
    scope = "login_account"

    def get_cache_key(self, request, view):
        data = request.data
        if not hasattr(data, "get"):
            return None

        identifier = data.get("username") or data.get("email")
        if not isinstance(identifier, str) or not identifier.strip():
            return None

        normalized = identifier.strip().casefold().encode("utf-8")
        account_key = hashlib.sha256(normalized).hexdigest()
        return self.cache_format % {
            "scope": self.scope,
            "ident": account_key,
        }
