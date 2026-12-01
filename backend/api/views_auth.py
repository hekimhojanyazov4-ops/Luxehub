from django.contrib.auth import get_user_model
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        token["is_staff_role"] = user.is_staff_role
        return token

    def validate(self, attrs):
        identifier = attrs.get("username", "")
        if "@" in identifier:
            user_model = get_user_model()
            user = user_model.objects.filter(email__iexact=identifier).only("username").first()
            if user:
                attrs["username"] = user.get_username()
        return super().validate(attrs)


class MyTokenObtainPairView(TokenObtainPairView):
    serializer_class = MyTokenObtainPairSerializer