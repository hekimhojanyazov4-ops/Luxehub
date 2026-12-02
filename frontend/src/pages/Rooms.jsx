import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import {
    FiSearch,
    FiSliders,
    FiCalendar,
    FiUsers,
    FiDollarSign,
    FiX,
    FiChevronLeft,
    FiChevronRight,
    FiRefreshCw,
} from "react-icons/fi";

import { fetchRooms } from "../redux/RoomSlice";
import Room from "../components/Room";
import "../css/Rooms.css";



const PAGE_SIZE = 12;

const initialFilters = {
    room_type: "",
    guests: "",
    min_price: "",
    max_price: "",
    check_in: "",
    check_out: "",
};

function readFilters(params) {
    return Object.fromEntries(
        Object.keys(initialFilters).map((key) => [key, params.get(key) || ""]),
    );
}

function useRoomReveal(rooms, loading) {
    useEffect(() => {
        if (loading || !rooms.length) return;

        const elements = document.querySelectorAll(".room-reveal");

        if (!("IntersectionObserver" in window)) {
            elements.forEach((element) => element.classList.add("visible"));
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            {
                threshold: 0.08,
                rootMargin: "0px 0px -40px 0px",
            },
        );

        elements.forEach((element) => observer.observe(element));

        return () => observer.disconnect();
    }, [rooms, loading]);
}

