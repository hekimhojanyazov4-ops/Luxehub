import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CalendarDays, Users } from "lucide-react";

import { BASE_URL } from "../api/client";
import { getPublicData } from "../api/publicCache";
import fallbackImage from "../assets/hotel/5.jpg";
import "../css/FooterPages.css";

function usePublicCollection(path) {
    const [state, setState] = useState({
        items: [],
        loading: true,
        error: "",
    });

    useEffect(() => {
        let active = true;

        const load = async () => {
            try {
                let next = path;
                const items = [];

                while (next) {
                    const data = await getPublicData(next);
                    items.push(
                        ...(Array.isArray(data) ? data : data.results || []),
                    );
                    next = Array.isArray(data) ? null : data.next;
                }

                if (active) {
                    setState({ items, loading: false, error: "" });
                }
            } catch (error) {
                if (active) {
                    setState({
                        items: [],
                        loading: false,
                        error:
                            error.response?.data?.detail ||
                            error.message ||
                            "We could not load this information.",
                    });
                }
            }
        };

        load();
        return () => {
            active = false;
        };
    }, [path]);

    return state;
}

function getImageUrl(path) {
    if (!path) return fallbackImage;

    try {
        return new URL(path, `${BASE_URL.replace(/\/api\/?$/, "")}/`).href;
    } catch {
        return fallbackImage;
    }
}

