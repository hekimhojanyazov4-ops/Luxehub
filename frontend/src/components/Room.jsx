
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

import {
    FiUsers,
    FiCalendar,
    FiArrowRight,
    FiChevronDown,
    FiCheckCircle,
    FiXCircle,
    FiStar,
    FiWifi,
    FiMaximize2,
    FiShield,
    FiHeart,
} from "react-icons/fi";

import { checkRoomAvailability, createReservation } from "../api/rooms";
import useFavorites from "../hooks/useFavorites";

import { BASE_URL } from "../api/client";
import fallbackImage from "../assets/hotel/5.jpg";
import "../css/Room.css";

const localToday = new Date();
localToday.setMinutes(localToday.getMinutes() - localToday.getTimezoneOffset());

const today = localToday.toISOString().slice(0, 10);

const easeOut = [0.22, 1, 0.36, 1];

function dayAfter(dateString) {
    if (!dateString) return today;

    const date = new Date(`${dateString}T00:00:00`);
    date.setDate(date.getDate() + 1);

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
    ].join("-");
}

function getErrorMessage(error) {
    const data = error.response?.data;

    if (typeof data === "string") return data;
    if (data?.detail) return data.detail;

    if (data && typeof data === "object") {
        return Object.values(data)
            .flat()
            .map((item) =>
                typeof item === "string" ? item : JSON.stringify(item),
            )
            .join(" ");
    }

    return error.message || "Something went wrong. Please try again.";
}

function getRoomImage(room) {
    const imagePath = room.images?.[0]?.image;

    if (!imagePath) return fallbackImage;

    try {
        return new URL(imagePath, `${BASE_URL.replace(/\/api\/?$/, "")}/`).href;
    } catch {
        return fallbackImage;
    }
}

/* =========================================
   ROOM CARD
========================================= */

