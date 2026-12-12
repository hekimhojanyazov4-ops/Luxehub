from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminContactMessageViewSet,
    AdminDashboardView,
    AdminUserViewSet,
    FavouriteViewSet,
    MeView,
    NewsLetterSubscriberViewSet,
    PaymentViewSet,
    RegisterView,
    ResendVerificationView,
    ReservationViewSet,
    ReviewViewSet,
    RoomImageViewSet,
    RoomViewSet,
    VerifyEmailCodeView,
    VerifyEmailView,
    ContactMessageView,
)

router = DefaultRouter()
router.register("rooms", RoomViewSet, basename="room")
router.register("users", AdminUserViewSet, basename="admin-user")
router.register("messages", AdminContactMessageViewSet, basename="admin-message")
router.register("room-images", RoomImageViewSet, basename="room-image")
router.register("reservations", ReservationViewSet, basename="reservation")
router.register("payments", PaymentViewSet, basename="payment")
router.register("favourites", FavouriteViewSet, basename="favourite")
router.register("reviews", ReviewViewSet, basename="review")
router.register("newsletter", NewsLetterSubscriberViewSet, basename="newsletter")

urlpatterns = [
    path("admin/dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/resend-verification/", ResendVerificationView.as_view(), name="resend-verification"),
    path("auth/verify-email-code/", VerifyEmailCodeView.as_view(), name="verify-email-code"),
    path("auth/verify-email/", VerifyEmailView.as_view(), name="verify-email"),
    path("auth/me/", MeView.as_view(), name="me"),
    path("contact/messages/", ContactMessageView.as_view(), name="contact-message"),
    path("", include(router.urls)),
]