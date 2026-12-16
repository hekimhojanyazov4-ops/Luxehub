from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import signing
from django.db import models, transaction
from django.db.models.deletion import ProtectedError
from django.db.models import Avg, Count, Prefetch, Sum
from django.db.models.functions import TruncDate, TruncMonth
from django.utils import timezone
from datetime import timedelta

from .models import ContactMessage, Favourite, NewsLetterSubscriber, Payment, Reservation, Review, Room, RoomImage
from .permissions import IsAdminOrManager, IsAdminOrManagerOrReadOnly, IsOwnerOrAdminOrManager
from .serializers import (
    AdminContactMessageSerializer,
    AdminUserSerializer,
    BulkDeleteSerializer,
    FavouriteSerializer,
    ContactMessageSerializer,
    NewsLetterSubscriberSerializer,
    PaymentSerializer,
    RegisterSerializer,
    ResendVerificationSerializer,
    EmailVerificationCodeSerializer,
    ReservationSerializer,
    ReservationStatusUpdateSerializer,
    ReviewSerializer,
    RoomAvailabilitySerializer,
    RoomImageSerializer,
    RoomSerializer,
    UserSerializer,
)
from .services import (
    EMAIL_VERIFICATION_SALT,
    EmailDeliveryError,
    consume_email_verification_code,
    issue_email_verification_code,
    send_contact_email,
)
from .audit import log_audit_event
from .views_auth import MyTokenObtainPairSerializer

User = get_user_model()


def _room_detail_queryset():
    return Room.objects.annotate(
        _average_rating=Avg("reviews__stars")
    ).prefetch_related("images").order_by("number")


def _bulk_delete(request, queryset, label):
    serializer = BulkDeleteSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    ids = serializer.validated_data["ids"]
    selected = queryset.filter(pk__in=ids)

    if selected.count() != len(ids):
        return Response(
            {"detail": f"One or more selected {label}s no longer exist."},
            status=status.HTTP_404_NOT_FOUND,
        )

    try:
        with transaction.atomic():
            total_deleted, _ = selected.delete()
    except ProtectedError:
        return Response(
            {
                "detail": (
                    f"Some selected {label}s are still referenced by protected records "
                    "and cannot be deleted."
                )
            },
            status=status.HTTP_409_CONFLICT,
        )

    log_audit_event(
        request,
        "bulk_delete",
        label,
        affected_count=total_deleted,
    )

    return Response(
        {
            "deleted": len(ids),
            "total_deleted": total_deleted,
            "detail": f"{len(ids)} {label}(s) deleted.",
        }
    )


