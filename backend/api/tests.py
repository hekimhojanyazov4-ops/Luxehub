from datetime import timedelta

from django.utils import timezone
from django.urls import reverse
from rest_framework.test import APITestCase

from .models import Reservation, Room, User


class TokenLoginTests(APITestCase):
    def setUp(self):
        User.objects.create_user(
            username="luxe-guest",
            email="guest@example.com",
            password="SecurePass123!",
            first_name="Luxe",
            last_name="Guest",
            phone="+99361123456",
        )

    def test_customer_can_obtain_tokens_with_email(self):
        response = self.client.post(
            reverse("token_obtain_pair"),
            {"username": "GUEST@example.com", "password": "SecurePass123!"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)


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
