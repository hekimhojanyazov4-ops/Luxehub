import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    ChevronRight,
    Compass,
    Maximize2,
    ShieldCheck,
    Sparkles,
    Users,
    Wifi,
    X,
} from "lucide-react";

import {
    checkRoomAvailability,
    createReservation,
    getRoom,
} from "../api/rooms";
import { BASE_URL } from "../api/client";
import fallbackImage from "../assets/hotel/5.jpg";
import "../css/RoomDetail.css";

const localToday = new Date();
localToday.setMinutes(localToday.getMinutes() - localToday.getTimezoneOffset());
const today = localToday.toISOString().slice(0, 10);

function getErrorMessage(error) {
    const data = error.response?.data;

    if (typeof data === "string") return data;
    if (data?.detail) return data.detail;

    if (data && typeof data === "object") {
        return Object.values(data)
            .flat()
            .map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
            .join(" ");
    }

    return error.message || "Something went wrong. Please try again.";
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
    const loading = roomRequest.id !== id || roomRequest.loading;
    const room = roomRequest.id === id ? roomRequest.room : null;
    const pageError = roomRequest.id === id ? roomRequest.error : "";
    const [selectedImage, setSelectedImage] = useState(0);
    const [imageFailed, setImageFailed] = useState(false);
    const [dates, setDates] = useState({
        check_in: searchParams.get("check_in") || "",
        check_out: searchParams.get("check_out") || "",
    });
    const [guests, setGuests] = useState(1);
    const [available, setAvailable] = useState(null);
    const [checking, setChecking] = useState(false);
    const [message, setMessage] = useState("");
    const [reservationSuccess, setReservationSuccess] = useState(false);

    useEffect(() => {
        let active = true;

        getRoom(id)
            .then((result) => {
                if (!active) return;
                setRoomRequest({ id, loading: false, room: result, error: "" });
                setGuests(1);
                setSelectedImage(0);
                setImageFailed(false);
                setDates({
                    check_in: searchParams.get("check_in") || "",
                    check_out: searchParams.get("check_out") || "",
                });
                setAvailable(null);
                setMessage("");
                setReservationSuccess(false);
            })
            .catch((error) => {
                if (active) {
                    setRoomRequest({
                        id,
                        loading: false,
                        room: null,
                        error: getErrorMessage(error),
                    });
                }
            });

        return () => {
            active = false;
        };
    }, [id, searchParams]);

    const images = useMemo(() => {
        const roomImages = room?.images?.map((item) => item.image).filter(Boolean) || [];
        return roomImages.length ? roomImages : [null];
    }, [room]);

    const displayImage = imageFailed
        ? fallbackImage
        : getImageUrl(images[selectedImage]);
    const discounted = room?.discount_price_per_night != null
        && Number(room.discount_price_per_night) < Number(room.price_per_night);
    const nightlyPrice = discounted
        ? room?.discount_price_per_night
        : room?.price_per_night;
    const nights = dates.check_in && dates.check_out
        ? Math.max(
              0,
              Math.round(
                  (new Date(`${dates.check_out}T00:00:00`) -
                      new Date(`${dates.check_in}T00:00:00`)) /
                      86400000,
              ),
          )
        : 0;

    const updateDate = (event) => {
        const { name, value } = event.target;
        setDates((current) => {
            const updated = { ...current, [name]: value };
            if (name === "check_in" && updated.check_out && updated.check_out <= value) {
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

        if (dates.check_in < today) {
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
            const result = await checkRoomAvailability(id, dates);
            setAvailable(Boolean(result.available));
            setMessage(
                result.available
                    ? "Your dates are available. Continue to reserve your stay."
                    : "This room is not available for your selected dates.",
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
                `/rooms/${id}?check_in=${dates.check_in}&check_out=${dates.check_out}`,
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
            setMessage("Your reservation request has been submitted successfully.");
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
                <div className="detail-state-icon"><X size={22} /></div>
                <span className="detail-eyebrow">ROOM UNAVAILABLE</span>
                <h1>We couldn't find this room.</h1>
                <p>{pageError || "This room may no longer be available."}</p>
                <Link className="detail-back-link" to="/rooms">
                    <ArrowLeft size={16} /> Back to rooms
                </Link>
            </main>
        );
    }

    return (
        <main className="room-detail-page">
            <div className="room-detail-shell">
                <nav className="detail-breadcrumb" aria-label="Breadcrumb">
                    <Link to="/">Home</Link>
                    <span>/</span>
                    <Link to="/rooms">Rooms &amp; Suites</Link>
                    <span>/</span>
                    <span>Room {room.number}</span>
                </nav>

                <header className="detail-heading">
                    <div>
                        <span className="detail-eyebrow">THE LUXEHUB COLLECTION</span>
                        <h1>{room.room_type} <em>Room</em></h1>
                        <p>Room {room.number} · Thoughtfully designed for a memorable stay</p>
                    </div>
                    {room.average_rating != null && (
                        <span className="detail-rating">
                            <Sparkles size={15} />
                            {Number(room.average_rating).toFixed(1)}
                            <small> guest rating</small>
                        </span>
                    )}
                </header>

                <section className="detail-layout">
                    <div className="detail-main-column">
                        <div className="detail-gallery">
                            <div className="detail-main-image">
                                <img
                                    src={displayImage}
                                    alt={`${room.room_type} room ${room.number}`}
                                    onError={() => setImageFailed(true)}
                                />
                                <span className="detail-image-label">
                                    <Compass size={14} /> ROOM {room.number}
                                </span>
                                {discounted && <span className="detail-offer">SPECIAL OFFER</span>}
                            </div>
                            {images.length > 1 && (
                                <div className="detail-thumbnails" aria-label="Room photos">
                                    {images.map((image, index) => (
                                        <button
                                            type="button"
                                            key={`${image}-${index}`}
                                            className={index === selectedImage ? "selected" : ""}
                                            onClick={() => {
                                                setSelectedImage(index);
                                                setImageFailed(false);
                                            }}
                                            aria-label={`Show room photo ${index + 1}`}
                                            aria-pressed={index === selectedImage}
                                        >
                                            <img src={getImageUrl(image)} alt="" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="detail-description">
                            <span className="detail-eyebrow">A PLACE TO UNWIND</span>
                            <h2>Comfort in every detail.</h2>
                            <p>{room.description || "Settle into a considered space with everything you need for a relaxing stay."}</p>
                        </div>

                        <div className="detail-amenities">
                            <span className="detail-eyebrow">ROOM HIGHLIGHTS</span>
                            <h2>Designed around your comfort</h2>
                            <div className="amenity-grid">
                                <div><Users /><span><strong>Up to {room.capacity}</strong> {room.capacity === 1 ? "guest" : "guests"}</span></div>
                                <div><Wifi /><span><strong>Complimentary</strong> high-speed Wi-Fi</span></div>
                                <div><Maximize2 /><span><strong>Thoughtful</strong> room layout</span></div>
                                <div><ShieldCheck /><span><strong>Flexible</strong> stay support</span></div>
                            </div>
                        </div>

                        <Link className="detail-back-link" to="/rooms">
                            <ArrowLeft size={15} /> Explore other rooms
                        </Link>
                    </div>

                    <aside className="detail-booking-card">
                        <span className="detail-eyebrow">YOUR PRIVATE RETREAT</span>
                        <div className="detail-price">
                            {discounted && <del>{formatPrice(room.price_per_night)}</del>}
                            <strong>{formatPrice(nightlyPrice)}</strong>
                            <span> / night</span>
                        </div>
                        {discounted && (
                            <p className="detail-discount-note">
                                <Check size={14} /> Special rate available
                            </p>
                        )}
                        <div className="booking-divider" />
                        <form onSubmit={checkAvailability}>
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
                            <label>
                                Guests
                                <select
                                    value={guests}
                                    onChange={(event) => {
                                        setGuests(Number(event.target.value));
                                        setAvailable(null);
                                        setMessage("");
                                    }}
                                >
                                    {Array.from({ length: room.capacity }, (_, index) => index + 1).map((count) => (
                                        <option key={count} value={count}>
                                            {count} {count === 1 ? "guest" : "guests"}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            {nights > 0 && (
                                <div className="detail-total">
                                    <span>{formatPrice(nightlyPrice)} × {nights} {nights === 1 ? "night" : "nights"}</span>
                                    <strong>{formatPrice(Number(nightlyPrice) * nights)}</strong>
                                </div>
                            )}

                            <button className="detail-check-button" type="submit" disabled={checking}>
                                {checking ? "Checking..." : "Check availability"}
                                <ArrowRight size={17} />
                            </button>
                        </form>

                        {message && (
                            <div
                                className={`detail-status ${reservationSuccess ? "success" : available === false ? "unavailable" : available ? "available" : ""}`}
                                role="status"
                            >
                                {reservationSuccess ? <CheckCircle2 size={17} /> : available ? <CheckCircle2 size={17} /> : null}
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
                                Reserve this room <ArrowRight size={17} />
                            </button>
                        )}

                        <p className="detail-booking-note">
                            <ShieldCheck size={15} />
                            You won’t be charged until your reservation is confirmed.
                        </p>
                        {reservationSuccess && (
                            <Link className="detail-reservations-link" to="/account">
                                Continue to your account <ChevronRight size={15} />
                            </Link>
                        )}
                    </aside>
                </section>
            </div>
        </main>
    );
}
