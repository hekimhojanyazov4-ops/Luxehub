"""
Django JSON Database Importer
=============================
Ulanylyşy (Usage):
    1. Bu faýly we `hotel_database.json` faýlyny Django taslamaňyzyň düýp bukjasyna (manage.py ýanyna) goýuň.
    2. Aşakdaky buýrugy işlediň:
       python import_database.py --settings=config.settings --app=hotel

    Eger öňki maglumatlary pozup täzeden ýüklemek isleseňiz:
       python import_database.py --settings=config.settings --app=hotel --clear
"""

import argparse
import json
import os
import sys
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

import django
from django.apps import apps
from django.db import models, transaction
from django.utils import timezone


def setup_django(settings_module: str | None) -> None:
    if settings_module:
        os.environ.setdefault("DJANGO_SETTINGS_MODULE", settings_module)
    elif not os.environ.get("DJANGO_SETTINGS_MODULE"):
        raise RuntimeError(
            "DJANGO_SETTINGS_MODULE görkezilmedi. Mysal: --settings=myproject.settings"
        )
    django.setup()


def resolve_models(app_label: str | None):
    if app_label:
        get_model = lambda name: apps.get_model(app_label, name)
    else:
        # Room modelini saklaýan app-y awtomatiki tapmak
        found_app = None
        for cfg in apps.get_app_configs():
            try:
                cfg.get_model("Room")
                cfg.get_model("Reservation")
                found_app = cfg.label
                break
            except LookupError:
                continue
        if not found_app:
            raise LookupError(
                "Room/Reservation modellerini saklaýan Django app tapylmady. --app=<app_ady> görkeziň."
            )
        get_model = lambda name: apps.get_model(found_app, name)

    return {
        "User": get_model("User"),
        "EmailVerificationCode": get_model("EmailVerificationCode"),
        "Room": get_model("Room"),
        "RoomImage": get_model("RoomImage"),
        "Reservation": get_model("Reservation"),
        "Payment": get_model("Payment"),
        "Favourite": get_model("Favourite"),
        "Review": get_model("Review"),
        "NewsLetterSubscriber": get_model("NewsLetterSubscriber"),
        "ContactMessage": get_model("ContactMessage"),
    }


def clear_existing_data(m: dict) -> None:
    m["Payment"].objects.all().delete()
    m["Reservation"].objects.all().delete()
    m["Review"].objects.all().delete()
    m["Favourite"].objects.all().delete()
    m["RoomImage"].objects.all().delete()
    m["Room"].objects.all().delete()
    m["EmailVerificationCode"].objects.all().delete()
    m["NewsLetterSubscriber"].objects.all().delete()
    m["ContactMessage"].objects.all().delete()
    m["User"].objects.all().delete()


def parse_dt(value: str | None):
    if not value:
        return None
    dt = datetime.fromisoformat(value)
    if timezone.is_naive(dt):
        dt = timezone.make_aware(dt, timezone.get_current_timezone())
    return dt