function formatPrice(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function PageShell({ eyebrow, title, highlight, description, children }) {
    return (
        <main className="footer-info-page">
            <header className="footer-info-hero">
                <div className="footer-info-hero-inner">
                    <span className="footer-info-eyebrow">{eyebrow}</span>
                    <h1>
                        {title} <em>{highlight}</em>
                    </h1>
                    <p>{description}</p>
                </div>
            </header>
            <div className="footer-info-content">{children}</div>
        </main>
    );
}

function InfoPanel({ title, children }) {
    return (
        <section className="footer-info-panel">
            {title && <h2>{title}</h2>}
            {children}
        </section>
    );
}

function ActionLink({ to, children }) {
    return (
        <Link className="footer-info-button" to={to}>
            {children}
            <ArrowRight size={17} aria-hidden="true" />
        </Link>
    );
}

export function BookAStay() {
    const navigate = useNavigate();
    const [dates, setDates] = useState({ check_in: "", check_out: "" });
    const [guests, setGuests] = useState("2");
    const [error, setError] = useState("");

    const localDate = new Date();
    localDate.setMinutes(localDate.getMinutes() - localDate.getTimezoneOffset());
    const today = localDate.toISOString().slice(0, 10);

    const submit = (event) => {
        event.preventDefault();
        if (dates.check_in < today) {
            setError("Check-in cannot be in the past.");
            return;
        }
        if (dates.check_out <= dates.check_in) {
            setError("Check-out must be after check-in.");
            return;
        }

        const params = new URLSearchParams({
            ...dates,
            guests,
        });
        navigate(`/rooms?${params.toString()}`);
    };

    return (
        <PageShell
            eyebrow="YOUR NEXT STAY"
            title="Make room for"
            highlight="something special."
            description="Choose your dates and guest count to explore available LuxeHub rooms."
        >
            <div className="footer-info-grid">
                <InfoPanel title="Plan your stay">
                    <form className="footer-booking-form" onSubmit={submit}>
                        <label>
                            <span>
                                <CalendarDays size={16} aria-hidden="true" />
                                Check-in
                            </span>
                            <input
                                type="date"
                                min={today}
                                value={dates.check_in}
                                onChange={(event) =>
                                    setDates((current) => ({
                                        ...current,
                                        check_in: event.target.value,
                                    }))
                                }
                                required
                            />
                        </label>
                        <label>
                            <span>
                                <CalendarDays size={16} aria-hidden="true" />
                                Check-out
                            </span>
                            <input
                                type="date"
                                min={dates.check_in || today}
                                value={dates.check_out}
                                onChange={(event) =>
                                    setDates((current) => ({
                                        ...current,
                                        check_out: event.target.value,
                                    }))
                                }
                                required
                            />
                        </label>
                        <label>
                            <span>
                                <Users size={16} aria-hidden="true" />
                                Guests
                            </span>
                            <select
                                value={guests}
                                onChange={(event) => setGuests(event.target.value)}
                            >
                                {Array.from({ length: 10 }, (_, index) => index + 1).map(
                                    (count) => (
                                        <option key={count} value={count}>
                                            {count} {count === 1 ? "guest" : "guests"}
                                        </option>
                                    ),
                                )}
                            </select>
                        </label>
                        {error && (
                            <p className="footer-info-error" role="alert">
                                {error}
                            </p>
                        )}
                        <button className="footer-info-button" type="submit">
                            Search available rooms
                            <ArrowRight size={17} aria-hidden="true" />
                        </button>
                    </form>
                </InfoPanel>
                <InfoPanel title="How booking works">
                    <ol className="footer-info-steps">
                        <li>Choose dates and browse rooms that match your stay.</li>
                        <li>Check availability and submit your reservation request.</li>
                        <li>Sign in to review and manage your reservation.</li>
                    </ol>
                    <ActionLink to="/reservations">View my reservations</ActionLink>
                </InfoPanel>
            </div>
        </PageShell>
    );
}

export function Gallery() {
    const { items: rooms, loading, error } = usePublicCollection("/rooms/");
    const images = rooms.flatMap((room) =>
        (room.images || [])
            .filter((image) => image.image)
            .map((image, index) => ({
                id: image.id,
                roomId: room.id,
                roomNumber: room.number,
                roomType: room.room_type,
                src: getImageUrl(image.image),
                index,
            })),
    );

    return (
        <PageShell
            eyebrow="A CLOSER LOOK"
            title="Spaces made"
            highlight="to be remembered."
            description="Explore the room photography currently published in the LuxeHub collection."
        >
            {loading ? (
                <p className="footer-info-state" role="status">
                    Loading the gallery…
                </p>
            ) : error ? (
                <p className="footer-info-error" role="alert">
                    {error}
                </p>
            ) : images.length ? (
                <div className="footer-gallery-grid">
                    {images.map((image) => (
                        <Link
                            className="footer-gallery-card"
                            key={image.id}
                            to={`/rooms/${image.roomId}`}
                        >
                            <img
                                src={image.src}
                                alt={`${image.roomType.toLowerCase()} room ${image.roomNumber}, photo ${image.index + 1}`}
                                loading="lazy"
                            />
                            <span>
                                {image.roomType} · Room {image.roomNumber}
                            </span>
                        </Link>
                    ))}
                </div>
            ) : (
                <InfoPanel title="Our gallery is being prepared">
                    <p>
                        Room photos will appear here as they are added to the
                        collection. You can still browse the currently listed
                        rooms.
                    </p>
                    <ActionLink to="/rooms">Explore rooms</ActionLink>
                </InfoPanel>
            )}
        </PageShell>
    );
}

export function Offers() {
    const { items: rooms, loading, error } = usePublicCollection("/rooms/");
    const offers = rooms.filter(
        (room) =>
            room.discount_price_per_night != null &&
            Number(room.price_per_night) > 0 &&
            Number(room.discount_price_per_night) <
                Number(room.price_per_night),
    );

    return (
        <PageShell
            eyebrow="THOUGHTFUL EXTRAS"
            title="A little more"
            highlight="for your stay."
            description="Current room offers are shown from live LuxeHub pricing. Availability and final totals depend on your selected dates."
        >
            {loading ? (
                <p className="footer-info-state" role="status">
                    Checking current offers…
                </p>
            ) : error ? (
                <p className="footer-info-error" role="alert">
                    {error}
                </p>
            ) : offers.length ? (
                <div className="footer-offer-grid">
                    {offers.map((room) => {
                        const regular = Number(room.price_per_night);
                        const offer = Number(room.discount_price_per_night);
                        const percent = Math.round(((regular - offer) / regular) * 100);
                        return (
                            <article className="footer-offer-card" key={room.id}>
                                <Link
                                    className="footer-offer-image"
                                    to={`/rooms/${room.id}`}
                                >
                                    <img
                                        src={getImageUrl(room.images?.[0]?.image)}
                                        alt={`${room.room_type.toLowerCase()} room ${room.number}`}
                                        loading="lazy"
                                    />
                                    <span>{percent}% off per night</span>
                                </Link>
                                <div className="footer-offer-copy">
                                    <p className="footer-info-eyebrow">
                                        {room.room_type} · ROOM {room.number}
                                    </p>
                                    <h2>Make this your next escape.</h2>
                                    <p>
                                        <strong>{formatPrice(offer)}</strong>
                                        <del>{formatPrice(regular)}</del>
                                        <span> per night</span>
                                    </p>
                                    <ActionLink to={`/rooms/${room.id}`}>
                                        View this room
                                    </ActionLink>
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <InfoPanel title="No room offers are published right now">
                    <p>
                        Check the room list for current rates, or return later
                        to see newly added offers.
                    </p>
                    <ActionLink to="/rooms">Browse rooms</ActionLink>
                </InfoPanel>
            )}
        </PageShell>
    );
}

export function Reviews() {
    const { items: reviews, loading, error } = usePublicCollection("/reviews/");

    return (
        <PageShell
            eyebrow="GUEST EXPERIENCES"
            title="Stories from"
            highlight="the stay."
            description="Read the reviews guests have shared about their LuxeHub rooms."
        >
            {loading ? (
                <p className="footer-info-state" role="status">
                    Loading guest reviews…
                </p>
            ) : error ? (
                <p className="footer-info-error" role="alert">
                    {error}
                </p>
            ) : reviews.length ? (
                <div className="footer-review-grid">
                    {reviews.map((review) => {
                        const guest =
                            [review.user?.first_name, review.user?.last_name]
                                .filter(Boolean)
                                .join(" ") ||
                            review.user?.username ||
                            "LuxeHub guest";
                        const stars = Math.min(5, Math.max(0, Number(review.stars) || 0));
                        return (
                            <article className="footer-review-card" key={review.id}>
                                <p
                                    className="footer-review-stars"
                                    aria-label={`${stars} out of 5 stars`}
                                >
                                    {"★".repeat(stars)}
                                    <span>{"★".repeat(5 - stars)}</span>
                                </p>
                                <blockquote>{review.comment}</blockquote>
                                <p className="footer-review-guest">{guest}</p>
                                <time dateTime={review.created_at}>
                                    {new Date(review.created_at).toLocaleDateString()}
                                </time>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <InfoPanel title="Be the first to share a stay">
                    <p>
                        Guest reviews will appear here once they are published.
                        Browse the rooms and leave a review after your stay.
                    </p>
                    <ActionLink to="/rooms">Explore rooms</ActionLink>
                </InfoPanel>
            )}
        </PageShell>
    );
}

export function Careers() {
    return (
        <PageShell
            eyebrow="GROW WITH US"
            title="Bring care to"
            highlight="every stay."
            description="LuxeHub is built around thoughtful service, attention to detail, and welcoming guests from around the world."
        >
            <InfoPanel title="Careers at LuxeHub">
                <p>
                    There are no vacancies listed on this page at the moment.
                    If you are interested in hospitality opportunities, tell
                    us about your experience and the kind of role you are
                    looking for.
                </p>
                <ActionLink to="/contact">Contact our team</ActionLink>
            </InfoPanel>
        </PageShell>
    );
}

const FAQ_ITEMS = [
    {
        question: "How do I make a reservation?",
        answer: "Choose your dates from Book A Stay or open a room, check availability, then submit a reservation request while signed in. Your reservation appears in My Reservations.",
    },
    {
        question: "Why do I need to verify my email?",
        answer: "On the first sign-in to a new account, enter your email and password. A six-digit code is sent to that address. Enter the code to verify the mailbox and finish signing in. The code expires after 10 minutes.",
    },
    {
        question: "I did not receive my verification code. What should I do?",
        answer: "Check Spam and Promotions, confirm that you entered the correct email, and use Resend verification code. Email delivery depends on the mail service being available.",
    },
    {
        question: "Can I cancel a reservation?",
        answer: "Pending and confirmed reservations can be cancelled from My Reservations. A cancellation does not automatically process a payment refund; contact the team about payment questions.",
    },
    {
        question: "Are the prices per room or per guest?",
        answer: "The room list displays the current nightly rate for each room. Your reservation total is calculated from the room rate and the number of nights.",
    },
    {
        question: "How do I contact LuxeHub?",
        answer: "Use the Contact page to send a message to the LuxeHub support team.",
    },
];

export function FAQ() {
    return (
        <PageShell
            eyebrow="HERE TO HELP"
            title="Frequently"
            highlight="asked questions."
            description="Quick answers about browsing rooms, verifying an account, and managing a reservation."
        >
            <div className="footer-faq-list">
                {FAQ_ITEMS.map((item) => (
                    <details className="footer-faq-item" key={item.question}>
                        <summary>{item.question}</summary>
                        <p>{item.answer}</p>
                    </details>
                ))}
            </div>
            <div className="footer-info-cta">
                <p>Still need help?</p>
                <ActionLink to="/contact">Contact support</ActionLink>
            </div>
        </PageShell>
    );
}

function PolicySections({ sections }) {
    return (
        <div className="footer-policy-list">
            {sections.map((section) => (
                <InfoPanel title={section.title} key={section.title}>
                    {section.paragraphs?.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                    ))}
                    {section.items && (
                        <ul>
                            {section.items.map((item) => (
                                <li key={item}>{item}</li>
                            ))}
                        </ul>
                    )}
                </InfoPanel>
            ))}
        </div>
    );
}

export function Privacy() {
    return (
        <PageShell
            eyebrow="YOUR INFORMATION"
            title="Privacy"
            highlight="overview."
            description="This overview reflects the information the current LuxeHub application uses to provide its booking and account features."
        >
            <PolicySections
                sections={[
                    {
                        title: "Information used by the service",
                        paragraphs: [
                            "Account information includes your username, name, email address, and phone number. When you use the service, it also records reservation details, favourites, reviews, contact messages, and newsletter subscriptions.",
                        ],
                    },
                    {
                        title: "How information is used",
                        paragraphs: [
                            "The application uses account details to authenticate users, associate reservations and reviews with an account, respond to contact requests, and manage subscriptions. Staff accounts can manage records through the administration features.",
                        ],
                    },
                    {
                        title: "Browser storage",
                        paragraphs: [
                            "The frontend stores authentication tokens, theme preference, favourites, reservation-page data, and public room/review responses in browser local storage. Public responses are considered fresh for one minute. Sign out on shared devices and avoid sharing screenshots that show account details.",
                        ],
                    },
                    {
                        title: "Payments and retention",
                        paragraphs: [
                            "The current booking flow does not process card payments. The application can store payment records such as amount, method, status, and transaction reference. Contact the team to ask about account data or a deletion request.",
                        ],
                    },
                    {
                        title: "Questions",
                        paragraphs: [
                            "For privacy questions or requests, use the Contact page. The business owner should review this overview and add the operator's legal identity, retention periods, and applicable jurisdiction before public launch.",
                        ],
                    },
                ]}
            />
        </PageShell>
    );
}

export function Terms() {
    return (
        <PageShell
            eyebrow="USING LUXEHUB"
            title="Terms of"
            highlight="service."
            description="A plain-language summary of how the current booking application works."
        >
            <PolicySections
                sections={[
                    {
                        title: "Accounts",
                        paragraphs: [
                            "Provide accurate account and contact information, keep your sign-in details private, and use only accounts you are authorized to access. New accounts must verify their email before using protected booking features.",
                        ],
                    },
                    {
                        title: "Room information and reservations",
                        paragraphs: [
                            "Room details, rates, and availability are displayed from the information maintained by LuxeHub. A reservation request is subject to availability and its status in your account; submitting a request alone does not mean it has been confirmed.",
                        ],
                    },
                    {
                        title: "Acceptable use",
                        paragraphs: [
                            "Do not misuse the application, submit false information, attempt to access another user's account, or disrupt the booking service.",
                        ],
                    },
                    {
                        title: "Payments and policy review",
                        paragraphs: [
                            "The current application records payment information but does not implement a customer-facing card payment flow. The hotel operator should review and complete these terms, including governing law and service-specific conditions, before relying on them as a contract.",
                        ],
                    },
                ]}
            />
        </PageShell>
    );
}

export function Cancellation() {
    return (
        <PageShell
            eyebrow="MANAGE YOUR STAY"
            title="Cancellation"
            highlight="policy."
            description="How cancellation currently works in the LuxeHub booking application."
        >
            <PolicySections
                sections={[
                    {
                        title: "Cancel in your account",
                        paragraphs: [
                            "Sign in and open My Reservations. Pending and confirmed reservations can be cancelled there. Reservations already cancelled or completed cannot be cancelled again.",
                        ],
                    },
                    {
                        title: "Refunds",
                        paragraphs: [
                            "The cancellation action changes the reservation status; it does not automatically issue a refund. If a payment was recorded, contact the LuxeHub team to discuss it.",
                        ],
                    },
                    {
                        title: "Need help?",
                        paragraphs: [
                            "If you cannot access your account or need help with a reservation, contact support with the reservation details. Do not include your password or verification code in the message.",
                        ],
                    },
                ]}
            />
            <div className="footer-info-cta">
                <ActionLink to="/reservations">View my reservations</ActionLink>
                <ActionLink to="/contact">Contact support</ActionLink>
            </div>
        </PageShell>
    );
}
