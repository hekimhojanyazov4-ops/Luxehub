import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchRooms } from "../redux/RoomSlice";
import Room from "../components/Room";
import "../css/Rooms.css";

const initialFilters = {
    room_type: "",
    guests: "",
    min_price: "",
    max_price: "",
    check_in: "",
    check_out: "",
};

function getInitialFilters() {
    const params = new URLSearchParams(window.location.search);
    return Object.fromEntries(
        Object.keys(initialFilters).map((key) => [key, params.get(key) || ""]),
    );
}

export default function Rooms() {
    const dispatch = useDispatch();
    const { rooms, count, loading, error } = useSelector((state) => state.room);
    const [filters, setFilters] = useState(getInitialFilters);
    const [appliedFilters, setAppliedFilters] = useState(getInitialFilters);
    const [page, setPage] = useState(1);
    const appliedFiltersKey = JSON.stringify(appliedFilters);

    useEffect(() => {
        const query = Object.fromEntries(
            Object.entries(JSON.parse(appliedFiltersKey)).filter(([key, value]) => value && key !== "check_in" && key !== "check_out"),
        );
        dispatch(fetchRooms({ ...query, page }));
    }, [dispatch, appliedFiltersKey, page]);

    const updateFilter = (event) => {
        setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
    };

    const submitFilters = (event) => {
        event.preventDefault();
        setPage(1);
        setAppliedFilters(filters);
    };

    return (
        <section className="rooms-page">
            <header className="rooms-intro">
                <p className="rooms-eyebrow">Stay in comfort</p>
                <h1 className="rooms-title">Rooms &amp; Suites</h1>
                <p>Find a room that fits your stay, then check availability for your dates.</p>
            </header>

            <form className="rooms-filter-form" onSubmit={submitFilters}>
                <label>
                    Room type
                    <select name="room_type" value={filters.room_type} onChange={updateFilter}>
                        <option value="">All room types</option>
                        <option value="SINGLE">Single</option>
                        <option value="DOUBLE">Double</option>
                        <option value="DELUXE">Deluxe</option>
                        <option value="SUITE">Suite</option>
                    </select>
                </label>
                <label>
                    Guests
                    <input name="guests" type="number" min="1" value={filters.guests} onChange={updateFilter} placeholder="Any" />
                </label>
                <label>
                    Min price
                    <input name="min_price" type="number" min="0" step="0.01" value={filters.min_price} onChange={updateFilter} placeholder="$0" />
                </label>
                <label>
                    Max price
                    <input name="max_price" type="number" min="0" step="0.01" value={filters.max_price} onChange={updateFilter} placeholder="No limit" />
                </label>
                <label>
                    Check in
                    <input name="check_in" type="date" value={filters.check_in} onChange={updateFilter} />
                </label>
                <label>
                    Check out
                    <input name="check_out" type="date" min={filters.check_in || undefined} value={filters.check_out} onChange={updateFilter} />
                </label>
                <button className="rooms-filter-button" type="submit">Find rooms</button>
            </form>

            <div className="rooms-results" aria-live="polite">
                {loading && <p className="rooms-message">Loading rooms...</p>}
                {error && <p className="rooms-message rooms-error" role="alert">{error}</p>}
                {!loading && !error && rooms.length === 0 && (
                    <p className="rooms-message">No rooms match those filters. Try broadening your search.</p>
                )}
                {!error && rooms.length > 0 && (
                    <div className="room-grid">
                        {rooms.map((room) => (
                            <Room
                                key={room.id}
                                room={room}
                                checkIn={filters.check_in}
                                checkOut={filters.check_out}
                            />
                        ))}
                    </div>
                )}
            </div>

            {!loading && !error && count > 12 && (
                <div className="rooms-pagination">
                    <button type="button" onClick={() => setPage((current) => current - 1)} disabled={page === 1}>
                        Previous
                    </button>
                    <span>Page {page}</span>
                    <button type="button" onClick={() => setPage((current) => current + 1)} disabled={page * 12 >= count}>
                        Next
                    </button>
                </div>
            )}
        </section>
    );
}