def import_data(json_path: Path, m: dict, clear: bool = False) -> dict[str, int]:
    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    counts = {k: 0 for k in data.keys()}

    with transaction.atomic():
        if clear:
            clear_existing_data(m)

        # 1. Users
        user_map = {}
        User = m["User"]
        for item in data.get("users", []):
            user, created = User.objects.get_or_create(
                username=item["username"],
                defaults={
                    "email": item["email"].strip().lower(),
                    "first_name": item["first_name"],
                    "last_name": item["last_name"],
                    "phone": item["phone"].strip(),
                    "role": item["role"],
                    "is_staff": item["is_staff"],
                    "is_superuser": item["is_superuser"],
                    "is_active": item["is_active"],
                    "is_email_verified": item["is_email_verified"],
                },
            )
            if created:
                user.set_password(item["password"])
                user.save(update_fields=["password"])
                counts["users"] += 1
            user_map[user.username] = user

        # 2. EmailVerificationCodes
        EVC = m["EmailVerificationCode"]
        for item in data.get("email_verification_codes", []):
            user = user_map.get(item["user_username"])
            if not user:
                continue
            _, created = EVC.objects.get_or_create(
                user=user,
                defaults={
                    "code_hash": item["code_hash"],
                    "expires_at": parse_dt(item["expires_at"]),
                    "last_sent_at": parse_dt(item["last_sent_at"]),
                    "send_window_started_at": parse_dt(item["send_window_started_at"]),
                    "sent_count": item["sent_count"],
                    "failed_attempts": item["failed_attempts"],
                },
            )
            if created:
                counts["email_verification_codes"] += 1

        # 3. Rooms
        room_map = {}
        Room = m["Room"]
        for item in data.get("rooms", []):
            room, created = Room.objects.get_or_create(
                number=item["number"],
                defaults={
                    "room_type": item["room_type"],
                    "description": item["description"],
                    "price_per_night": Decimal(item["price_per_night"]),
                    "discount_price_per_night": (
                        Decimal(item["discount_price_per_night"])
                        if item["discount_price_per_night"] is not None
                        else None
                    ),
                    "capacity": item["capacity"],
                    "is_active": item["is_active"],
                },
            )
            if created:
                room.full_clean()
                counts["rooms"] += 1
            room_map[room.number] = room

        # 4. RoomImages
        RoomImage = m["RoomImage"]
        for item in data.get("room_images", []):
            room = room_map.get(item["room_number"])
            if not room:
                continue
            _, created = RoomImage.objects.get_or_create(
                room=room,
                image=item["image"],
                defaults={"is_primary": item["is_primary"]},
            )
            if created:
                counts["room_images"] += 1

        # 5. Reservations
        Reservation = m["Reservation"]
        reservation_list = []
        today = timezone.localdate()
        for item in data.get("reservations", []):
            user = user_map.get(item["user_username"])
            room = room_map.get(item["room_number"])
            if not user or not room:
                continue

            ci = date.fromisoformat(item["check_in"])
            co = date.fromisoformat(item["check_out"])
            nights = (co - ci).days

            res = Reservation(
                user=user,
                room=room,
                check_in=ci,
                check_out=co,
                guests_count=item["guests_count"],
                total_price=Decimal(nights) * room.price_per_night,
                status=item["status"],
            )

            # Taryhy (COMPLETED/CANCELLED) bronlarda check_in < şu gün bolup biler;
            # Reservation.clean() geçmiş senäni gadagan edýändigi üçin şolary göni Model.save bilen ýazýarys.
            if ci < today and item["status"] in ("COMPLETED", "CANCELLED"):
                if co <= ci:
                    raise ValueError(f"Nädogry seneler: {ci} -> {co}")
                if res.guests_count > room.capacity:
                    raise ValueError(f"Myhman sany otag sygymyndan uly: {room.number}")
                models.Model.save(res)
            else:
                res.save()

            reservation_list.append(res)
            counts["reservations"] += 1

        # 6. Payments
        Payment = m["Payment"]
        for item in data.get("payments", []):
            idx = item["reservation_index"]
            if idx >= len(reservation_list):
                continue
            res = reservation_list[idx]
            _, created = Payment.objects.get_or_create(
                reservation=res,
                defaults={
                    "amount": Decimal(item["amount"]),
                    "method": item["method"],
                    "status": item["status"],
                    "transaction_id": item["transaction_id"],
                    "paid_at": parse_dt(item["paid_at"]),
                },
            )
            if created:
                counts["payments"] += 1

        # 7. Favourites
        Favourite = m["Favourite"]
        for item in data.get("favourites", []):
            user = user_map.get(item["user_username"])
            room = room_map.get(item["room_number"])
            if not user or not room:
                continue
            _, created = Favourite.objects.get_or_create(user=user, room=room)
            if created:
                counts["favourites"] += 1

        # 8. Reviews
        Review = m["Review"]
        for item in data.get("reviews", []):
            user = user_map.get(item["user_username"])
            room = room_map.get(item["room_number"])
            if not user or not room:
                continue
            _, created = Review.objects.get_or_create(
                user=user,
                room=room,
                defaults={
                    "stars": item["stars"],
                    "comment": item["comment"],
                },
            )
            if created:
                counts["reviews"] += 1

        # 9. NewsLetterSubscribers
        NLS = m["NewsLetterSubscriber"]
        for item in data.get("newsletter_subscribers", []):
            _, created = NLS.objects.get_or_create(
                email=item["email"],
                defaults={"is_active": item["is_active"]},
            )
            if created:
                counts["newsletter_subscribers"] += 1

        # 10. ContactMessages
        CM = m["ContactMessage"]
        for item in data.get("contact_messages", []):
            CM.objects.create(
                name=item["name"],
                email=item["email"],
                message=item["message"],
            )
            counts["contact_messages"] += 1

    return counts


def main():
    parser = argparse.ArgumentParser(description="Hotel JSON databazasyny Django-a import etmek.")
    parser.add_argument(
        "--file",
        default="hotel_database.json",
        help="JSON faýlynyň ýoly (başlangyç: hotel_database.json)",
    )
    parser.add_argument(
        "--settings",
        default=None,
        help="DJANGO_SETTINGS_MODULE (mysal: config.settings)",
    )
    parser.add_argument(
        "--app",
        default=None,
        help="Modelleriň ýerleşýän Django app ady (mysal: hotel)",
    )
    parser.add_argument(
        "--clear",
        action="store_true",
        help="Import etmezden öň bar bolan ähli maglumatlary pozmak",
    )
    args = parser.parse_args()

    sys.path.insert(0, str(Path.cwd()))
    setup_django(args.settings)
    m = resolve_models(args.app)

    json_path = Path(args.file)
    if not json_path.exists():
        raise FileNotFoundError(f"JSON faýly tapylmady: {json_path.resolve()}")

    counts = import_data(json_path, m, clear=args.clear)
    print("Import üstünlikli tamamlandy:")
    for model_name, count in counts.items():
        print(f"  - {model_name}: {count} ýazgy goşuldy")


if __name__ == "__main__":
    main()