import smtplib
from urllib.parse import urlencode

from django.conf import settings
from django.core.mail import EmailMessage
from django.core import signing


EMAIL_VERIFICATION_SALT = "luxehub.email-verification"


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
