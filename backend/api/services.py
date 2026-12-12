import secrets
import smtplib
from datetime import timedelta
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.core.mail import EmailMessage
from django.core import signing
from django.db import transaction
from django.utils import timezone

from .models import EmailVerificationCode

EMAIL_VERIFICATION_SALT = "luxehub.email-verification"
EMAIL_VERIFICATION_CODE_LIFETIME = timedelta(minutes=10)
EMAIL_VERIFICATION_CODE_COOLDOWN = timedelta(seconds=60)
EMAIL_VERIFICATION_CODE_MAX_ATTEMPTS = 5
EMAIL_VERIFICATION_CODE_SEND_LIMIT = 5
EMAIL_VERIFICATION_CODE_SEND_WINDOW = timedelta(hours=24)


class EmailDeliveryError(Exception):
    pass


def _send_email(email):
    if (
        settings.EMAIL_BACKEND == "django.core.mail.backends.smtp.EmailBackend"
        and (not settings.EMAIL_HOST_USER or not settings.EMAIL_HOST_PASSWORD)
    ):
        raise EmailDeliveryError(
            "SMTP is not configured. Set EMAIL_HOST_USER and "
            "EMAIL_HOST_PASSWORD in backend/.env."
        )

    if not email.from_email:
        raise EmailDeliveryError(
            "Email delivery is not configured. Set DEFAULT_FROM_EMAIL or EMAIL_HOST_USER."
        )

    try:
        sent = email.send(fail_silently=False)
    except (OSError, smtplib.SMTPException) as error:
        raise EmailDeliveryError(
            "Email could not be delivered. Check the SMTP configuration and try again."
        ) from error

    if sent != 1:
        raise EmailDeliveryError("Email could not be delivered. Please try again.")


def send_verification_email(user):
    if not settings.DEFAULT_FROM_EMAIL:
        raise EmailDeliveryError(
            "Email delivery is not configured. Set DEFAULT_FROM_EMAIL or EMAIL_HOST_USER."
        )

    token = signing.dumps(
        {"user_id": str(user.pk), "email": user.email},
        salt=EMAIL_VERIFICATION_SALT,
        compress=True,
    )
    verification_url = (
        f"{settings.FRONTEND_BASE_URL.rstrip('/')}/verify-email?"
        f"{urlencode({'token': token})}"
    )
    name = user.first_name or user.username
    message = (
        f"Hello {name},\n\n"
        "Please verify your LuxeHub email address by opening this link:\n"
        f"{verification_url}\n\n"
        "This link expires in 24 hours. If you did not create this account, "
        "you can ignore this message."
    )
    _send_email(
        EmailMessage(
            subject="Verify your LuxeHub email address",
            body=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[user.email],
        )
    )


def issue_email_verification_code(user):
    now = timezone.now()
    user_model = get_user_model()

    with transaction.atomic():
        locked_user = user_model.objects.select_for_update().get(pk=user.pk)
        challenge = EmailVerificationCode.objects.select_for_update().filter(
            user=locked_user
        ).first()

        if (
            challenge
            and now < challenge.last_sent_at + EMAIL_VERIFICATION_CODE_COOLDOWN
        ):
            return False

        if challenge and now < (
            challenge.send_window_started_at + EMAIL_VERIFICATION_CODE_SEND_WINDOW
        ):
            if challenge.sent_count >= EMAIL_VERIFICATION_CODE_SEND_LIMIT:
                return False
            challenge.sent_count += 1
        elif challenge:
            challenge.send_window_started_at = now
            challenge.sent_count = 1

        code = f"{secrets.randbelow(1_000_000):06d}"
        if challenge:
            challenge.code_hash = make_password(code)
            challenge.expires_at = now + EMAIL_VERIFICATION_CODE_LIFETIME
            challenge.last_sent_at = now
            challenge.failed_attempts = 0
            challenge.save(
                update_fields=[
                    "code_hash",
                    "expires_at",
                    "last_sent_at",
                    "send_window_started_at",
                    "sent_count",
                    "failed_attempts",
                    "updated_at",
                ]
            )
        else:
            EmailVerificationCode.objects.create(
                user=locked_user,
                code_hash=make_password(code),
                expires_at=now + EMAIL_VERIFICATION_CODE_LIFETIME,
                last_sent_at=now,
            )

        name = locked_user.first_name or locked_user.username
        _send_email(
            EmailMessage(
                subject="Your LuxeHub verification code",
                body=(
                    f"Hello {name},\n\n"
                    f"Your LuxeHub verification code is: {code}\n\n"
                    "This code expires in 10 minutes and can only be used once. "
                    "If you did not request it, you can ignore this email."
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[locked_user.email],
            )
        )

    return True


def consume_email_verification_code(user, code):
    user_model = get_user_model()
    now = timezone.now()

    with transaction.atomic():
        locked_user = user_model.objects.select_for_update().get(pk=user.pk)
        challenge = EmailVerificationCode.objects.select_for_update().filter(
            user=locked_user
        ).first()
        if not challenge:
            return False

        if (
            challenge.expires_at <= now
            or challenge.failed_attempts >= EMAIL_VERIFICATION_CODE_MAX_ATTEMPTS
        ):
            challenge.delete()
            return False

        if not check_password(code, challenge.code_hash):
            challenge.failed_attempts += 1
            if challenge.failed_attempts >= EMAIL_VERIFICATION_CODE_MAX_ATTEMPTS:
                challenge.delete()
            else:
                challenge.save(update_fields=["failed_attempts", "updated_at"])
            return False

        locked_user.is_email_verified = True
        locked_user.save(update_fields=["is_email_verified", "updated_at"])
        challenge.delete()

    return True


def send_contact_email(user, message):
    recipient = settings.CONTACT_RECEIVER_EMAIL
    if not recipient:
        raise EmailDeliveryError(
            "Contact email delivery is not configured. Set CONTACT_RECEIVER_EMAIL."
        )

    name = user.get_full_name().strip() or user.username
    body = (
        f"Contact message from {name} ({user.email})\n"
        f"Account: {user.username}\n\n"
        f"{message}"
    )
    _send_email(
        EmailMessage(
            subject=f"LuxeHub contact message from {name}",
            body=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[recipient],
            reply_to=[user.email],
        )
    )