export default function Room({
    room,
    checkIn = "",
    checkOut = "",
    initialGuests = 1,
}) {
    const navigate = useNavigate();
    const cardRef = useRef(null);
    const reduceMotion = useReducedMotion();

    const detailsUrl = `/rooms/${room.id}`;

    const [dates, setDates] = useState({
        check_in: checkIn,
        check_out: checkOut,
    });

    const [guests, setGuests] = useState(
        Math.min(Number(initialGuests) || 1, room.capacity),
    );

    const [image, setImage] = useState(() => getRoomImage(room));
    const [available, setAvailable] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [reservationSuccess, setReservationSuccess] = useState(false);
    const [favoriteError, setFavoriteError] = useState("");

    const { favorites, toggleFavorite } = useFavorites();

    const price = Number(room.discount_price_per_night || room.price_per_night);

    const hasDiscount =
        room.discount_price_per_night != null &&
        Number(room.discount_price_per_night) < Number(room.price_per_night);

    const isAuthenticated = Boolean(localStorage.getItem("access"));

    const isFavorite = favorites.some(
        (favorite) => String(favorite.id) === String(room.id),
    );

    /* =========================================
       RESET WHEN ROOM OR PROPS CHANGE
    ========================================= */

    useEffect(() => {
        setDates({
            check_in: checkIn,
            check_out: checkOut,
        });

        setGuests(Math.min(Number(initialGuests) || 1, room.capacity));

        setImage(getRoomImage(room));
        setAvailable(null);
        setMessage("");
        setReservationSuccess(false);
        setFavoriteError("");
    }, [checkIn, checkOut, initialGuests, room.id, room.capacity]);

    /* =========================================
       NAVIGATION
    ========================================= */

    const openDetails = () => {
        navigate(detailsUrl);
    };

    const handleCardClick = (event) => {
        // Buttons, links and booking controls keep their own actions.
        if (
            event.target.closest(
                "a, button, input, select, textarea, summary, form, label, details",
            )
        ) {
            return;
        }

        openDetails();
    };

    const handleCardKeyDown = (event) => {
        if (event.target !== cardRef.current) return;

        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openDetails();
        }
    };

    /* =========================================
       DATE HANDLING
    ========================================= */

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

    /* =========================================
       CHECK AVAILABILITY
    ========================================= */

    const checkAvailability = async (event) => {
        event.preventDefault();

        if (!dates.check_in || !dates.check_out) {
            setMessage("Please select both dates.");
            return;
        }

        if (dates.check_in < today) {
            setMessage("Check-in cannot be in the past.");
            return;
        }

        if (dates.check_out <= dates.check_in) {
            setMessage("Check-out must be after check-in.");
            return;
        }

        setLoading(true);
        setAvailable(null);
        setMessage("");
        setReservationSuccess(false);

        try {
            const result = await checkRoomAvailability(room.id, dates);

            setAvailable(Boolean(result.available));

            setMessage(
                result.available
                    ? "This room is available for your selected dates."
                    : "This room is not available for your selected dates.",
            );
        } catch (error) {
            setAvailable(null);
            setMessage(getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    };

    /* =========================================
       RESERVATION
    ========================================= */

    const reserveRoom = async () => {
        if (!isAuthenticated) {
            const next = encodeURIComponent(
                `${detailsUrl}?check_in=${dates.check_in}&check_out=${dates.check_out}`,
            );

            navigate(`/account?next=${next}`);
            return;
        }

        if (!available || loading) return;

        setLoading(true);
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
                "Your reservation request has been submitted successfully.",
            );
        } catch (error) {
            setMessage(getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    };

    /* =========================================
       FAVORITES
    ========================================= */

    const handleFavoriteToggle = () => {
        try {
            toggleFavorite(room);
            setFavoriteError("");
        } catch (error) {
            console.error("Unable to save room to favorites.", error);

            setFavoriteError("Unable to save this room. Please try again.");
        }
    };

    /* =========================================
       3D MOUSE EFFECT
    ========================================= */

    const handlePointerMove = (event) => {
        if (
            reduceMotion ||
            !cardRef.current ||
            window.matchMedia("(pointer: coarse)").matches
        ) {
            return;
        }

        const rect = cardRef.current.getBoundingClientRect();

        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;

        cardRef.current.style.setProperty("--rotate-x", `${(0.5 - y) * 3}deg`);

        cardRef.current.style.setProperty("--rotate-y", `${(x - 0.5) * 3}deg`);
    };

    const resetPointer = () => {
        if (!cardRef.current) return;

        cardRef.current.style.setProperty("--rotate-x", "0deg");
        cardRef.current.style.setProperty("--rotate-y", "0deg");
    };

    /* =========================================
       RENDER
    ========================================= */

    return (
        <motion.article
            ref={cardRef}
            className="room-card"
            onClick={handleCardClick}
            onKeyDown={handleCardKeyDown}
            onPointerMove={handlePointerMove}
            onPointerLeave={resetPointer}
            tabIndex={0}
            aria-label={`View details for ${room.room_type} room ${room.number}`}
            initial={reduceMotion ? false : { opacity: 0, y: 25 }}
            whileInView={{
                opacity: 1,
                y: 0,
            }}
            viewport={{
                once: true,
                amount: 0.12,
            }}
            whileHover={reduceMotion ? undefined : { y: -5 }}
            transition={{
                duration: 0.45,
                ease: easeOut,
            }}
            style={{
                "--rotate-x": "0deg",
                "--rotate-y": "0deg",
            }}
        >
            {/* IMAGE */}

            <div className="room-image-wrapper">
                <motion.img
                    className="room-image"
                    src={image}
                    alt={`${room.room_type} room ${room.number}`}
                    loading="lazy"
                    onError={() => {
                        if (image !== fallbackImage) {
                            setImage(fallbackImage);
                        }
                    }}
                    whileHover={reduceMotion ? undefined : { scale: 1.06 }}
                    transition={{
                        duration: 0.7,
                        ease: easeOut,
                    }}
                />

                <div className="room-image-overlay" />

                <div className="room-image-top">
                    <span className="room-type-badge">{room.room_type}</span>

                    {hasDiscount && (
                        <span className="room-discount-badge">
                            SPECIAL OFFER
                        </span>
                    )}

                    <button
                        type="button"
                        className={`room-favorite-button ${
                            isFavorite ? "is-favorite" : ""
                        }`}
                        onClick={handleFavoriteToggle}
                        aria-label={
                            isFavorite
                                ? "Remove from favorites"
                                : "Add to favorites"
                        }
                        aria-pressed={isFavorite}
                    >
                        <FiHeart />
                    </button>
                </div>

                {room.average_rating != null && (
                    <div className="room-image-rating">
                        <FiStar />
                        {Number(room.average_rating).toFixed(1)}
                    </div>
                )}

                <span className="room-image-number">ROOM {room.number}</span>

                <span className="room-image-view">
                    View details <FiArrowRight />
                </span>
            </div>

            {/* CONTENT */}

            <div className="room-card-content">
                {favoriteError && (
                    <p className="room-favorite-error" role="alert">
                        {favoriteError}
                    </p>
                )}

                <div className="room-card-heading">
                    <div>
                        <span className="room-card-category">
                            LUXEHUB COLLECTION
                        </span>

                        <h2>
                            <Link to={detailsUrl}>{room.room_type} Room</Link>
                        </h2>
                    </div>

                    <div className="room-price">
                        {hasDiscount && (
                            <del>
                                ${Number(room.price_per_night).toFixed(2)}
                            </del>
                        )}

                        <strong>${price.toFixed(2)}</strong>
                        <span>/ night</span>
                    </div>
                </div>

                <p className="room-description">
                    {room.description ||
                        "Enjoy an elegant accommodation experience with comfort and thoughtful details."}
                </p>

                <Link className="room-details-link" to={detailsUrl}>
                    Explore room details <FiArrowRight />
                </Link>

                {/* FEATURES */}

                <div className="room-features">
                    <span>
                        <FiUsers />
                        {room.capacity} Guests
                    </span>

                    <span>
                        <FiMaximize2 />
                        {room.area ? `${room.area} m²` : "Premium space"}
                    </span>

                    <span>
                        <FiWifi />
                        Free Wi-Fi
                    </span>
                </div>

                {/* BOOKING */}

                <details className="room-booking-disclosure">
                    <summary className="room-booking-title">
                        <FiCalendar />
                        <span>Check your dates</span>

                        <FiChevronDown className="room-booking-chevron" />
                    </summary>

                    <form
                        className="room-booking-form"
                        onSubmit={checkAvailability}
                    >
                        <div className="room-booking-fields">
                            <label>
                                Check in
                                <input
                                    type="date"
                                    name="check_in"
                                    value={dates.check_in}
                                    min={today}
                                    onChange={updateDate}
                                    required
                                />
                            </label>

                            <label>
                                Check out
                                <input
                                    type="date"
                                    name="check_out"
                                    value={dates.check_out}
                                    min={dayAfter(dates.check_in)}
                                    onChange={updateDate}
                                    required
                                />
                            </label>

                            <label className="room-guests-field">
                                Guests
                                <select
                                    value={guests}
                                    onChange={(event) => {
                                        setGuests(Number(event.target.value));

                                        setAvailable(null);
                                        setMessage("");
                                    }}
                                >
                                    {Array.from(
                                        {
                                            length: room.capacity,
                                        },
                                        (_, index) => index + 1,
                                    ).map((number) => (
                                        <option key={number} value={number}>
                                            {number}{" "}
                                            {number === 1 ? "Guest" : "Guests"}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>

                        <button
                            className="room-check-button"
                            type="submit"
                            disabled={loading || reservationSuccess}
                        >
                            {loading ? (
                                <>
                                    <span className="room-spinner" />
                                    Checking...
                                </>
                            ) : (
                                <>
                                    Check availability
                                    <FiArrowRight />
                                </>
                            )}
                        </button>
                    </form>
                </details>

                {/* STATUS */}

                {message && (
                    <div
                        className={`room-status ${
                            reservationSuccess
                                ? "success"
                                : available === false
                                  ? "unavailable"
                                  : available === true
                                    ? "available"
                                    : "neutral"
                        }`}
                        role="status"
                    >
                        {reservationSuccess || available === true ? (
                            <FiCheckCircle />
                        ) : available === false ? (
                            <FiXCircle />
                        ) : (
                            <FiShield />
                        )}

                        <span>{message}</span>
                    </div>
                )}

                {/* RESERVE */}

                {available && (
                    <button
                        type="button"
                        className="room-reserve-button"
                        onClick={reserveRoom}
                        disabled={loading}
                    >
                        Reserve this room
                        <FiArrowRight />
                    </button>
                )}

                {reservationSuccess && (
                    <Link to="/reservations" className="room-reservation-link">
                        View your reservations <FiArrowRight />
                    </Link>
                )}

                {!isAuthenticated && (
                    <p className="room-login-note">
                        <FiShield />
                        Sign in to complete your reservation.
                    </p>
                )}
            </div>
        </motion.article>
    );
}
