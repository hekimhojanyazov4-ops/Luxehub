import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowRight,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    CircleAlert,
    Clock3,
    MapPin,
    ShieldCheck,
    X,
} from "lucide-react";

import { me } from "../api/auth";
import { cancelReservation, getReservations } from "../api/rooms";
import "../css/Reservations.css";

function cacheKey(userId) {
    return `luxehub:reservations:${userId}`;
}

function readCache(userId, page) {
    const raw = localStorage.getItem(cacheKey(userId));
    if (!raw) return { pageData: null, notice: "" };

    let cache;
    try {
        cache = JSON.parse(raw);
    } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        localStorage.removeItem(cacheKey(userId));
        return {
            pageData: null,
            notice: "Saved reservation data was invalid and has been refreshed.",
        };
    }

    if (!cache || typeof cache !== "object" || !cache.pages || typeof cache.pages !== "object") {
        localStorage.removeItem(cacheKey(userId));
        return {
            pageData: null,
            notice: "Saved reservation data was invalid and has been refreshed.",
        };
    }

    const pageData = cache.pages[page];
    if (!pageData) return { pageData: null, notice: "" };
    if (!Array.isArray(pageData.results)) {
        localStorage.removeItem(cacheKey(userId));
        return {
            pageData: null,
            notice: "Saved reservation data was invalid and has been refreshed.",
        };
    }

    return { pageData, notice: "" };
}

function writeCachePage(userId, page, pageData) {
    const { pageData: previous } = readCache(userId, page);
    const key = cacheKey(userId);
    const raw = localStorage.getItem(key);
    let cache = { pages: {} };

    if (raw) {
        try {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.pages && typeof parsed.pages === "object") {
                cache = parsed;
            }
        } catch (error) {
            if (!(error instanceof SyntaxError)) throw error;
        }
    }

    cache.pages[String(page)] = pageData || previous;

    try {
        localStorage.setItem(key, JSON.stringify(cache));
        return "";
    } catch (error) {
        if (!(error instanceof DOMException)) throw error;
        return "Reservation data loaded, but the local cache could not be updated.";
    }
}

function getErrorMessage(error) {
    const data = error.response?.data;
    if (typeof data === "string") return data;
    if (data?.detail) return data.detail;
    return error.message || "Unable to load reservations.";
}

function formatDate(value) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(new Date(`${value}T00:00:00`));
}

function formatPrice(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
    }).format(Number(value) || 0);
}

function getRoomName(reservation) {
    const room = reservation.room_detail;
    return room
        ? `${room.room_type} room ${room.number}`
        : "Room reservation";
}

function getStatusClass(status) {
    return String(status || "").toLowerCase();
}

