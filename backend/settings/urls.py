from django.contrib import admin
from django.urls import path, include


from django.conf import settings
from django.conf.urls.static import static


from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
    SpectacularRedocView,
)


from api.views_auth import (
    MyTokenObtainPairView,
    ThrottledTokenRefreshView,
    ThrottledTokenVerifyView,
)


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),

    path("api/token/", MyTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", ThrottledTokenRefreshView.as_view(), name="token_refresh"),
    path("api/token/verify/", ThrottledTokenVerifyView.as_view(), name="token_verify"),
] 

if settings.DEBUG:
    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
        path(
            "api/docs/",
            SpectacularSwaggerView.as_view(url_name="schema"),
            name="swagger-ui",
        ),
        path(
            "api/redoc/",
            SpectacularRedocView.as_view(url_name="schema"),
            name="redoc",
        ),
    ]
    urlpatterns += static(settings.MEDIA_URL, document_root = settings.MEDIA_ROOT)
