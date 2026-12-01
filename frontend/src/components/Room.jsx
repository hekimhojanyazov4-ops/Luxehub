import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { checkRoomAvailability, createReservation } from "../api/rooms";
import { BASE_URL } from "../api/client";
import fallbackImage from "../assets/hotel/5.jpg";
import "../css/Room.css";

const localToday = new Date();
localToday.setMinutes(localToday.getMinutes() - localToday.getTimezoneOffset());
const today = localToday.toISOString().slice(0, 10);

function dayAfter(dateString) {
    if (!dateString) return today;
    const date = new Date(`${dateString}T00:00:00`);
    date.setDate(date.getDate() + 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getErrorMessage(error) {
    const data = error.response?.data;
    if (typeof data === "string") return data;
    if (data?.detail) return data.detail;
    if (data && typeof data === "object") {
        return Object.values(data).flat().join(" ");
    }
    return error.message || "Something went wrong. Please try again.";
}

export default function Room({ room, checkIn = "", checkOut = "" }) {
    const navigate = useNavigate();
    const [dates, setDates] = useState({ check_in: checkIn, check_out: checkOut });
    const [guests, setGuests] = useState(1);
    const [available, setAvailable] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");

    const imagePath = room.images?.[0]?.image;
    const imageUrl = imagePath
        ? new URL(imagePath, `${BASE_URL.replace(/\/api\/?$/, "")}/`).href
        : fallbackImage;
    const price = room.discount_price_per_night || room.price_per_night;

    const updateDate = (event) => {
        const { name, value } = event.target;
        setDates((current) => {
            const updated = { ...current, [name]: value };
            if (name === "check_in" && updated.check_out <= updated.check_in) {
                updated.check_out = "";
            }
            return updated;
        });
        setAvailable(false);
        setMessage("");
    };

    const checkAvailability = async (event) => {
        event.preventDefault();
        if (dates.check_out <= dates.check_in) {
            setMessage("Check-out must be after check-in.");
            setAvailable(false);
            return;
        }
        setLoading(true);
        setMessage("");
        try {
            const result = await checkRoomAvailability(room.id, dates);
            setAvailable(result.available);
            setMessage(result.available ? "This room is available for your dates." : "This room is not available for those dates.");
        } catch (error) {
            setMessage(getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    };

    const reserveRoom = async () => {
        if (!localStorage.getItem("access")) {
            navigate("/account?next=/rooms");
            return;
        }

        setLoading(true);
        setMessage("");
        try {
            await createReservation({
                room: room.id,
                ...dates,
                guests_count: Number(guests),
            });
            setMessage("Reservation request submitted. You can review its status with the hotel.");
            setAvailable(false);
        } catch (error) {
            setMessage(getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    };

    return (
        <article className="room-card">
            <img
                className="room-image"
                src={imageUrl}
                alt={`${room.room_type} room ${room.number}`}
                onError={(event) => {
                    event.currentTarget.src = fallbackImage;
                }}
            />
            <div className="room-card-content">
                <div className="room-card-heading">
                    <div>
                        <p className="room-eyebrow">{room.room_type}</p>
                        <h2>Room {room.number}</h2>
                    </div>
                    {room.average_rating != null && (
                        <span className="room-rating" aria-label={`Rated ${room.average_rating} out of 5`}>
                            ★ {room.average_rating}
                        </span>
                    )}
                </div>
                <p className="room-description">{room.description}</p>
                <p className="room-capacity">Up to {room.capacity} guests</p>
                <p className="room-price">
                    {room.discount_price_per_night && (
                        <s>${room.price_per_night}</s>
                    )}
                    <strong>${price}</strong> <span>per night</span>
                </p>

                <form className="room-booking-form" onSubmit={checkAvailability}>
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
                            onChange={(event) => setGuests(event.target.value)}
                        >
                            {Array.from({ length: room.capacity }, (_, index) => index + 1).map((count) => (
                                <option key={count} value={count}>{count}</option>
                            ))}
                        </select>
                    </label>
                    <button className="room-action" type="submit" disabled={loading}>
                        {loading ? "Please wait..." : "Check availability"}
                    </button>
                </form>

                {message && <p className="room-message" role="status">{message}</p>}
                {available && (
                    <button className="room-action room-reserve-action" type="button" onClick={reserveRoom} disabled={loading}>
                        Reserve this room
                    </button>
                )}
                {!localStorage.getItem("access") && (
                    <p className="room-login-note">
                        A reservation requires an account. <Link to="/account">Sign in or create one</Link>.
                    </p>
                )}
            </div>
        </article>
    );
}
