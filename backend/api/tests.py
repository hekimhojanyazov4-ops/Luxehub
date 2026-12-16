import re
from datetime import timedelta
from unittest.mock import patch

from django.core.cache import cache
from django.core import mail
from django.core.mail import EmailMessage
from django.utils import timezone
from django.core import signing
from django.test import Client, SimpleTestCase, override_settings
from django.urls import reverse
from rest_framework.test import APITestCase

from .models import (
    ContactMessage,
    EmailVerificationCode,
    NewsLetterSubscriber,
    Payment,
    Reservation,
    Review,
    Room,
    User,
)
from .services import EMAIL_VERIFICATION_SALT, EmailDeliveryError, _send_email
from .throttles import LoginAccountRateThrottle


class SmtpEmailConfigurationTests(SimpleTestCase):
    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend",
        EMAIL_HOST_USER="",
        EMAIL_HOST_PASSWORD="",
    )
    def test_smtp_email_fails_clearly_without_gmail_credentials(self):
        email = EmailMessage(
            subject="Test",
            body="Test",
            from_email="sender@gmail.com",
            to=["recipient@example.com"],
        )

        with self.assertRaisesRegex(
            EmailDeliveryError, "EMAIL_HOST_USER and EMAIL_HOST_PASSWORD"
        ):
            _send_email(email)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        EMAIL_HOST_USER="",
        EMAIL_HOST_PASSWORD="",
    )
    def test_non_smtp_email_backend_does_not_require_smtp_credentials(self):
        email = EmailMessage(
            subject="Test",
            body="Test",
            from_email="sender@example.com",
            to=["recipient@example.com"],
        )

        self.assertIsNone(_send_email(email))


class CorsConfigurationTests(SimpleTestCase):
    def test_vite_ipv4_origin_passes_cors_preflight(self):
        response = Client().options(
            "/api/auth/register/",
            HTTP_ORIGIN="http://127.0.0.1:5173",
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS="content-type",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response["Access-Control-Allow-Origin"],
            "http://127.0.0.1:5173",
        )