export default function Reservations() {
    const hasAccess = Boolean(localStorage.getItem("access"));
    const [page, setPage] = useState(1);
    const [cancelingId, setCancelingId] = useState("");
    const [notice, setNotice] = useState("");
    const [data, setData] = useState(() => ({
        status: hasAccess ? "checking" : "signed-out",
        user: null,
        reservations: [],
        count: 0,
        next: false,
        previous: false,
        loading: hasAccess,
        error: "",
        cacheNotice: "",
    }));

    useEffect(() => {
        if (!hasAccess) return undefined;

        let active = true;
        me()
            .then(async (user) => {
                if (!active) return;

                const cached = readCache(user.id, page);
                setData((current) => ({
                    ...current,
                    status: "ready",
                    user,
                    reservations: cached.pageData?.results || [],
                    count: cached.pageData?.count || 0,
                    next: cached.pageData?.next || false,
                    previous: cached.pageData?.previous || false,
                    loading: true,
                    error: "",
                    cacheNotice: cached.notice,
                }));

                try {
                    const response = await getReservations({ page });
                    if (!active) return;

                    const pageData = {
                        results: Array.isArray(response)
                            ? response
                            : response.results || [],
                        count: Array.isArray(response)
                            ? response.length
                            : response.count || 0,
                        next: Boolean(response.next),
                        previous: Boolean(response.previous),
                    };
                    const cacheNotice = writeCachePage(user.id, page, pageData);
                    setData((current) => ({
                        ...current,
                        status: "ready",
                        user,
                        ...pageData,
                        reservations: pageData.results,
                        loading: false,
                        error: "",
                        cacheNotice,
                    }));
                } catch (error) {
                    if (!active) return;
                    setData((current) => ({
                        ...current,
                        status: "ready",
                        user,
                        loading: false,
                        error: getErrorMessage(error),
                    }));
                }
            })
            .catch((error) => {
                if (!active) return;
                setData((current) => ({
                    ...current,
                    status: "signed-out",
                    loading: false,
                    error: getErrorMessage(error),
                }));
            });

        return () => {
            active = false;
        };
    }, [hasAccess, page]);

    const cancel = async (reservation) => {
        if (!window.confirm(`Cancel your reservation for ${getRoomName(reservation)}?`)) {
            return;
        }

        setCancelingId(reservation.id);
        setNotice("");
        setData((current) => ({ ...current, error: "" }));
        try {
            const updated = await cancelReservation(reservation.id);
            const reservations = data.reservations.map((item) =>
                item.id === updated.id ? updated : item,
            );
            const pageData = {
                results: reservations,
                count: data.count,
                next: data.next,
                previous: data.previous,
            };
            const cacheNotice = writeCachePage(data.user.id, page, pageData);
            setData((current) => ({
                ...current,
                reservations,
                cacheNotice,
            }));
            setNotice("Your reservation has been cancelled.");
        } catch (error) {
            setData((current) => ({ ...current, error: getErrorMessage(error) }));
        } finally {
            setCancelingId("");
        }
    };

    if (data.status === "signed-out") {
        return (
            <main className="reservations-state">
                <div className="reservations-state-icon"><ShieldCheck size={23} /></div>
                <span className="reservations-eyebrow">YOUR LUXEHUB STAYS</span>
                <h1>Sign in to view your reservations.</h1>
                <p>Reservation details are private to your account.</p>
                {data.error && <p className="reservations-error-text">{data.error}</p>}
                <Link
                    className="reservations-primary-button"
                    to={`/account?next=${encodeURIComponent("/reservations")}`}
                >
                    Sign in to your account <ArrowRight size={17} />
                </Link>
            </main>
        );
    }

    return (
        <main className="reservations-page">
            <div className="reservations-shell">
                <header className="reservations-heading">
                    <div>
                        <span className="reservations-eyebrow">YOUR LUXEHUB STAYS</span>
                        <h1>Reservations <em>&amp; stays</em></h1>
                        <p>
                            {data.user
                                ? `Welcome, ${data.user.first_name || data.user.username}. Here are your bookings.`
                                : "Your upcoming and past LuxeHub stays."}
                        </p>
                    </div>
                    <Link className="reservations-browse-link" to="/rooms">
                        Explore rooms <ArrowRight size={16} />
                    </Link>
                </header>

                {notice && <div className="reservations-notice" role="status">{notice}</div>}
                {data.cacheNotice && <div className="reservations-cache-note" role="status">{data.cacheNotice}</div>}
                {data.error && (
                    <div className="reservations-error" role="alert">
                        <CircleAlert size={18} />
                        <span>
                            {data.reservations.length
                                ? `${data.error} Showing your saved reservation data.`
                                : data.error}
                        </span>
                    </div>
                )}

                {data.loading && data.reservations.length === 0 && (
                    <div className="reservations-loading">
                        <span className="reservations-spinner" />
                        Loading your stays...
                    </div>
                )}

                {!data.loading && !data.error && data.reservations.length === 0 && (
                    <section className="reservations-empty">
                        <CalendarDays size={27} />
                        <h2>No reservations yet.</h2>
                        <p>Once you book a room, your stay details will appear here.</p>
                        <Link className="reservations-primary-button" to="/rooms">
                            Find a room <ArrowRight size={16} />
                        </Link>
                    </section>
                )}

                {data.reservations.length > 0 && (
                    <section className="reservation-list" aria-label="Your reservations">
                        {data.reservations.map((reservation) => (
                            <article className="reservation-card" key={reservation.id}>
                                <div className="reservation-card-top">
                                    <div className="reservation-room-icon"><CalendarDays size={20} /></div>
                                    <div className="reservation-room-heading">
                                        <span className="reservations-eyebrow">LUXEHUB COLLECTION</span>
                                        <h2>{getRoomName(reservation)}</h2>
                                    </div>
                                    <span className={`reservation-status ${getStatusClass(reservation.status)}`}>
                                        {reservation.status}
                                    </span>
                                </div>

                                <div className="reservation-card-details">
                                    <div>
                                        <span><CalendarDays size={14} /> CHECK IN</span>
                                        <strong>{formatDate(reservation.check_in)}</strong>
                                    </div>
                                    <div>
                                        <span><CalendarDays size={14} /> CHECK OUT</span>
                                        <strong>{formatDate(reservation.check_out)}</strong>
                                    </div>
                                    <div>
                                        <span><Clock3 size={14} /> LENGTH OF STAY</span>
                                        <strong>{reservation.nights} {reservation.nights === 1 ? "night" : "nights"}</strong>
                                    </div>
                                    <div>
                                        <span><MapPin size={14} /> GUESTS</span>
                                        <strong>{reservation.guests_count} {reservation.guests_count === 1 ? "guest" : "guests"}</strong>
                                    </div>
                                </div>

                                <div className="reservation-card-footer">
                                    <div>
                                        <span>TOTAL STAY</span>
                                        <strong>{formatPrice(reservation.total_price)}</strong>
                                    </div>
                                    {reservation.room_detail && (
                                        <Link to={`/rooms/${reservation.room_detail.id}`}>
                                            View room <ArrowRight size={15} />
                                        </Link>
                                    )}
                                    {["PENDING", "CONFIRMED"].includes(reservation.status) && (
                                        <button
                                            type="button"
                                            className="reservation-cancel-button"
                                            onClick={() => cancel(reservation)}
                                            disabled={cancelingId === reservation.id}
                                        >
                                            <X size={15} />
                                            {cancelingId === reservation.id ? "Cancelling..." : "Cancel reservation"}
                                        </button>
                                    )}
                                </div>
                            </article>
                        ))}
                    </section>
                )}

                {!data.loading && data.count > data.reservations.length && (
                    <nav className="reservations-pagination" aria-label="Reservation pages">
                        <span>Page {page} · {data.count} reservations</span>
                        <div>
                            <button
                                type="button"
                                disabled={!data.previous}
                                onClick={() => setPage((current) => Math.max(1, current - 1))}
                                aria-label="Previous reservations"
                            >
                                <ChevronLeft size={18} />
                            </button>
                            <button
                                type="button"
                                disabled={!data.next}
                                onClick={() => setPage((current) => current + 1)}
                                aria-label="Next reservations"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </nav>
                )}
            </div>
        </main>
    );
}
