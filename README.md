# LuxeHub
MADE WITH HELP OF GITHUB COPILOT AGENT

LuxeHub is a hotel room booking application with a React/Vite frontend and a
Django REST Framework API.

## Run locally

1. Configure `backend/.env` with a Django `SECRET_KEY` and PostgreSQL connection
   values: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, and
   `POSTGRES_HOST` (`POSTGRES_PORT` defaults to `5432`). The backend requires
   PostgreSQL and does not fall back to SQLite. Do not commit secrets.
   Django defaults to `DEBUG=False` when the setting is omitted. The
   `backend/.env.example` is explicitly for local development; set
   `DEBUG=True` locally. For deployment, set `DEBUG=False`, `ALLOWED_HOSTS`
   to a comma-separated list of backend hostnames, and `CORS_ALLOWED_ORIGINS`
   to a comma-separated list of frontend origins.
   Use `backend/.env.example` as a reference and add any missing values to
   `backend/.env` without replacing your existing database settings.
   Gmail SMTP uses `smtp.gmail.com:587` with TLS. Set `EMAIL_HOST_USER` to the
   sending Gmail address and `EMAIL_HOST_PASSWORD` to a Google App Password
   (not the Gmail account password); Google requires 2-Step Verification to
   create an App Password. Set `DEFAULT_FROM_EMAIL` to that same Gmail address
   and `CONTACT_RECEIVER_EMAIL` to the inbox that should receive contact forms.
   Keep `backend/.env` private and never commit it. For deployment, set
   `FRONTEND_BASE_URL` to the public frontend origin so verification links open
   the deployed site.
   Production must use HTTPS. With TLS terminated directly by Django's web
   server, leave `TRUST_PROXY_SSL_HEADER=False`; behind a trusted TLS-terminating
   reverse proxy, set `TRUST_PROXY_SSL_HEADER=True` only if that proxy strips
   client-supplied `X-Forwarded-Proto` and writes its own. Set
   `SECURE_SSL_REDIRECT=True`, secure cookies, and HSTS only when HTTPS is
   correctly recognized end-to-end. Use `SECURE_HSTS_INCLUDE_SUBDOMAINS=True`
   only if every subdomain supports HTTPS; do not enable HSTS preload without
   confirming that requirement. `NUM_PROXIES` must equal the number of trusted
   proxies in front of the API, and the proxy must overwrite forwarded client-IP
   headers. DRF throttling uses Django's configured cache; the default local
   memory cache is per process and is not sufficient for reliable limits across
   multiple production workers. Configure a shared production cache backend
   before scaling the API horizontally.
2. From `backend`, activate the project's Python environment and run database
   migrations and the API:

   ```powershell
   .\venv\Scripts\Activate.ps1
   python manage.py migrate
   python manage.py seed_test_data
   python manage.py runserver
   ```

   The seed command is optional and repeatable: it only adds missing records
   and prints generated test-account credentials when it creates those accounts.
   To run the production WSGI server on Linux, install `backend/requirements.txt`,
   then from `backend` run migrations and collect static files before starting:

   ```sh
   python manage.py migrate
   python manage.py collectstatic --noinput
   gunicorn --bind 0.0.0.0:${PORT:-8000} --workers 3 settings.wsgi:application
   ```

   Gunicorn is intended for Linux deployments; use Django's `runserver` for
   local development on Windows.

3. From `frontend`, install the dependencies and start Vite:

   ```powershell
   npm install
   npm run dev
   ```

The frontend uses `http://127.0.0.1:8000/api` by default. To use another API
address, set `VITE_API_BASE_URL` to the API root URL (for example,
`http://localhost:8000/api`) before starting or building the frontend. The
backend must allow the frontend's origin in `CORS_ALLOWED_ORIGINS`.

## Connected flows

- Browse, filter, and paginate active rooms from `GET /api/rooms/`.
- Check room dates with `POST /api/rooms/{id}/check_availability/`.
- Register at `/api/auth/register/`; sign in at `/api/token/` with username or
  email and password. The first valid sign-in for a new account sends a
  six-digit code to that address. Verify it at `/api/auth/verify-email-code/`
  to receive JWT tokens and use protected features such as reservations.
  Codes expire after 10 minutes, are single-use, and have resend/attempt limits.
  Later sign-ins require the password only. Request another code at
  `/api/auth/resend-verification/`.
- Signed-in users can send contact messages to `CONTACT_RECEIVER_EMAIL` via
  `/api/contact/messages/`.
- Submit a reservation to `POST /api/reservations/` while signed in.
- View and cancel your bookings at `/reservations`; the page caches each
  signed-in user's reservation pages in browser local storage and refreshes
  them from the API.
- Subscribe from the footer using `POST /api/newsletter/`.

Room and reservation records are managed through the Django API; payment
processing is not part of the current booking flow.

## API security notes

- API schema and interactive documentation routes are exposed only when
  `DEBUG=True`; keep debug mode disabled in production.
- Login, token refresh/verification, registration, email verification, contact,
  and newsletter endpoints have request throttles. Account-based login limits
  use a one-way digest of the submitted identifier.
- Review creation is restricted to customer accounts with a completed
  reservation for that room.
- Audit events are emitted to the `api.audit` application logger. Send these
  logs to a protected, access-controlled logging destination in production;
  message bodies and credentials are intentionally excluded.