class TokenLoginTests(APITestCase):
    def setUp(self):
        User.objects.create_user(
            username="luxe-guest",
            email="guest@example.com",
            password="SecurePass123!",
            first_name="Luxe",
            last_name="Guest",
            phone="+99361123456",
            is_email_verified=True,
        )

    def test_login_is_throttled_per_account_across_client_ips(self):
        rates = {
            **LoginAccountRateThrottle.THROTTLE_RATES,
            "login_account": "1/minute",
        }
        with patch.object(LoginAccountRateThrottle, "THROTTLE_RATES", rates):
            cache.clear()
            try:
                first_response = self.client.post(
                    reverse("token_obtain_pair"),
                    {"username": "guest@example.com", "password": "SecurePass123!"},
                    format="json",
                    REMOTE_ADDR="192.0.2.10",
                )
                second_response = self.client.post(
                    reverse("token_obtain_pair"),
                    {"username": "GUEST@example.com", "password": "SecurePass123!"},
                    format="json",
                    REMOTE_ADDR="192.0.2.11",
                )
            finally:
                cache.clear()

        self.assertEqual(first_response.status_code, 200)
        self.assertEqual(second_response.status_code, 429)

    def test_customer_can_obtain_tokens_with_email(self):
        response = self.client.post(
            reverse("token_obtain_pair"),
            {"username": "GUEST@example.com", "password": "SecurePass123!"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_registration_creates_unverified_user_without_sending_email(self):
        response = self.client.post(
            reverse("register"),
            {
                "username": "new-guest",
                "email": "new@example.com",
                "password": "SecurePass123!",
                "first_name": "New",
                "last_name": "Guest",
                "phone": "+99364123456",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertIn("6-digit verification code", response.data["detail"])
        user = User.objects.get(username="new-guest")
        self.assertFalse(user.is_email_verified)

    def test_register_rejects_duplicate_username(self):
        response = self.client.post(
            reverse("register"),
            {
                "username": "luxe-guest",
                "email": "another@example.com",
                "password": "SecurePass123!",
                "first_name": "Another",
                "last_name": "Guest",
                "phone": "+99364123457",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="no-reply@example.com",
    )
    def test_unverified_user_receives_code_and_gets_tokens_after_verifying(self):
        User.objects.create_user(
            username="unverified",
            email="unverified@example.com",
            password="SecurePass123!",
            first_name="Unverified",
            last_name="Guest",
            phone="+99364123458",
        )

        response = self.client.post(
            reverse("token_obtain_pair"),
            {"username": "unverified", "password": "SecurePass123!"},
            format="json",
        )

        self.assertEqual(response.status_code, 202)
        self.assertTrue(response.data["verification_required"])
        self.assertNotIn("access", response.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["unverified@example.com"])
        code = re.search(r"code is: (\d{6})", mail.outbox[0].body).group(1)

        response = self.client.post(
            reverse("verify-email-code"),
            {"email": "UNVERIFIED@example.com", "code": code},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        user = User.objects.get(username="unverified")
        self.assertTrue(user.is_email_verified)

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {response.data['access']}"
        )
        self.assertEqual(self.client.get(reverse("me")).status_code, 200)

        response = self.client.post(
            reverse("verify-email-code"),
            {"email": "unverified@example.com", "code": code},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="no-reply@example.com",
    )
    def test_verification_code_is_rate_limited_and_attempt_limited(self):
        User.objects.create_user(
            username="otp-guest",
            email="otp@example.com",
            password="SecurePass123!",
            first_name="OTP",
            last_name="Guest",
            phone="+99364123459",
        )
        payload = {"username": "otp@example.com", "password": "SecurePass123!"}

        response = self.client.post(
            reverse("token_obtain_pair"), payload, format="json"
        )
        self.assertEqual(response.status_code, 202)
        code = re.search(r"code is: (\d{6})", mail.outbox[0].body).group(1)

        response = self.client.post(
            reverse("token_obtain_pair"), payload, format="json"
        )
        self.assertEqual(response.status_code, 202)
        self.assertEqual(len(mail.outbox), 1)

        wrong_code = "000000" if code != "000000" else "000001"
        for _ in range(5):
            response = self.client.post(
                reverse("verify-email-code"),
                {"email": "otp@example.com", "code": wrong_code},
                format="json",
            )
            self.assertEqual(response.status_code, 400)

        self.assertFalse(
            EmailVerificationCode.objects.filter(user__email="otp@example.com").exists()
        )

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="no-reply@example.com",
    )
    def test_expired_verification_code_is_rejected(self):
        user = User.objects.create_user(
            username="expired-otp",
            email="expired@example.com",
            password="SecurePass123!",
            first_name="Expired",
            last_name="Guest",
            phone="+99364123460",
        )
        self.client.post(
            reverse("token_obtain_pair"),
            {"username": user.email, "password": "SecurePass123!"},
            format="json",
        )
        code = re.search(r"code is: (\d{6})", mail.outbox[0].body).group(1)
        challenge = EmailVerificationCode.objects.get(user=user)
        challenge.expires_at = timezone.now() - timedelta(seconds=1)
        challenge.save(update_fields=["expires_at", "updated_at"])

        response = self.client.post(
            reverse("verify-email-code"),
            {"email": user.email, "code": code},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        user.refresh_from_db()
        self.assertFalse(user.is_email_verified)

    def test_invalid_password_does_not_reveal_verification_state(self):
        User.objects.create_user(
            username="unverified-private",
            email="unverified-private@example.com",
            password="SecurePass123!",
            first_name="Private",
            last_name="Guest",
            phone="+99364123459",
        )

        response = self.client.post(
            reverse("token_obtain_pair"),
            {"username": "unverified-private", "password": "WrongPassword123!"},
            format="json",
        )

        self.assertEqual(response.status_code, 401)
        self.assertNotIn("Verify your email", response.data["detail"])

    def test_verification_token_confirms_user_and_cannot_verify_another_email(self):
        user = User.objects.get(username="luxe-guest")
        token = signing.dumps(
            {"user_id": str(user.pk), "email": user.email},
            salt=EMAIL_VERIFICATION_SALT,
        )

        response = self.client.post(
            reverse("verify-email"),
            {"token": token},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        user.refresh_from_db()
        self.assertTrue(user.is_email_verified)

        invalid_token = signing.dumps(
            {"user_id": str(user.pk), "email": "attacker@example.com"},
            salt=EMAIL_VERIFICATION_SALT,
        )
        response = self.client.post(
            reverse("verify-email"),
            {"token": invalid_token},
            format="json",
        )
        self.assertEqual(response.status_code, 400)


class RoomApiTests(APITestCase):
    def setUp(self):
        self.room = Room.objects.create(
            room_type=Room.RoomType.DOUBLE,
            number=101,
            description="A comfortable double room.",
            price_per_night="120.00",
            capacity=2,
        )

    def test_room_list_is_public_and_paginated(self):
        response = self.client.get(reverse("room-list"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], str(self.room.id))

    def test_room_list_aggregates_ratings_without_loading_review_rows(self):
        for username, stars in (("rating-one", 4), ("rating-two", 5)):
            reviewer = User.objects.create_user(
                username=username,
                email=f"{username}@example.com",
                password="SecurePass123!",
                first_name="Rating",
                last_name="Guest",
                phone=f"+99362{stars}23456",
            )
            Review.objects.create(
                user=reviewer,
                room=self.room,
                comment="A comfortable stay.",
                stars=stars,
            )

        with self.assertNumQueries(3):
            response = self.client.get(reverse("room-list"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["results"][0]["average_rating"], 4.5)

    def test_public_availability_and_authenticated_reservation(self):
        check_in = timezone.localdate() + timedelta(days=30)
        check_out = check_in + timedelta(days=2)
        response = self.client.post(
            reverse("room-check-availability", kwargs={"pk": self.room.id}),
            {"check_in": check_in.isoformat(), "check_out": check_out.isoformat()},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["available"])

        user = User.objects.create_user(
            username="booking-guest",
            email="booking@example.com",
            password="SecurePass123!",
            first_name="Booking",
            last_name="Guest",
            phone="+99362123456",
        )
        self.client.force_authenticate(user=user)
        reservation_response = self.client.post(
            reverse("reservation-list"),
            {
                "room": str(self.room.id),
                "check_in": check_in.isoformat(),
                "check_out": check_out.isoformat(),
                "guests_count": 2,
            },
            format="json",
        )

        self.assertEqual(reservation_response.status_code, 201)
        self.assertEqual(reservation_response.data["status"], Reservation.Status.PENDING)
        self.assertEqual(reservation_response.data["total_price"], "240.00")

    def test_staff_cannot_create_customer_reservations(self):
        staff_user = User.objects.create_user(
            username="booking-manager",
            email="manager@example.com",
            password="SecurePass123!",
            first_name="Booking",
            last_name="Manager",
            phone="+99363123456",
            role=User.Role.MANAGER,
        )
        self.client.force_authenticate(user=staff_user)
        check_in = timezone.localdate() + timedelta(days=30)
        check_out = check_in + timedelta(days=2)

        response = self.client.post(
            reverse("reservation-list"),
            {
                "room": str(self.room.id),
                "check_in": check_in.isoformat(),
                "check_out": check_out.isoformat(),
                "guests_count": 1,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("Only customer accounts", response.data["user"][0])

    def test_staff_can_filter_reservations_to_their_own(self):
        staff_user = User.objects.create_user(
            username="reservation-manager",
            email="reservations-manager@example.com",
            password="SecurePass123!",
            first_name="Reservation",
            last_name="Manager",
            phone="+99365123456",
            role=User.Role.MANAGER,
        )
        customer = User.objects.create_user(
            username="reservation-customer",
            email="reservations-customer@example.com",
            password="SecurePass123!",
            first_name="Reservation",
            last_name="Customer",
            phone="+99371123456",
        )
        check_in = timezone.localdate() + timedelta(days=30)
        reservation = Reservation.objects.create(
            user=customer,
            room=self.room,
            check_in=check_in,
            check_out=check_in + timedelta(days=1),
            guests_count=1,
        )
        self.client.force_authenticate(user=staff_user)

        response = self.client.get(reverse("reservation-list"), {"mine": "1"})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 0)
        self.assertNotIn(
            str(reservation.id),
            [item["id"] for item in response.data["results"]],
        )


class ContactMessageTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="contact-guest",
            email="contact@example.com",
            password="SecurePass123!",
            first_name="Contact",
            last_name="Guest",
            phone="+99372123456",
            is_email_verified=True,
        )

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        DEFAULT_FROM_EMAIL="no-reply@example.com",
        CONTACT_RECEIVER_EMAIL="support@example.com",
    )
    def test_authenticated_message_is_delivered_to_support(self):
        from django.core import mail

        self.client.force_authenticate(user=self.user)
        response = self.client.post(
            reverse("contact-message"),
            {"message": "I need help with my upcoming stay."},
            format="json",
        )

        self.assertEqual(response.status_code, 202)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["support@example.com"])
        self.assertEqual(mail.outbox[0].reply_to, ["contact@example.com"])
        self.assertIn("I need help", mail.outbox[0].body)
        saved_message = ContactMessage.objects.get()
        self.assertEqual(saved_message.name, "Contact Guest")
        self.assertEqual(saved_message.email, self.user.email)
        self.assertEqual(saved_message.message, "I need help with my upcoming stay.")

    def test_contact_endpoint_requires_authentication(self):
        response = self.client.post(
            reverse("contact-message"),
            {"message": "I need help."},
            format="json",
        )

        self.assertEqual(response.status_code, 401)


class ReviewAuthorizationTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="review-guest",
            email="review@example.com",
            password="SecurePass123!",
            first_name="Review",
            last_name="Guest",
            phone="+99363123456",
            is_email_verified=True,
        )
        self.room = Room.objects.create(
            room_type=Room.RoomType.DOUBLE,
            number=901,
            description="Review test room.",
            price_per_night="120.00",
            capacity=2,
        )
        self.client.force_authenticate(user=self.user)

    def test_customer_without_completed_reservation_cannot_review_room(self):
        response = self.client.post(
            reverse("review-list"),
            {
                "room": str(self.room.pk),
                "comment": "A pleasant stay.",
                "stars": 5,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("completed reservation", response.data["room"][0])
        self.assertFalse(Review.objects.exists())

    def test_customer_with_completed_reservation_can_review_room(self):
        check_in = timezone.localdate() + timedelta(days=30)
        Reservation.objects.create(
            user=self.user,
            room=self.room,
            check_in=check_in,
            check_out=check_in + timedelta(days=1),
            guests_count=1,
            status=Reservation.Status.COMPLETED,
        )

        response = self.client.post(
            reverse("review-list"),
            {
                "room": str(self.room.pk),
                "comment": "A pleasant stay.",
                "stars": 5,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Review.objects.get().user, self.user)


class AdminBulkDeleteTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            username="bulk-admin",
            email="bulk-admin@example.com",
            password="SecurePass123!",
            first_name="Bulk",
            last_name="Admin",
            phone="+99361111111",
            role=User.Role.ADMIN,
        )
        self.customer = User.objects.create_user(
            username="bulk-customer",
            email="bulk-customer@example.com",
            password="SecurePass123!",
            first_name="Bulk",
            last_name="Customer",
            phone="+99362111111",
        )
        self.deletable_user = User.objects.create_user(
            username="bulk-removable",
            email="bulk-removable@example.com",
            password="SecurePass123!",
            first_name="Removable",
            last_name="Customer",
            phone="+99364111111",
        )
        self.second_customer = User.objects.create_user(
            username="bulk-second-customer",
            email="bulk-second@example.com",
            password="SecurePass123!",
            first_name="Second",
            last_name="Customer",
            phone="+99365111111",
        )
        self.room = Room.objects.create(
            room_type=Room.RoomType.DOUBLE,
            number=801,
            description="Bulk deletion test room.",
            price_per_night="100.00",
            capacity=2,
        )
        self.empty_room = Room.objects.create(
            room_type=Room.RoomType.SINGLE,
            number=802,
            description="An unused room.",
            price_per_night="80.00",
            capacity=1,
        )
        check_in = timezone.localdate() + timedelta(days=30)
        self.reservation = Reservation.objects.create(
            user=self.customer,
            room=self.room,
            check_in=check_in,
            check_out=check_in + timedelta(days=1),
            guests_count=1,
        )
        self.reservation_to_delete = Reservation.objects.create(
            user=self.second_customer,
            room=self.room,
            check_in=check_in + timedelta(days=2),
            check_out=check_in + timedelta(days=3),
            guests_count=1,
        )
        self.payment = Payment.objects.create(
            reservation=self.reservation,
            amount="100.00",
        )
        self.review = Review.objects.create(
            user=self.customer,
            room=self.room,
            comment="A pleasant stay.",
            stars=5,
        )
        self.subscriber = NewsLetterSubscriber.objects.create(email="bulk@example.com")
        self.message = ContactMessage.objects.create(
            name="Bulk Guest",
            email="bulk-guest@example.com",
            message="Please help with a booking.",
        )
        self.client.force_authenticate(user=self.admin)

    def test_staff_can_bulk_delete_all_admin_resources(self):
        endpoints = [
            ("/api/users/bulk/", self.deletable_user.pk, {"operation": "delete"}),
            ("/api/rooms/bulk-delete/", self.empty_room.pk, {}),
            ("/api/reservations/bulk-delete/", self.reservation_to_delete.pk, {}),
            ("/api/reviews/bulk-delete/", self.review.pk, {}),
            ("/api/messages/bulk-delete/", self.message.pk, {}),
            ("/api/newsletter/bulk-delete/", self.subscriber.pk, {}),
            ("/api/payments/bulk-delete/", self.payment.pk, {}),
        ]

        for endpoint, object_id, extra_data in endpoints:
            with self.subTest(endpoint=endpoint):
                response = self.client.post(
                    endpoint,
                    {"ids": [str(object_id)], **extra_data},
                    format="json",
                )
                self.assertEqual(response.status_code, 200, response.data)
                self.assertEqual(response.data["deleted"], 1)

    def test_customer_cannot_bulk_delete_admin_records(self):
        self.client.force_authenticate(user=self.customer)

        response = self.client.post(
            "/api/rooms/bulk-delete/",
            {"ids": [str(self.room.pk)]},
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertTrue(Room.objects.filter(pk=self.room.pk).exists())

    def test_admin_bulk_delete_is_audited_without_record_contents(self):
        with self.assertLogs("api.audit", level="INFO") as captured:
            response = self.client.post(
                "/api/rooms/bulk-delete/",
                {"ids": [str(self.empty_room.pk)]},
                format="json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertIn('"action":"bulk_delete"', captured.output[0])
        self.assertIn('"resource":"room"', captured.output[0])
        self.assertNotIn("Bulk deletion test room", captured.output[0])

    def test_manager_cannot_bulk_delete_admin_user(self):
        manager = User.objects.create_user(
            username="bulk-manager",
            email="bulk-manager@example.com",
            password="SecurePass123!",
            first_name="Bulk",
            last_name="Manager",
            phone="+99363111111",
            role=User.Role.MANAGER,
        )
        self.client.force_authenticate(user=manager)

        response = self.client.post(
            "/api/users/bulk/",
            {"ids": [str(self.admin.pk)], "operation": "delete"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertTrue(User.objects.filter(pk=self.admin.pk).exists())
