
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Compass,
    Maximize2,
    ShieldCheck,
    Sparkles,
    Users,
    Wifi,
    X,
    CalendarDays,
    Clock3,
    Eye,
    Heart,
    BedDouble,
    RefreshCw,
} from "lucide-react";

import {
    checkRoomAvailability,
    createReservation,
    getRoom,
} from "../api/rooms";

import { BASE_URL } from "../api/client";
import fallbackImage from "../assets/hotel/5.jpg";
import "../css/RoomDetail.css";

const RECENT_STORAGE_KEY = "luxehub_recently_viewed";
const MAX_RECENT_ROOMS = 6;

function getToday() {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
}

function getErrorMessage(error) {
    const data = error.response?.data;

    if (typeof data === "string") return data;
    if (data?.detail) return data.detail;

    if (data && typeof data === "object") {
        return Object.values(data)
            .flat()
            .map((item) =>
                typeof item === "string" ? item : JSON.stringify(item)
            )
            .join(" ");
    }

    return error.message || "Something went wrong. Please try again.";
}

function getImageUrl(path) {
    if (!path) return fallbackImage;

    try {
        if (/^https?:\/\//i.test(path)) return path;

        const base = BASE_URL.replace(/\/api\/?$/, "").replace(/\/$/, "");
        return new URL(path, `${base}/`).href;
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

function dayAfter(dateString) {
    if (!dateString) return getToday();

    const date = new Date(`${dateString}T00:00:00`);
    date.setDate(date.getDate() + 1);

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
    ].join("-");
}

function getRoomImages(room) {
    const images = room?.images
        ?.map((item) => item.image)
        .filter(Boolean);

    return images?.length ? images : [null];
}

function getRoomPrice(room) {
    const original = Number(room?.price_per_night) || 0;
    const discounted = Number(room?.discount_price_per_night);

    return room?.discount_price_per_night != null &&
        discounted > 0 &&
        discounted < original
        ? discounted
        : original;
}

function getRecentRooms() {
    try {
        const stored = localStorage.getItem(RECENT_STORAGE_KEY);
        const parsed = stored ? JSON.parse(stored) : [];

        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveRecentlyViewed(room) {
    if (!room?.id) return [];

    const previous = getRecentRooms();

    const current = {
        id: room.id,
        number: room.number,
        room_type: room.room_type,
        capacity: room.capacity,
        price_per_night: room.price_per_night,
        discount_price_per_night: room.discount_price_per_night,
        images: getRoomImages(room),
        viewed_at: Date.now(),
    };

    const updated = [
        current,
        ...previous.filter(
            (item) => String(item.id) !== String(room.id)
        ),
    ].slice(0, MAX_RECENT_ROOMS);

    try {
        localStorage.setItem(
            RECENT_STORAGE_KEY,
            JSON.stringify(updated)
        );
    } catch {
        // Storage may be unavailable.
    }

    return updated;
}

function RoomCard({ room, label }) {
    const image = getRoomImages(room)[0];
    const price = getRoomPrice(room);

    return (
        <article className="detail-room-card">
            <Link
                to={`/rooms/${room.id}`}
                className="detail-room-card-image"
                aria-label={`View ${room.room_type} room ${room.number}`}
            >
                <img
                    src={getImageUrl(image)}
                    alt={`${room.room_type} room`}
                    loading="lazy"
                    onError={(event) => {
                        event.currentTarget.src = fallbackImage;
                    }}
                />

                {label && (
                    <span className="detail-room-card-label">
                        {label}
                    </span>
                )}

                <span className="detail-room-card-arrow">
                    <ArrowUpRightIcon />
                </span>
            </Link>

            <div className="detail-room-card-content">
                <span className="detail-room-card-type">
                    {room.room_type || "Guest Room"}
                </span>

                <Link
                    to={`/rooms/${room.id}`}
                    className="detail-room-card-title"
                >
                    Room {room.number}
                </Link>

                <div className="detail-room-card-meta">
                    <span>
                        <Users size={14} />
                        {room.capacity || 1} guests
                    </span>

                    {room.average_rating != null && (
                        <span>
                            <Sparkles size={13} />
                            {Number(room.average_rating).toFixed(1)}
                        </span>
                    )}
                </div>

                <div className="detail-room-card-bottom">
                    <div>
                        <strong>{formatPrice(price)}</strong>
                        <small> / night</small>
                    </div>

                    <Link
                        to={`/rooms/${room.id}`}
                        className="detail-room-card-link"
                        aria-label={`View room ${room.number}`}
                    >
                        <ArrowRight size={17} />
                    </Link>
                </div>
            </div>
        </article>
    );
}

function ArrowUpRightIcon() {
    return <ArrowRight size={17} />;
}

export default function RoomDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [roomRequest, setRoomRequest] = useState({
        id: null,
        loading: true,
        room: null,
        error: "",
    });

    const [relatedRooms, setRelatedRooms] = useState([]);
    const [recentRooms, setRecentRooms] = useState([]);

    const [selectedImage, setSelectedImage] = useState(0);
    const [imageFailed, setImageFailed] = useState(false);
    const [isImagePaused, setIsImagePaused] = useState(false);

    const [dates, setDates] = useState({
        check_in: searchParams.get("check_in") || "",
        check_out: searchParams.get("check_out") || "",
    });

    const [guests, setGuests] = useState(1);
    const [available, setAvailable] = useState(null);
    const [checking, setChecking] = useState(false);
    const [message, setMessage] = useState("");
    const [reservationSuccess, setReservationSuccess] = useState(false);

    const loading =
        roomRequest.id !== id || roomRequest.loading;

    const room = roomRequest.id === id
        ? roomRequest.room
        : null;

    const pageError = roomRequest.id === id
        ? roomRequest.error
        : "";

    const images = useMemo(
        () => getRoomImages(room),
        [room]
    );

    const discounted = room?.discount_price_per_night != null &&
        Number(room.discount_price_per_night) > 0 &&
        Number(room.discount_price_per_night) <
            Number(room.price_per_night);

    const nightlyPrice = room ? getRoomPrice(room) : 0;

    const nights = useMemo(() => {
        if (!dates.check_in || !dates.check_out) return 0;

        const start = new Date(`${dates.check_in}T00:00:00`);
        const end = new Date(`${dates.check_out}T00:00:00`);

        const difference = end - start;

        return difference > 0
            ? Math.round(difference / 86400000)
            : 0;
    }, [dates]);

    const displayImage = imageFailed
        ? fallbackImage
        : getImageUrl(images[selectedImage]);

    // Load room details.
    useEffect(() => {
        let active = true;

        setRoomRequest({
            id,
            loading: true,
            room: null,
            error: "",
        });

        getRoom(id)
            .then((result) => {
                if (!active) return;

                setRoomRequest({
                    id,
                    loading: false,
                    room: result,
                    error: "",
                });

                setGuests(1);
                setSelectedImage(0);
                setImageFailed(false);
                setIsImagePaused(false);

                setDates({
                    check_in: searchParams.get("check_in") || "",
                    check_out: searchParams.get("check_out") || "",
                });

                setAvailable(null);
                setMessage("");
                setReservationSuccess(false);
            })
            .catch((error) => {
                if (!active) return;

                setRoomRequest({
                    id,
                    loading: false,
                    room: null,
                    error: getErrorMessage(error),
                });
            });

        return () => {
            active = false;
        };
    }, [id, searchParams]);

    // Recently viewed rooms.
    useEffect(() => {
        if (!room || String(room.id) !== String(id)) return;

        setRecentRooms(saveRecentlyViewed(room));
    }, [room, id]);

    // Fetch related rooms from the public rooms endpoint.
    useEffect(() => {
        let active = true;

        async function loadRelatedRooms() {
            try {
                const response = await fetch(
                    `${BASE_URL.replace(/\/$/, "")}/rooms/`
                );

                if (!response.ok) {
                    throw new Error("Unable to load related rooms.");
                }

                const data = await response.json();

                const rooms = Array.isArray(data)
                    ? data
                    : data.results || [];

                if (!active) return;

                const candidates = rooms.filter(
                    (item) =>
                        String(item.id) !== String(id) &&
                        item.is_available !== false
                );

                const currentRoom = roomRequest.id === id
                    ? roomRequest.room
                    : null;

                if (!currentRoom) {
                    setRelatedRooms(candidates.slice(0, 4));
                    return;
                }

                const sorted = [...candidates].sort((a, b) => {
                    const score = (item) => {
                        let value = 0;

                        if (
                            item.room_type === currentRoom.room_type
                        ) value += 5;

                        if (
                            Number(item.capacity) ===
                            Number(currentRoom.capacity)
                        ) value += 3;

                        const priceDifference = Math.abs(
                            getRoomPrice(item) -
                            getRoomPrice(currentRoom)
                        );

                        value += Math.max(
                            0,
                            2 - priceDifference / 100
                        );

                        return value;
                    };

                    return score(b) - score(a);
                });

                setRelatedRooms(sorted.slice(0, 4));
            } catch {
                if (active) setRelatedRooms([]);
            }
        }

        loadRelatedRooms();

        return () => {
            active = false;
        };
    }, [id, roomRequest.id, roomRequest.room]);

    // Automatic image carousel: every 3 seconds.
    useEffect(() => {
        if (
            images.length <= 1 ||
            isImagePaused ||
            loading
        ) return undefined;

        const interval = window.setInterval(() => {
            setSelectedImage((current) => {
                return (current + 1) % images.length;
            });

            setImageFailed(false);
        }, 3000);

        return () => window.clearInterval(interval);
    }, [images, isImagePaused, loading]);

    const changeImage = useCallback((index) => {
        setSelectedImage(
            (index + images.length) % images.length
        );
        setImageFailed(false);
    }, [images.length]);

    const updateDate = (event) => {
        const { name, value } = event.target;

        setDates((current) => {
            const updated = {
                ...current,
                [name]: value,
            };

            if (
                name === "check_in" &&
                updated.check_out &&
                updated.check_out <= value
            ) {
                updated.check_out = "";
            }

            return updated;
        });

        setAvailable(null);
        setMessage("");
        setReservationSuccess(false);
    };

    const checkAvailability = async (event) => {
        event.preventDefault();

        if (dates.check_in < getToday()) {
            setMessage("Check-in cannot be in the past.");
            return;
        }

        if (dates.check_out <= dates.check_in) {
            setMessage("Check-out must be after check-in.");
            return;
        }

        setChecking(true);
        setAvailable(null);
        setMessage("");
        setReservationSuccess(false);

        try {
            const result = await checkRoomAvailability(id, {
                ...dates,
                guests_count: guests,
            });

            setAvailable(Boolean(result.available));

            setMessage(
                result.available
                    ? "Your selected dates are available. You can now reserve your stay."
                    : "This room is not available for your selected dates."
            );
        } catch (error) {
            setMessage(getErrorMessage(error));
        } finally {
            setChecking(false);
        }
    };

    const reserveRoom = async () => {
        if (!localStorage.getItem("access")) {
            const next = encodeURIComponent(
                `/rooms/${id}?check_in=${dates.check_in}&check_out=${dates.check_out}`
            );

            navigate(`/account?next=${next}`);
            return;
        }

        if (!available || checking || !room) return;

        setChecking(true);
        setMessage("");

        try {
            await createReservation({
                room: room.id,
                ...dates,
                guests_count: Number(guests),
            });

            setReservationSuccess(true);
            setAvailable(false);

            setMessage(
                "Your reservation request has been submitted successfully."
            );
        } catch (error) {
            setMessage(getErrorMessage(error));
        } finally {
            setChecking(false);
        }
    };

    if (loading) {
        return (
            <main className="room-detail-state" aria-live="polite">
                <span className="detail-loader" />
                <p>Preparing your stay...</p>
            </main>
        );
    }

    if (pageError || !room) {
        return (
            <main className="room-detail-state">
                <div className="detail-state-icon">
                    <X size={22} />
                </div>

                <span className="detail-eyebrow">
                    ROOM UNAVAILABLE
                </span>

                <h1>We couldn't find this room.</h1>

                <p>
                    {pageError ||
                        "This room may no longer be available."}
                </p>

                <Link className="detail-back-link" to="/rooms">
                    <ArrowLeft size={16} />
                    Back to rooms
                </Link>
            </main>
        );
    }

    const visibleRecentRooms = recentRooms.filter(
        (item) => String(item.id) !== String(room.id)
    );

    return (
        <main className="room-detail-page">
            <div className="room-detail-shell">

                {/* Breadcrumb */}
                <nav
                    className="detail-breadcrumb"
                    aria-label="Breadcrumb"
                >
                    <Link to="/">Home</Link>
                    <span>/</span>
                    <Link to="/rooms">Rooms &amp; Suites</Link>
                    <span>/</span>
                    <span>Room {room.number}</span>
                </nav>

                {/* Heading */}
                <header className="detail-heading">
                    <div>
                        <span className="detail-eyebrow">
                            THE LUXEHUB COLLECTION
                        </span>

                        <h1>
                            {room.room_type} <em>Room</em>
                        </h1>

                        <p>
                            Room {room.number}
                            <span> · </span>
                            Thoughtfully designed for a memorable stay
                        </p>
                    </div>

                    {room.average_rating != null && (
                        <span className="detail-rating">
                            <Sparkles size={15} />
                            {Number(room.average_rating).toFixed(1)}
                            <small>guest rating</small>
                        </span>
                    )}
                </header>

                <section className="detail-layout">

                    {/* Main column */}
                    <div className="detail-main-column">

                        {/* Gallery */}
                        <div
                            className="detail-gallery"
                            onMouseEnter={() => setIsImagePaused(true)}
                            onMouseLeave={() => setIsImagePaused(false)}
                            onFocus={() => setIsImagePaused(true)}
                            onBlur={(event) => {
                                if (
                                    !event.currentTarget.contains(
                                        event.relatedTarget
                                    )
                                ) {
                                    setIsImagePaused(false);
                                }
                            }}
                        >
                            <div className="detail-main-image">
                                <img
                                    key={displayImage}
                                    src={displayImage}
                                    alt={`${room.room_type} room ${room.number}`}
                                    onError={() => setImageFailed(true)}
                                />

                                <div className="detail-image-overlay" />

                                <span className="detail-image-label">
                                    <Compass size={14} />
                                    ROOM {room.number}
                                </span>

                                {discounted && (
                                    <span className="detail-offer">
                                        SPECIAL OFFER
                                    </span>
                                )}

                                {images.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            className="detail-gallery-arrow detail-gallery-prev"
                                            onClick={() =>
                                                changeImage(selectedImage - 1)
                                            }
                                            aria-label="Previous image"
                                        >
                                            <ChevronLeft size={22} />
                                        </button>

                                        <button
                                            type="button"
                                            className="detail-gallery-arrow detail-gallery-next"
                                            onClick={() =>
                                                changeImage(selectedImage + 1)
                                            }
                                            aria-label="Next image"
                                        >
                                            <ChevronRight size={22} />
                                        </button>

                                        <span className="detail-image-counter">
                                            {String(selectedImage + 1).padStart(2, "0")}
                                            <span>/</span>
                                            {String(images.length).padStart(2, "0")}
                                        </span>

                                        <div className="detail-autoplay-progress">
                                            <span
                                                key={`${selectedImage}-${isImagePaused}`}
                                                className={
                                                    isImagePaused
                                                        ? "paused"
                                                        : ""
                                                }
                                            />
                                        </div>
                                    </>
                                )}
                            </div>

                            {images.length > 1 && (
                                <div className="detail-thumbnails">
                                    {images.map((image, index) => (
                                        <button
                                            type="button"
                                            key={`${image}-${index}`}
                                            className={
                                                index === selectedImage
                                                    ? "selected"
                                                    : ""
                                            }
                                            onClick={() =>
                                                changeImage(index)
                                            }
                                            aria-label={`Show room photo ${index + 1}`}
                                            aria-pressed={
                                                index === selectedImage
                                            }
                                        >
                                            <img
                                                src={getImageUrl(image)}
                                                alt=""
                                                loading="lazy"
                                                onError={(event) => {
                                                    event.currentTarget.src =
                                                        fallbackImage;
                                                }}
                                            />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Description */}
                        <section className="detail-description">
                            <span className="detail-eyebrow">
                                A PLACE TO UNWIND
                            </span>

                            <h2>
                                Comfort in every detail.
                            </h2>

                            <p>
                                {room.description ||
                                    "Settle into a considered space with everything you need for a relaxing stay."}
                            </p>
                        </section>

                        {/* Amenities */}
                        <section className="detail-amenities">
                            <span className="detail-eyebrow">
                                ROOM HIGHLIGHTS
                            </span>

                            <h2>
                                Designed around your comfort
                            </h2>

                            <div className="amenity-grid">
                                <div>
                                    <Users />
                                    <span>
                                        <strong>
                                            Up to {room.capacity}
                                        </strong>
                                        {room.capacity === 1
                                            ? "guest"
                                            : "guests"}
                                    </span>
                                </div>

                                <div>
                                    <Wifi />
                                    <span>
                                        <strong>Complimentary</strong>
                                        High-speed Wi-Fi
                                    </span>
                                </div>

                                <div>
                                    <Maximize2 />
                                    <span>
                                        <strong>Thoughtful</strong>
                                        Room layout
                                    </span>
                                </div>

                                <div>
                                    <ShieldCheck />
                                    <span>
                                        <strong>Flexible</strong>
                                        Stay support
                                    </span>
                                </div>

                                <div>
                                    <BedDouble />
                                    <span>
                                        <strong>Comfortable</strong>
                                        Sleeping experience
                                    </span>
                                </div>

                                <div>
                                    <Sparkles />
                                    <span>
                                        <strong>Premium</strong>
                                        Hotel experience
                                    </span>
                                </div>
                            </div>
                        </section>

                        <Link
                            className="detail-back-link"
                            to="/rooms"
                        >
                            <ArrowLeft size={15} />
                            Explore other rooms
                        </Link>
                    </div>

                    {/* Booking */}
                    <aside className="detail-booking-card">
                        <div className="booking-card-top">
                            <span className="detail-eyebrow">
                                YOUR PRIVATE RETREAT
                            </span>

                            <span className="booking-secure-label">
                                <ShieldCheck size={14} />
                                SECURE BOOKING
                            </span>
                        </div>

                        <div className="detail-price">
                            {discounted && (
                                <del>
                                    {formatPrice(room.price_per_night)}
                                </del>
                            )}

                            <strong>
                                {formatPrice(nightlyPrice)}
                            </strong>

                            <span>/ night</span>
                        </div>

                        {discounted && (
                            <p className="detail-discount-note">
                                <Check size={14} />
                                Special rate available
                            </p>
                        )}

                        <div className="booking-divider" />

                        <form onSubmit={checkAvailability}>
                            <label>
                                <span>
                                    <CalendarDays size={14} />
                                    Check in
                                </span>

                                <input
                                    type="date"
                                    name="check_in"
                                    value={dates.check_in}
                                    min={getToday()}
                                    onChange={updateDate}
                                    required
                                />
                            </label>

                            <label>
                                <span>
                                    <CalendarDays size={14} />
                                    Check out
                                </span>

                                <input
                                    type="date"
                                    name="check_out"
                                    value={dates.check_out}
                                    min={dayAfter(dates.check_in)}
                                    onChange={updateDate}
                                    required
                                />
                            </label>

                            <label>
                                <span>
                                    <Users size={14} />
                                    Guests
                                </span>

                                <select
                                    value={guests}
                                    onChange={(event) => {
                                        setGuests(Number(event.target.value));
                                        setAvailable(null);
                                        setMessage("");
                                        setReservationSuccess(false);
                                    }}
                                >
                                    {Array.from(
                                        {
                                            length: Number(room.capacity) || 1,
                                        },
                                        (_, index) => index + 1
                                    ).map((count) => (
                                        <option
                                            key={count}
                                            value={count}
                                        >
                                            {count}{" "}
                                            {count === 1
                                                ? "guest"
                                                : "guests"}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            {nights > 0 && (
                                <div className="detail-total">
                                    <span>
                                        {formatPrice(nightlyPrice)} × {nights}{" "}
                                        {nights === 1 ? "night" : "nights"}
                                    </span>

                                    <strong>
                                        {formatPrice(
                                            nightlyPrice * nights
                                        )}
                                    </strong>
                                </div>
                            )}

                            <button
                                className="detail-check-button"
                                type="submit"
                                disabled={checking}
                            >
                                {checking
                                    ? "Checking availability..."
                                    : "Check availability"}

                                {checking ? (
                                    <RefreshCw size={17} />
                                ) : (
                                    <ArrowRight size={17} />
                                )}
                            </button>
                        </form>

                        {message && (
                            <div
                                className={`detail-status ${
                                    reservationSuccess
                                        ? "success"
                                        : available === false
                                            ? "unavailable"
                                            : available
                                                ? "available"
                                                : ""
                                }`}
                                role="status"
                                aria-live="polite"
                            >
                                {available || reservationSuccess ? (
                                    <CheckCircle2 size={17} />
                                ) : null}

                                <span>{message}</span>
                            </div>
                        )}

                        {available && (
                            <button
                                className="detail-reserve-button"
                                type="button"
                                onClick={reserveRoom}
                                disabled={checking}
                            >
                                Reserve this room
                                <ArrowRight size={17} />
                            </button>
                        )}

                        <p className="detail-booking-note">
                            <ShieldCheck size={15} />
                            You won't be charged until your reservation is confirmed.
                        </p>

                        {reservationSuccess && (
                            <Link
                                className="detail-reservations-link"
                                to="/account"
                            >
                                Continue to your account
                                <ChevronRight size={15} />
                            </Link>
                        )}
                    </aside>
                </section>

                {/* Related rooms */}
                {relatedRooms.length > 0 && (
                    <section className="detail-recommendations">
                        <div className="detail-section-heading">
                            <div>
                                <span className="detail-eyebrow">
                                    DISCOVER MORE
                                </span>

                                <h2>
                                    You may also <em>like</em>
                                </h2>

                                <p>
                                    Explore other thoughtfully selected
                                    rooms from our collection.
                                </p>
                            </div>

                            <Link
                                to="/rooms"
                                className="detail-view-all"
                            >
                                View all rooms
                                <ArrowRight size={16} />
                            </Link>
                        </div>

                        <div className="detail-room-grid">
                            {relatedRooms.map((item) => (
                                <RoomCard
                                    key={item.id}
                                    room={item}
                                    label="RECOMMENDED"
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* Recently viewed */}
                {visibleRecentRooms.length > 0 && (
                    <section className="detail-recommendations detail-recent-section">
                        <div className="detail-section-heading">
                            <div>
                                <span className="detail-eyebrow">
                                    YOUR DISCOVERY JOURNEY
                                </span>

                                <h2>
                                    Recently <em>viewed</em>
                                </h2>

                                <p>
                                    Pick up where you left off.
                                </p>
                            </div>

                            <span className="detail-recent-count">
                                <Eye size={15} />
                                {visibleRecentRooms.length} rooms
                            </span>
                        </div>

                        <div className="detail-room-grid">
                            {visibleRecentRooms.slice(0, 4).map((item) => (
                                <RoomCard
                                    key={item.id}
                                    room={item}
                                    label="RECENTLY VIEWED"
                                />
                            ))}
                        </div>
                    </section>
                )}

                {/* Footer navigation */}
                <div className="detail-bottom-navigation">
                    <Link to="/rooms">
                        <ArrowLeft size={16} />
                        Back to the collection
                    </Link>

                    <span>
                        <Clock3 size={14} />
                        Your next memorable stay starts here.
                    </span>
                </div>
            </div>
        </main>
    );
}
