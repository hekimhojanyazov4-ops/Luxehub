from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenRefreshView, TokenVerifyView

from .audit import log_audit_event
from .services import EmailDeliveryError, issue_email_verification_code
from .throttles import LoginAccountRateThrottle


class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        token["is_staff_role"] = user.is_staff_role
        return token

    def validate(self, attrs):
        identifier = attrs.get("username", "")
        user_model = get_user_model()
        if "@" in identifier:
            user = user_model.objects.filter(email__iexact=identifier).only("username").first()
            if user:
                attrs["username"] = user.get_username()

        data = super().validate(attrs)
        if not self.user.is_email_verified:
            sent = issue_email_verification_code(self.user)
            data = {
                "verification_required": True,
                "detail": (
                    "A 6-digit verification code was sent to your email."
                    if sent
                    else (
                        "A code was sent recently or the resend limit was reached. "
                        "Check your email and try again later."
                    )
                ),
            }

        return data


class MyTokenObtainPairView(TokenObtainPairView):
    serializer_class = MyTokenObtainPairSerializer
    throttle_scope = "login"
    throttle_classes = [
        AnonRateThrottle,
        ScopedRateThrottle,
        LoginAccountRateThrottle,
    ]

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except EmailDeliveryError as error:
            log_audit_event(
                request,
                "login_verification_delivery_failed",
                "authentication",
                object_id=getattr(getattr(serializer, "user", None), "pk", None),
                outcome="failed",
            )
            return Response(
                {"detail": str(error)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except AuthenticationFailed:
            log_audit_event(
                request,
                "login_failed",
                "authentication",
                outcome="denied",
            )
            raise

        response_status = (
            status.HTTP_202_ACCEPTED
            if serializer.validated_data.get("verification_required")
            else status.HTTP_200_OK
        )
        user = getattr(serializer, "user", None)
        log_audit_event(
            request,
            (
                "login_verification_requested"
                if response_status == status.HTTP_202_ACCEPTED
                else "login_succeeded"
            ),
            "authentication",
            object_id=getattr(user, "pk", None),
        )
        return Response(serializer.validated_data, status=response_status)


class ThrottledTokenRefreshView(TokenRefreshView):
    throttle_scope = "token_refresh"
    throttle_classes = [AnonRateThrottle, ScopedRateThrottle]


class ThrottledTokenVerifyView(TokenVerifyView):
    throttle_scope = "token_verify"
    throttle_classes = [AnonRateThrottle, ScopedRateThrottle]