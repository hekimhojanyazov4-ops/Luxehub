import secrets
from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand, CommandError
from django.db import connections, transaction
from django.utils import timezone

from api.models import (
    ContactMessage,
    Favourite,
    NewsLetterSubscriber,
    Payment,
    Reservation,
    Review,
    Room,
    User,
)


class Command(BaseCommand):
    help = 'Add a repeatable medium-sized LuxeHub demo dataset to PostgreSQL.'

    def handle(self, *args, **options):
        if connections['default'].vendor != 'postgresql':
            raise CommandError('Test data can only be seeded into PostgreSQL.')

        counts = {}
        customer_password = secrets.token_urlsafe(18)
        staff_password = None

        with transaction.atomic():
            rooms = self._rooms(counts)
            customers, created_customers = self._customers(
                counts, customer_password
            )

            staff, staff_password = self._staff_account(counts)
            reservations = self._reservations(counts, rooms, customers)
            self._payments(counts, reservations)
            self._favourites(counts, rooms, customers)
            self._reviews(counts, rooms, customers)
            self._newsletter_subscribers(counts)
            self._contact_messages(counts)

        self.stdout.write(self.style.SUCCESS('Demo dataset is ready.'))
        if counts:
            self.stdout.write('Records created: ' + ', '.join(
                f'{name}={count}' for name, count in sorted(counts.items())
            ))
        else:
            self.stdout.write('No new records were needed; demo data already exists.')
        if created_customers:
            self.stdout.write(
                self.style.WARNING(
                    'Test customer logins created this run: '
                    + ', '.join(created_customers)
                    + f' / {customer_password}'
                )
            )
        if staff_password:
            self.stdout.write(
                self.style.WARNING(
                    f'Test staff login: {staff.username} / {staff_password}'
                )
            )
        elif staff:
            self.stdout.write(
                'Existing test staff account reused; its password was not changed.'
            )

    def _record(self, counts, label, queryset, lookup, defaults):
        instance, created = queryset.get_or_create(**lookup, defaults=defaults)
        if created:
            counts[label] = counts.get(label, 0) + 1
        return instance, created

    def _rooms(self, counts):
        types = [
            Room.RoomType.SINGLE,
            Room.RoomType.DOUBLE,
            Room.RoomType.DELUXE,
            Room.RoomType.SUITE,
        ]
        rooms = []
        for index in range(1, 31):
            room_type = types[(index - 1) % len(types)]
            number = 9000 + index
            room, created = self._record(
                counts,
                'rooms',
                Room.objects,
                {'number': number},
                {
                    'room_type': room_type,
                    'description': f'[LuxeHub demo] {room_type.title()} room {number}.',
                    'price_per_night': Decimal('80.00') + (index % 10) * Decimal('15.00'),
                    'capacity': (index % 4) + 1,
                    'is_active': True,
                },
            )
            if not created and (
                not room.description.startswith('[LuxeHub demo]') or not room.is_active
            ):
                raise CommandError(
                    f'Room {number} exists but is not an active demo room.'
                )
            rooms.append(room)
        return rooms

    def _customers(self, counts, password):
        customers = []
        created_usernames = []
        for index in range(1, 21):
            username = f'luxehub_test_customer_{index:02d}'
            email = f'guest{index:03d}@seed.luxehub.invalid'
            phone = f'+99361{900000 + index:06d}'
            customer = User.objects.filter(username=username).first()
            if customer is None:
                if User.objects.filter(email=email).exists() or User.objects.filter(
                    phone=phone
                ).exists():
                    raise CommandError(
                        f'The demo email or phone for {username} is already in use.'
                    )
                customer = User.objects.create_user(
                    username=username,
                    email=email,
                    password=password,
                    first_name=f'Test{index:02d}',
                    last_name='Guest',
                    phone=phone,
                    role=User.Role.CUSTOMER,
                    is_email_verified=True,
                )
                counts['customers'] = counts.get('customers', 0) + 1
                created_usernames.append(username)
            elif (
                customer.email != email
                or customer.phone != phone
                or customer.role != User.Role.CUSTOMER
                or customer.is_staff
                or customer.is_superuser
                or not customer.is_active
                or not customer.is_email_verified
            ):
                raise CommandError(
                    f'Account {username} exists but is not the expected demo account.'
                )
            customers.append(customer)
        return customers, created_usernames

    def _staff_account(self, counts):
        username = 'luxehub_test_admin'
        email = 'admin@seed.luxehub.invalid'
        phone = '+99361990000'
        staff = User.objects.filter(username=username).first()
        if staff:
            if (
                staff.email != email
                or staff.phone != phone
                or staff.role != User.Role.ADMIN
                or not staff.is_staff
                or staff.is_superuser
                or not staff.is_email_verified
                or not staff.is_active
            ):
                raise CommandError(
                    f'Account {username} exists but is not the expected demo staff account.'
                )
            return staff, None

        if User.objects.filter(email=email).exists() or User.objects.filter(phone=phone).exists():
            raise CommandError(
                'The demo staff email or phone is already used by another account.'
            )

        password = secrets.token_urlsafe(24)
        staff = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name='Demo',
            last_name='Admin',
            phone=phone,
            role=User.Role.ADMIN,
            is_staff=True,
            is_superuser=False,
            is_email_verified=True,
        )
        counts['staff_accounts'] = counts.get('staff_accounts', 0) + 1
        return staff, password

    def _reservations(self, counts, rooms, customers):
        today = timezone.localdate()
        reservations = []
        statuses = [
            Reservation.Status.CONFIRMED,
            Reservation.Status.CANCELLED,
            Reservation.Status.CONFIRMED,
            Reservation.Status.CANCELLED,
        ]
        for index in range(100):
            room = rooms[index % len(rooms)]
            customer = customers[index % len(customers)]
            start = today + timedelta(days=30 + (index // 30) * 10)
            end = start + timedelta(days=2)
            status = (
                Reservation.Status.PENDING
                if index < len(customers)
                else statuses[index % len(statuses)]
            )
            reservation, _ = self._record(
                counts,
                'reservations',
                Reservation.objects,
                {
                    'user': customer,
                    'room': room,
                    'check_in': start,
                    'check_out': end,
                },
                {
                    'guests_count': min(room.capacity, (index % 3) + 1),
                    'status': status,
                },
            )
            reservations.append(reservation)
        return reservations

    def _payments(self, counts, reservations):
        methods = list(Payment.Method)
        statuses = list(Payment.Status)
        for index, reservation in enumerate(reservations):
            status = statuses[index % len(statuses)]
            self._record(
                counts,
                'payments',
                Payment.objects,
                {'reservation': reservation},
                {
                    'amount': reservation.total_price,
                    'method': methods[index % len(methods)],
                    'status': status,
                    'transaction_id': f'LUXEHUB-DEMO-{index + 1:03d}',
                    'paid_at': timezone.now() if status == Payment.Status.PAID else None,
                },
            )

    def _favourites(self, counts, rooms, customers):
        for customer_index, customer in enumerate(customers):
            for offset in range(3):
                room = rooms[(customer_index * 3 + offset) % len(rooms)]
                self._record(
                    counts,
                    'favourites',
                    Favourite.objects,
                    {'user': customer, 'room': room},
                    {},
                )

    def _reviews(self, counts, rooms, customers):
        for index, customer in enumerate(customers):
            room = rooms[index]
            self._record(
                counts,
                'reviews',
                Review.objects,
                {'user': customer, 'room': room},
                {
                    'comment': f'[LuxeHub demo] Sample review {index + 1}.',
                    'stars': (index % 5) + 1,
                },
            )

    def _newsletter_subscribers(self, counts):
        for index in range(1, 21):
            self._record(
                counts,
                'newsletter_subscribers',
                NewsLetterSubscriber.objects,
                {'email': f'subscriber{index:03d}@seed.luxehub.invalid'},
                {'is_active': index % 4 != 0},
            )

    def _contact_messages(self, counts):
        for index in range(1, 21):
            email = f'message{index:03d}@seed.luxehub.invalid'
            message = f'[LuxeHub demo] Sample contact message {index}.'
            self._record(
                counts,
                'contact_messages',
                ContactMessage.objects,
                {'email': email, 'message': message},
                {
                    'name': f'Demo Guest {index:02d}',
                },
            )