function LoadingSkeleton() {
    return (
        <div className="room-grid">
            {Array.from({ length: 6 }).map((_, index) => (
                <div className="room-skeleton" key={index}>
                    <div className="skeleton-image" />
                    <div className="skeleton-content">
                        <div className="skeleton-line short" />
                        <div className="skeleton-line" />
                        <div className="skeleton-line medium" />
                        <div className="skeleton-button" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export default function Rooms() {
    const dispatch = useDispatch();
    const [searchParams, setSearchParams] = useSearchParams();
    const resultsRef = useRef(null);

    const {
        rooms = [],
        count = 0,
        loading,
        error,
    } = useSelector((state) => state.room);

    const initial = useMemo(
        () => readFilters(searchParams),
        // Initial URL values are read when the page first loads.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
    );

    const [filters, setFilters] = useState(initial);
    const [appliedFilters, setAppliedFilters] = useState(initial);
    const [page, setPage] = useState(1);
    const [validationError, setValidationError] = useState("");

    const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

    const activeFilterCount =
        Object.values(appliedFilters).filter(Boolean).length;

    const query = useMemo(() => {
        const result = {};

        Object.entries(appliedFilters).forEach(([key, value]) => {
            if (value && key !== "check_in" && key !== "check_out") {
                result[key] = value;
            }
        });

        return result;
    }, [appliedFilters]);

    useRoomReveal(rooms, loading);

    useEffect(() => {
        dispatch(fetchRooms({ ...query, page }));
    }, [dispatch, query, page]);

    const updateFilter = useCallback((event) => {
        const { name, value } = event.target;

        setFilters((current) => {
            const updated = { ...current, [name]: value };

            if (name === "check_in" && updated.check_out <= value) {
                updated.check_out = "";
            }

            return updated;
        });

        setValidationError("");
    }, []);

    const submitFilters = (event) => {
        event.preventDefault();

        if (
            filters.check_in &&
            filters.check_out &&
            filters.check_out <= filters.check_in
        ) {
            setValidationError("Check-out must be after check-in.");
            return;
        }

        if (
            filters.min_price &&
            filters.max_price &&
            Number(filters.min_price) > Number(filters.max_price)
        ) {
            setValidationError("Minimum price cannot exceed maximum price.");
            return;
        }

        setValidationError("");
        setPage(1);
        setAppliedFilters({ ...filters });

        const params = new URLSearchParams();

        Object.entries(filters).forEach(([key, value]) => {
            if (value) params.set(key, value);
        });

        setSearchParams(params);
    };

    const clearFilters = () => {
        setFilters({ ...initialFilters });
        setAppliedFilters({ ...initialFilters });
        setPage(1);
        setValidationError("");
        setSearchParams({});
    };

    const changePage = (nextPage) => {
        if (nextPage < 1 || nextPage > totalPages) return;

        setPage(nextPage);

        requestAnimationFrame(() => {
            resultsRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });
        });
    };

    const firstResult = count === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
    const lastResult = Math.min(page * PAGE_SIZE, count);

    return (
        <main className="rooms-page">
            {/* PAGE INTRO */}
            <section className="rooms-hero">
                <div className="rooms-hero-content">
                    <span className="rooms-eyebrow">
                        THE LUXEHUB COLLECTION
                    </span>

                    <h1>
                        Rooms & <em>Suites</em>
                    </h1>

                    <p>
                        Discover thoughtfully designed spaces where comfort,
                        elegance and exceptional hospitality come together.
                    </p>

                    <div className="rooms-hero-line" />
                </div>
            </section>

            {/* MAIN CONTENT */}
            <section className="rooms-main">
                {/* FILTER */}
                <form className="rooms-filter-form" onSubmit={submitFilters}>
                    <div className="filter-heading">
                        <div>
                            <span className="rooms-eyebrow">
                                FIND YOUR PERFECT STAY
                            </span>

                            <h2>
                                <FiSliders />
                                Refine your search
                            </h2>
                        </div>

                        {activeFilterCount > 0 && (
                            <button
                                type="button"
                                className="clear-filters"
                                onClick={clearFilters}
                            >
                                <FiX />
                                Clear all
                            </button>
                        )}
                    </div>

                    <div className="filter-grid">
                        <label className="filter-field">
                            <span>Room category</span>
                            <div className="filter-input">
                                <select
                                    name="room_type"
                                    value={filters.room_type}
                                    onChange={updateFilter}
                                >
                                    <option value="">All room types</option>
                                    {/* <option value="SINGLE">Single</option>
                                    <option value="DOUBLE">Double</option>
                                    <option value="DELUXE">Deluxe</option>
                                    <option value="SUITE">Suite</option> */}
                                </select>
                            </div>
                        </label>

                        <label className="filter-field">
                            <span>Guests</span>
                            <div className="filter-input">
                                <FiUsers />
                                <input
                                    name="guests"
                                    type="number"
                                    min="1"
                                    value={filters.guests}
                                    onChange={updateFilter}
                                    placeholder="Any guests"
                                />
                            </div>
                        </label>

                        <label className="filter-field">
                            <span>Minimum price</span>
                            <div className="filter-input">
                                <FiDollarSign />
                                <input
                                    name="min_price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={filters.min_price}
                                    onChange={updateFilter}
                                    placeholder="No minimum"
                                />
                            </div>
                        </label>

                        <label className="filter-field">
                            <span>Maximum price</span>
                            <div className="filter-input">
                                <FiDollarSign />
                                <input
                                    name="max_price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={filters.max_price}
                                    onChange={updateFilter}
                                    placeholder="No maximum"
                                />
                            </div>
                        </label>

                        <label className="filter-field">
                            <span>Check in</span>
                            <div className="filter-input">
                                <FiCalendar />
                                <input
                                    type="date"
                                    name="check_in"
                                    value={filters.check_in}
                                    onChange={updateFilter}
                                />
                            </div>
                        </label>

                        <label className="filter-field">
                            <span>Check out</span>
                            <div className="filter-input">
                                <FiCalendar />
                                <input
                                    type="date"
                                    name="check_out"
                                    min={filters.check_in || undefined}
                                    value={filters.check_out}
                                    onChange={updateFilter}
                                />
                            </div>
                        </label>
                    </div>

                    {validationError && (
                        <p className="rooms-validation-error" role="alert">
                            {validationError}
                        </p>
                    )}

                    <div className="filter-footer">
                        <p>
                            Select your preferences to discover available
                            accommodation.
                        </p>

                        <button
                            className="rooms-filter-button"
                            type="submit"
                            disabled={loading}
                        >
                            <FiSearch />
                            Find my room
                        </button>
                    </div>
                </form>

                {/* RESULTS */}
                <section className="rooms-results" ref={resultsRef}>
                    <div className="results-heading">
                        <div>
                            <span className="rooms-eyebrow">
                                THE COLLECTION
                            </span>

                            <h2>Available accommodation</h2>
                        </div>

                        {!loading && !error && (
                            <span className="results-count">
                                {count} {count === 1 ? "room" : "rooms"} found
                            </span>
                        )}
                    </div>

                    {loading && <LoadingSkeleton />}

                    {!loading && error && (
                        <div className="rooms-state rooms-error">
                            <FiRefreshCw />
                            <h3>Unable to load rooms</h3>
                            <p>
                                {typeof error === "string"
                                    ? error
                                    : "Please try again in a moment."}
                            </p>

                            <button
                                type="button"
                                onClick={() =>
                                    dispatch(fetchRooms({ ...query, page }))
                                }
                            >
                                Try again
                            </button>
                        </div>
                    )}

                    {!loading && !error && rooms.length === 0 && (
                        <div className="rooms-state rooms-empty">
                            <FiSearch />
                            <h3>No rooms found</h3>
                            <p>
                                We couldn't find a room matching your selected
                                preferences.
                            </p>

                            <button type="button" onClick={clearFilters}>
                                Clear filters
                            </button>
                        </div>
                    )}

                    {!loading && !error && rooms.length > 0 && (
                        <>
                            <div className="results-summary">
                                Showing {firstResult}–{lastResult} of {count}{" "}
                                rooms
                            </div>

                            <div className="room-grid">
                                {rooms.map((room, index) => (
                                    <div
                                        className="room-reveal"
                                        key={room.id}
                                        style={{
                                            "--reveal-delay": `${(index % 3) * 100}ms`,
                                        }}
                                    >
                                        <Room
                                            room={room}
                                            checkIn={appliedFilters.check_in}
                                            checkOut={appliedFilters.check_out}
                                            initialGuests={
                                                appliedFilters.guests || 1
                                            }
                                        />
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </section>

                {/* PAGINATION */}
                {!loading && !error && count > PAGE_SIZE && (
                    <nav
                        className="rooms-pagination"
                        aria-label="Rooms pagination"
                    >
                        <button
                            type="button"
                            onClick={() => changePage(page - 1)}
                            disabled={page === 1}
                            aria-label="Previous page"
                        >
                            <FiChevronLeft />
                            Previous
                        </button>

                        <div className="pagination-indicator">
                            <span>{String(page).padStart(2, "0")}</span>
                            <span>/</span>
                            <span>{String(totalPages).padStart(2, "0")}</span>
                        </div>

                        <button
                            type="button"
                            onClick={() => changePage(page + 1)}
                            disabled={page >= totalPages}
                            aria-label="Next page"
                        >
                            Next
                            <FiChevronRight />
                        </button>
                    </nav>
                )}
            </section>
        </main>
    );
}
