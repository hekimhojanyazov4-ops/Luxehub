from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .services import EmailDeliveryError, issue_email_verification_code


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

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except EmailDeliveryError as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        response_status = (
            status.HTTP_202_ACCEPTED
            if serializer.validated_data.get("verification_required")
            else status.HTTP_200_OK
        )
        return Response(serializer.validated_data, status=response_status)