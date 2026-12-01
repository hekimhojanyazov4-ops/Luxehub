import { useState } from "react";
import { FiCalendar, FiUsers, FiArrowRight } from "react-icons/fi";
import heroBg from "../assets/hotel/heroBg.jpg";
import '../css/Home.css'
import { Link, useNavigate } from 'react-router-dom'

const today = new Date();
today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
const minimumDate = today.toISOString().slice(0, 10);

function getNextDate(dateString) {
    if (!dateString) return minimumDate;
    const date = new Date(`${dateString}T00:00:00`);
    date.setDate(date.getDate() + 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const Home = () => {
    const navigate = useNavigate();
    const [guests, setGuests] = useState(1);
    const [checkIn, setCheckIn] = useState("");
    const [checkOut, setCheckOut] = useState("");
    const [error, setError] = useState("");

    const searchRooms = (event) => {
        event.preventDefault();
        if (checkOut <= checkIn) {
            setError("Check-out must be after check-in.");
            return;
        }
        setError("");
        const params = new URLSearchParams({
            guests: String(guests),
            check_in: checkIn,
            check_out: checkOut,
        });
        navigate(`/rooms?${params.toString()}`);
    };

    return (
        <div className="wrapper">
            <div className="home" style={{ backgroundImage: `url(${heroBg})` }}>
                <div className="left-section">
                    <h1 className="hero-title">Enjoy A Luxuary Experience</h1>
                    <p className="hero-desc">
                       Where Timeless Elegance Meets Unrivaled Comfort.Subheadline: Step into a sanctuary of refined luxury, bespoke service, and unforgettable moments. From panoramic city views to Michelin-inspired dining, every detail of your stay is crafted to perfection.CTA: Reserve Your Stay
                    </p>
                    <Link className="hero-btn" to='/rooms' style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        Visit us<FiArrowRight/>
                    </Link>
                </div>

                <div className="right-section">
                    <form onSubmit={searchRooms} className="search-form">
                        <h2 className="form-title">Book A Room</h2>

                        <div className="check-dates">
                            <div className="date-field">
                                <label htmlFor="check-in">Check in date</label>
                                <div className="input-icon-group">
                                    <FiCalendar className="field-icon" />
                                    <input
                                        name="check_in"
                                        id="check-in"
                                        type="date"
                                        className="check-date"
                                        value={checkIn}
                                        min={minimumDate}
                                        onChange={(event) => {
                                            setCheckIn(event.target.value);
                                            if (checkOut <= event.target.value) setCheckOut("");
                                        }}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="date-field">
                                <label htmlFor="check-out">
                                    Check out date
                                </label>
                                <div className="input-icon-group">
                                    <FiCalendar className="field-icon" />
                                    <input
                                        name="check_out"
                                        id="check-out"
                                        type="date"
                                        className="check-date"
                                        value={checkOut}
                                        min={getNextDate(checkIn)}
                                        onChange={(event) => setCheckOut(event.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="field-group">
                            <label htmlFor="adults-select">Guests</label>
                            <div className="input-icon-group">
                                <FiUsers className="field-icon" />
                                <select
                                    id="adults-select"
                                    className="adults"
                                    value={guests}
                                    onChange={(e) => setGuests(e.target.value)}
                                >
                                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                        <option key={n} value={n}>
                                        {n} {n === 1 ? "Guest" : "Guests"}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {error && <p role="alert">{error}</p>}

                        <button type="submit" className="search-submit-btn">
                            Search Rooms
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Home;