class AuditMutationMixin:
    audit_resource = "record"

    def _audit_resource_name(self):
        return getattr(self, "bulk_delete_label", self.audit_resource)

    def perform_create(self, serializer):
        instance = serializer.save()
        log_audit_event(
            self.request,
            "create",
            self._audit_resource_name(),
            object_id=instance.pk,
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        log_audit_event(
            self.request,
            "update",
            self._audit_resource_name(),
            object_id=instance.pk,
        )

    def perform_destroy(self, instance):
        object_id = instance.pk
        instance.delete()
        log_audit_event(
            self.request,
            "delete",
            self._audit_resource_name(),
            object_id=object_id,
        )


class BulkDeleteViewSetMixin(AuditMutationMixin):
    bulk_delete_label = "record"

    @action(detail=False, methods=["post"], url_path="bulk-delete")
    def bulk_delete(self, request):
        return _bulk_delete(request, self.get_queryset(), self.bulk_delete_label)


# ---------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------

class RegisterView(generics.CreateAPIView):
    """POST /auth/register/ — public signup."""

    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_scope = "registration"

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        log_audit_event(
            request,
            "register",
            "user",
            object_id=user.pk,
        )

        return Response(
            {
                "detail": (
                    "Account created. Sign in with your email and password "
                    "to receive a 6-digit verification code."
                )
            },
            status=status.HTTP_201_CREATED,
        )


class ResendVerificationView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "verification_resend"

    def post(self, request):
        serializer = ResendVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"]
        ).first()

        if user and not user.is_email_verified:
            try:
                issue_email_verification_code(user)
            except EmailDeliveryError as error:
                return Response(
                    {"detail": str(error)},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

        return Response(
            {
                "detail": (
                    "If an unverified account uses that address, "
                    "a verification code has been sent or can be requested again shortly."
                )
            }
        )


class VerifyEmailCodeView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "email_verification"

    def post(self, request):
        serializer = EmailVerificationCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(
            email__iexact=serializer.validated_data["email"]
        ).first()

        if (
            not user
            or user.is_email_verified
            or not consume_email_verification_code(
                user, serializer.validated_data["code"]
            )
        ):
            return Response(
                {"detail": "The verification code is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        log_audit_event(
            request,
            "email_verification_succeeded",
            "user",
            object_id=user.pk,
        )
        refresh = MyTokenObtainPairSerializer.get_token(user)
        return Response(
            {
                "detail": "Email verified. You can now make reservations.",
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            }
        )


class VerifyEmailView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "email_verification_link"

    def post(self, request):
        token = request.data.get("token")
        if not isinstance(token, str) or not token:
            return Response(
                {"detail": "A verification token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            payload = signing.loads(
                token,
                salt=EMAIL_VERIFICATION_SALT,
                max_age=settings.EMAIL_VERIFICATION_MAX_AGE,
            )
            user = User.objects.get(
                pk=payload["user_id"],
                email=payload["email"],
            )
        except (
            signing.BadSignature,
            KeyError,
            TypeError,
            ValueError,
            User.DoesNotExist,
        ):
            return Response(
                {"detail": "This verification link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user.is_email_verified:
            user.is_email_verified = True
            user.save(update_fields=["is_email_verified", "updated_at"])
            log_audit_event(
                request,
                "email_verification_succeeded",
                "user",
                object_id=user.pk,
            )

        return Response({"detail": "Email verified. You can now sign in."})


class ContactMessageView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = "contact_message"

    def post(self, request):
        serializer = ContactMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        sender_name = " ".join(
            part for part in (request.user.first_name, request.user.last_name) if part
        ).strip() or request.user.username
        message = ContactMessage.objects.create(
            name=sender_name,
            email=request.user.email,
            message=serializer.validated_data["message"],
        )
        log_audit_event(
            request,
            "contact_message_created",
            "contact_message",
            object_id=message.pk,
        )

        try:
            send_contact_email(request.user, serializer.validated_data["message"])
        except EmailDeliveryError as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {"detail": "Your message has been delivered to LuxeHub support."},
            status=status.HTTP_202_ACCEPTED,
        )

class MeView(AuditMutationMixin, generics.RetrieveUpdateAPIView):
    """GET/PATCH /auth/me/ — the logged-in user's own profile."""

    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    audit_resource = "user_profile"

    def get_object(self):
        return self.request.user


class AdminUserViewSet(AuditMutationMixin, viewsets.ModelViewSet):
    """Staff-only user administration using the existing User model."""

    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminOrManager]
    queryset = User.objects.all().order_by("-date_joined")
    audit_resource = "user_account"

    def get_queryset(self):
        queryset = super().get_queryset().prefetch_related("reservations")
        search = self.request.query_params.get("search", "").strip()
        role = self.request.query_params.get("role")
        status = self.request.query_params.get("status")
        if search:
            queryset = queryset.filter(
                models.Q(username__icontains=search)
                | models.Q(email__icontains=search)
                | models.Q(first_name__icontains=search)
                | models.Q(last_name__icontains=search)
            )
        if role:
            queryset = queryset.filter(role=role)
        if status == "active":
            queryset = queryset.filter(is_active=True)
        elif status == "inactive":
            queryset = queryset.filter(is_active=False)
        elif status == "unverified":
            queryset = queryset.filter(is_email_verified=False)
        return queryset

    @action(detail=False, methods=["post"])
    def bulk(self, request):
        id_serializer = BulkDeleteSerializer(data={"ids": request.data.get("ids", [])})
        id_serializer.is_valid(raise_exception=True)
        ids = id_serializer.validated_data["ids"]
        operation = request.data.get("operation")
        if operation not in {"activate", "deactivate", "verify", "delete"}:
            return Response(
                {"detail": "Invalid bulk operation."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        selected = User.objects.filter(pk__in=ids)
        if selected.count() != len(ids):
            return Response(
                {"detail": "One or more selected users no longer exist."},
                status=status.HTTP_404_NOT_FOUND,
            )
        if operation == "delete":
            if request.user.pk in ids:
                return Response(
                    {"detail": "You cannot delete your own account."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if (
                request.user.role != User.Role.ADMIN
                and selected.filter(role=User.Role.ADMIN).exists()
            ):
                return Response(
                    {"detail": "Managers cannot delete administrator accounts."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            try:
                with transaction.atomic():
                    total_deleted, _ = selected.delete()
            except ProtectedError:
                return Response(
                    {
                        "detail": (
                            "Some selected users have reservations and cannot be deleted. "
                            "Deactivate those accounts instead."
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )
            log_audit_event(
                request,
                "bulk_delete",
                "user",
                affected_count=total_deleted,
            )
            return Response(
                {
                    "deleted": len(ids),
                    "total_deleted": total_deleted,
                    "detail": f"{len(ids)} user(s) deleted.",
                }
            )

        if request.user.role != User.Role.ADMIN:
            selected = selected.exclude(role=User.Role.ADMIN)
        with transaction.atomic():
            if operation == "activate":
                updated = selected.update(is_active=True)
            elif operation == "deactivate":
                updated = selected.exclude(pk=request.user.pk).update(is_active=False)
            else:
                updated = selected.update(is_email_verified=True)
        log_audit_event(
            request,
            f"bulk_{operation}",
            "user",
            affected_count=updated,
        )
        return Response({"detail": f"{updated} user(s) updated.", "updated": updated})


class AdminDashboardView(APIView):
    permission_classes = [IsAdminOrManager]

    def get(self, request):
        today = timezone.localdate()
        active_reservations = Reservation.objects.filter(
            status__in=[Reservation.Status.PENDING, Reservation.Status.CONFIRMED],
            check_in__lte=today,
            check_out__gt=today,
        )
        paid = Payment.objects.filter(status=Payment.Status.PAID)
        revenue = paid.aggregate(total=Sum("amount"))["total"] or 0
        start = today - timedelta(days=29)

        daily_revenue = (
            paid.filter(created_at__date__gte=start)
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(total=Sum("amount"))
            .order_by("day")
        )
        daily_bookings = (
            Reservation.objects.filter(created_at__date__gte=start)
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(total=Count("id"))
            .order_by("day")
        )
        customer_growth = (
            User.objects.filter(
                role=User.Role.CUSTOMER,
                date_joined__date__gte=start,
            )
            .annotate(day=TruncDate("date_joined"))
            .values("day")
            .annotate(total=Count("id"))
            .order_by("day")
        )
        monthly_revenue = (
            paid.annotate(month=TruncMonth("created_at"))
            .values("month")
            .annotate(total=Sum("amount"))
            .order_by("month")
        )
        last_month_start = today.replace(day=1) - timedelta(days=1)
        last_month_start = last_month_start.replace(day=1)
        current_month_revenue = paid.filter(
            created_at__date__gte=today.replace(day=1)
        ).aggregate(total=Sum("amount"))["total"] or 0
        previous_month_revenue = paid.filter(
            created_at__date__gte=last_month_start,
            created_at__date__lt=today.replace(day=1),
        ).aggregate(total=Sum("amount"))["total"] or 0
        growth = (
            ((float(current_month_revenue) - float(previous_month_revenue))
             / float(previous_month_revenue) * 100)
            if previous_month_revenue
            else (100.0 if current_month_revenue else 0.0)
        )

        def serialise_rows(rows):
            return [
                {
                    "date": str(row["day"]),
                    "value": float(row["total"]),
                    "total": float(row["total"]),
                }
                for row in rows
            ]

        return Response({
            "statistics": {
                "total_revenue": float(revenue),
                "total_users": User.objects.count(),
                "total_reservations": Reservation.objects.count(),
                "total_rooms": Room.objects.count(),
                "available_rooms": Room.objects.filter(is_active=True).count(),
                "occupied_rooms": active_reservations.values("room").distinct().count(),
                "pending_reservations": Reservation.objects.filter(status=Reservation.Status.PENDING).count(),
                "cancelled_reservations": Reservation.objects.filter(status=Reservation.Status.CANCELLED).count(),
                "revenue_growth": round(growth, 1),
            },
            "daily_revenue": serialise_rows(daily_revenue),
            "daily_bookings": serialise_rows(daily_bookings),
            "customer_growth": serialise_rows(customer_growth),
            "monthly_revenue": [
                {"date": str(row["month"].date()), "value": float(row["total"])}
                for row in monthly_revenue
            ],
            "reservations_by_status": [
                {"status": key, "count": count}
                for key, count in Reservation.objects.values_list("status", flat=True).annotate(
                    count=Count("id")
                ).values_list("status", "count").order_by("status")
            ],
            "payments_by_status": [
                {"status": key, "count": count}
                for key, count in Payment.objects.values_list("status", flat=True).annotate(
                    count=Count("id")
                ).values_list("status", "count").order_by("status")
            ],
        })


# ---------------------------------------------------------------------
# Rooms
# ---------------------------------------------------------------------

class RoomViewSet(BulkDeleteViewSetMixin, viewsets.ModelViewSet):
    """
    Public read access; only ADMIN/MANAGER can create, update or delete.
    Supports ?room_type=, ?min_price=, ?max_price=, ?guests= filters.
    """

    serializer_class = RoomSerializer
    permission_classes = [IsAdminOrManagerOrReadOnly]
    bulk_delete_label = "room"

    def get_queryset(self):
        qs = _room_detail_queryset()

        user = self.request.user
        staff = bool(user and user.is_authenticated and user.is_staff_role)
        if not staff:
            qs = qs.filter(is_active=True)

        params = self.request.query_params
        room_type = params.get("room_type")
        if room_type:
            qs = qs.filter(room_type=room_type)

        min_price = params.get("min_price")
        if min_price:
            qs = qs.filter(price_per_night__gte=min_price)

        max_price = params.get("max_price")
        if max_price:
            qs = qs.filter(price_per_night__lte=max_price)

        guests = params.get("guests")
        if guests:
            qs = qs.filter(capacity__gte=guests)

        return qs

    @action(detail=True, methods=["post"], permission_classes=[permissions.AllowAny])
    def check_availability(self, request, pk=None):
        """POST /rooms/{id}/check_availability/ {check_in, check_out}"""
        room = self.get_object()
        serializer = RoomAvailabilitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        available = room.is_available_for(
            serializer.validated_data["check_in"],
            serializer.validated_data["check_out"],
        )
        return Response({"available": available})



class RoomImageViewSet(AuditMutationMixin, viewsets.ModelViewSet):
    """ADMIN/MANAGER only. Supports ?room=<id> filter."""

    serializer_class = RoomImageSerializer
    permission_classes = [IsAdminOrManager]
    audit_resource = "room_image"

    def get_queryset(self):
        qs = RoomImage.objects.select_related("room")
        room_id = self.request.query_params.get("room")
        if room_id:
            qs = qs.filter(room_id=room_id)
        return qs


# ---------------------------------------------------------------------
# Reservations
# ---------------------------------------------------------------------

class ReservationViewSet(BulkDeleteViewSetMixin, viewsets.ModelViewSet):
    """
    Customers see and manage only their own reservations.
    ADMIN/MANAGER see and manage all of them.
    """

    serializer_class = ReservationSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrAdminOrManager]
    bulk_delete_label = "reservation"

    def get_permissions(self):
        if self.action == "bulk_delete":
            return [permissions.IsAuthenticated(), IsAdminOrManager()]
        return super().get_permissions()

    def get_queryset(self):
        user = self.request.user
        qs = Reservation.objects.select_related("user").prefetch_related(
            Prefetch("room", queryset=_room_detail_queryset())
        )
        mine_only = self.request.query_params.get("mine", "").lower() in {
            "1",
            "true",
        }
        if user.is_staff_role and not mine_only:
            return qs
        return qs.filter(user=user)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        """POST /reservations/{id}/cancel/ — owner or staff can cancel."""
        reservation = self.get_object()
        if reservation.status not in (Reservation.Status.PENDING, Reservation.Status.CONFIRMED):
            return Response(
                {"detail": "Bu bron ýatyrylyp bilinmez."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        reservation.status = Reservation.Status.CANCELLED
        reservation.save(update_fields=["status", "updated_at"])
        log_audit_event(
            request,
            "cancel",
            "reservation",
            object_id=reservation.pk,
        )
        return Response(ReservationSerializer(reservation).data)

    @action(
        detail=True,
        methods=["patch"],
        permission_classes=[permissions.IsAuthenticated, IsAdminOrManager],
    )
    def set_status(self, request, pk=None):
        """PATCH /reservations/{id}/set_status/ {status} — staff only."""
        reservation = self.get_object()
        serializer = ReservationStatusUpdateSerializer(reservation, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        log_audit_event(
            request,
            "set_status",
            "reservation",
            object_id=reservation.pk,
        )
        return Response(ReservationSerializer(reservation).data)


# ---------------------------------------------------------------------
# Payments
# ---------------------------------------------------------------------

class PaymentViewSet(BulkDeleteViewSetMixin, viewsets.ModelViewSet):
    """
    Customers can view (read-only) payments tied to their own reservations.
    Only ADMIN/MANAGER can create/update/delete payment records.
    """

    serializer_class = PaymentSerializer
    permission_classes = [permissions.IsAuthenticated]
    bulk_delete_label = "payment"

    def get_queryset(self):
        user = self.request.user
        qs = Payment.objects.select_related("reservation", "reservation__user")
        if user.is_staff_role:
            return qs
        return qs.filter(reservation__user=user)

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy", "bulk_delete"):
            return [permissions.IsAuthenticated(), IsAdminOrManager()]
        return super().get_permissions()


# ---------------------------------------------------------------------
# Favourites
# ---------------------------------------------------------------------

class FavouriteViewSet(AuditMutationMixin, viewsets.ModelViewSet):
    """A user's own saved/favourited rooms."""

    serializer_class = FavouriteSerializer
    permission_classes = [permissions.IsAuthenticated]
    audit_resource = "favourite"

    def get_queryset(self):
        return Favourite.objects.filter(user=self.request.user).prefetch_related(
            Prefetch("room", queryset=_room_detail_queryset())
        )


# ---------------------------------------------------------------------
# Reviews
# ---------------------------------------------------------------------

class ReviewViewSet(BulkDeleteViewSetMixin, viewsets.ModelViewSet):
    """
    Public read access. Any authenticated customer can create a review;
    only the review's author or staff can edit/delete it.
    Supports ?room=<id> filter.
    """

    serializer_class = ReviewSerializer
    permission_classes = [IsAdminOrManagerOrReadOnly]
    bulk_delete_label = "review"

    def get_queryset(self):
        qs = Review.objects.select_related("user", "room")
        room_id = self.request.query_params.get("room")
        if room_id:
            qs = qs.filter(room_id=room_id)
        return qs

    def get_permissions(self):
        if self.action == "create":
            return [permissions.IsAuthenticated()]
        if self.action in ("update", "partial_update", "destroy"):
            return [permissions.IsAuthenticated(), IsOwnerOrAdminOrManager()]
        return super().get_permissions()


# ---------------------------------------------------------------------
# Newsletter
# ---------------------------------------------------------------------

class NewsLetterSubscriberViewSet(BulkDeleteViewSetMixin, viewsets.ModelViewSet):
    """Anyone can subscribe (create); only staff can list/manage."""

    queryset = NewsLetterSubscriber.objects.all()
    serializer_class = NewsLetterSubscriberSerializer
    bulk_delete_label = "newsletter subscription"
    throttle_scope = "newsletter"

    def get_permissions(self):
        if self.action == "create":
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated(), IsAdminOrManager()]


class AdminContactMessageViewSet(BulkDeleteViewSetMixin, viewsets.ModelViewSet):
    queryset = ContactMessage.objects.all()
    serializer_class = AdminContactMessageSerializer
    permission_classes = [IsAdminOrManager]
    bulk_delete_label = "message"