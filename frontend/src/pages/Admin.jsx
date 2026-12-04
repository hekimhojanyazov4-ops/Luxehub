import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
    Activity,
    BedDouble,
    Bell,
    CalendarDays,
    ChevronLeft,
    CircleDollarSign,
    Download,
    LayoutDashboard,
    Menu,
    MessageSquareText,
    Newspaper,
    Pencil,
    Plus,
    Search,
    ShieldCheck,
    Star,
    Trash2,
    Users,
    X,
} from "lucide-react";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { me } from "../api/auth";
import { BASE_URL } from "../api/client";
import {
    bulkUpdateAdminUsers,
    bulkDeleteAdminUsers,
    bulkDeleteMessages,
    bulkDeleteNewsletter,
    bulkDeletePayments,
    bulkDeleteReservations,
    bulkDeleteReviews,
    bulkDeleteRooms,
    createRoom,
    deleteRoom,
    deleteRoomImage,
    deleteReview,
    getAdminDashboard,
    getAdminNewsletter,
    getAdminMessages,
    getAdminPayments,
    getAdminReservations,
    getAdminReviews,
    getAdminUsers,
    getManagedRooms,
    setReservationStatus,
    updateAdminUser,
    updateNewsletterSubscriber,
    updateRoom,
    uploadRoomImage,
} from "../api/rooms";
import "../css/Admin.css";

const EMPTY_ROOM = {
    room_type: "SINGLE",
    number: "",
    description: "",
    price_per_night: "",
    discount_price_per_night: "",
    capacity: "1",
    is_active: true,
};

const NAVIGATION = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "users", label: "Users", icon: Users },
    { id: "rooms", label: "Rooms", icon: BedDouble },
    { id: "reservations", label: "Reservations", icon: CalendarDays },
    { id: "payments", label: "Payments", icon: CircleDollarSign },
    { id: "reviews", label: "Reviews", icon: Star },
    { id: "messages", label: "Messages", icon: MessageSquareText },
    { id: "newsletter", label: "Newsletter", icon: Newspaper },
];

const STATUS_COLORS = ["#a88754", "#25241f", "#7d8d70", "#b45b55", "#8b8790"];

function getErrorMessage(error) {
    const data = error.response?.data;
    if (typeof data === "string") return data;
    if (data?.detail) return data.detail;
    if (data && typeof data === "object") {
        return Object.entries(data).map(([key, value]) =>
            `${key.replaceAll("_", " ")}: ${Array.isArray(value) ? value.join(" ") : value}`
        ).join(" ");
    }
    return error.message || "Unable to complete this request.";
}

function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function formatDate(value) {
    if (!value) return "-";
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(new Date(value));
}

function getMediaUrl(path) {
    if (!path) return "";
    if (/^https?:/i.test(path)) return path;
    return new URL(path, `${BASE_URL.replace(/\/api\/?$/, "")}/`).href;
}

function resultsFrom(response) {
    return Array.isArray(response) ? response : response.results || [];
}

async function fetchSectionRows(section) {
    const loaders = {
        rooms: getManagedRooms,
        users: getAdminUsers,
        reservations: getAdminReservations,
        payments: getAdminPayments,
        reviews: getAdminReviews,
        newsletter: getAdminNewsletter,
        messages: getAdminMessages,
    };
    const load = loaders[section];
    return load ? resultsFrom(await load()) : [];
}

function updateSectionRows(section, rows, setters) {
    const stateSetters = {
        rooms: setters.setRooms,
        users: setters.setUsers,
        reservations: setters.setReservations,
        payments: setters.setPayments,
        reviews: setters.setReviews,
        newsletter: setters.setSubscribers,
        messages: setters.setMessages,
    };
    stateSetters[section]?.(rows);
}

function exportCsv(filename, rows) {
    if (!rows.length) return;
    const headers = Object.keys(rows[0]);
    const csv = [
        headers.join(","),
        ...rows.map((row) => headers.map((header) =>
            `"${String(row[header] ?? "").replaceAll('"', '""')}"`
        ).join(",")),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

function StatusPill({ value }) {
    const normalized = String(value).toLowerCase();
    return <span className={`admin-status admin-status-${normalized}`}>{value}</span>;
}

export default function Admin() {
    const navigate = useNavigate();
    const [access, setAccess] = useState("checking");
    const [staffName, setStaffName] = useState("");
    const [activeSection, setActiveSection] = useState("dashboard");
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [notice, setNotice] = useState("");
    const [pageError, setPageError] = useState("");
    const [dashboard, setDashboard] = useState(null);
    const [loadingDashboard, setLoadingDashboard] = useState(true);
    const [rooms, setRooms] = useState([]);
    const [users, setUsers] = useState([]);
    const [reservations, setReservations] = useState([]);
    const [payments, setPayments] = useState([]);
    const [reviews, setReviews] = useState([]);
    const [subscribers, setSubscribers] = useState([]);
    const [messages, setMessages] = useState([]);
    const [listLoading, setListLoading] = useState(false);
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState([]);
    const [editorOpen, setEditorOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [roomForm, setRoomForm] = useState(EMPTY_ROOM);
    const [saving, setSaving] = useState(false);
    const [roomImages, setRoomImages] = useState([]);
    const reduceMotion = useReducedMotion();

    useEffect(() => {
        if (!localStorage.getItem("access")) {
            navigate(`/account?next=${encodeURIComponent("/admin")}`, { replace: true });
            return;
        }
        me().then((user) => {
            if (!["ADMIN", "MANAGER"].includes(user.role)) {
                setAccess("denied");
                return;
            }
            setStaffName(user.first_name || user.username);
            setAccess("allowed");
        }).catch((error) => {
            if (error.response?.status === 401) {
                navigate(`/account?next=${encodeURIComponent("/admin")}`, { replace: true });
            } else {
                setPageError(getErrorMessage(error));
                setAccess("error");
            }
        });
    }, [navigate]);

    const loadDashboard = useCallback(async () => {
        try {
            setDashboard(await getAdminDashboard());
            setPageError("");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setLoadingDashboard(false);
        }
    }, []);

    const loadSection = useCallback(async (section) => {
        setListLoading(true);
        try {
            const rows = await fetchSectionRows(section);
            updateSectionRows(section, rows, {
                setRooms,
                setUsers,
                setReservations,
                setPayments,
                setReviews,
                setSubscribers,
                setMessages,
            });
            setPageError("");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setListLoading(false);
        }
    }, []);

    useEffect(() => {
        if (access !== "allowed" || activeSection !== "dashboard") return undefined;
        let active = true;
        getAdminDashboard()
            .then((data) => {
                if (!active) return;
                setDashboard(data);
                setPageError("");
            })
            .catch((error) => {
                if (active) setPageError(getErrorMessage(error));
            })
            .finally(() => {
                if (active) setLoadingDashboard(false);
            });
        return () => {
            active = false;
        };
    }, [access, activeSection]);

    useEffect(() => {
        if (access !== "allowed" || activeSection === "dashboard") return;
        let active = true;
        const fetchActiveSection = async () => {
            try {
                const rows = await fetchSectionRows(activeSection);
                if (!active) return;
                updateSectionRows(activeSection, rows, {
                    setRooms,
                    setUsers,
                    setReservations,
                    setPayments,
                    setReviews,
                    setSubscribers,
                    setMessages,
                });
                setPageError("");
            } catch (error) {
                if (active) setPageError(getErrorMessage(error));
            } finally {
                if (active) setListLoading(false);
            }
        };
        void fetchActiveSection();
        return () => {
            active = false;
        };
    }, [access, activeSection]);

    const visibleRows = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return null;
        const filter = (rows) => rows.filter((row) =>
            JSON.stringify(row).toLowerCase().includes(term)
        );
        if (activeSection === "rooms") return filter(rooms);
        if (activeSection === "users") return filter(users);
        if (activeSection === "reservations") return filter(reservations);
        if (activeSection === "payments") return filter(payments);
        if (activeSection === "reviews") return filter(reviews);
        if (activeSection === "newsletter") return filter(subscribers);
        if (activeSection === "messages") return filter(messages);
        return null;
    }, [search, activeSection, rooms, users, reservations, payments, reviews, subscribers, messages]);

    const chooseSection = (section) => {
        setActiveSection(section);
        setSearch("");
        setSelected([]);
        setListLoading(section !== "dashboard");
        setMobileMenuOpen(false);
        setNotice("");
        setPageError("");
    };

    const beginCreateRoom = () => {
        setEditingId(null);
        setRoomForm(EMPTY_ROOM);
        setRoomImages([]);
        setEditorOpen(true);
    };

    const beginEditRoom = (room) => {
        setEditingId(room.id);
        setRoomImages(room.images || []);
        setRoomForm({
            room_type: room.room_type,
            number: String(room.number),
            description: room.description || "",
            price_per_night: String(room.price_per_night),
            discount_price_per_night: room.discount_price_per_night ?? "",
            capacity: String(room.capacity),
            is_active: room.is_active,
        });
        setEditorOpen(true);
    };

    const saveRoom = async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
            const payload = {
                ...roomForm,
                number: Number(roomForm.number),
                capacity: Number(roomForm.capacity),
                price_per_night: Number(roomForm.price_per_night),
                discount_price_per_night: roomForm.discount_price_per_night === ""
                    ? null : Number(roomForm.discount_price_per_night),
            };
            const savedRoom = editingId
                ? await updateRoom(editingId, payload)
                : await createRoom(payload);
            const pendingImages = Array.from(event.currentTarget.querySelectorAll('input[type="file"]')[0]?.files || []);
            for (let index = 0; index < pendingImages.length; index += 1) {
                await uploadRoomImage(savedRoom.id, pendingImages[index], index === 0);
            }
            setEditorOpen(false);
            setNotice(editingId ? "Room changes saved." : "Room added to inventory.");
            await loadSection("rooms");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setSaving(false);
        }
    };

    const removeRoom = async (room) => {
        if (!window.confirm(`Permanently delete room ${room.number}?`)) return;
        try {
            await deleteRoom(room.id);
            setNotice(`Room ${room.number} was deleted.`);
            await loadSection("rooms");
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    const toggleSelected = (id) => {
        setSelected((current) => current.includes(id)
            ? current.filter((item) => item !== id)
            : [...current, id]);
    };

    const toggleVisibleRows = (rows) => {
        const rowIds = rows.map((row) => row.id);
        setSelected((current) => {
            if (rowIds.length > 0 && rowIds.every((id) => current.includes(id))) {
                return current.filter((id) => !rowIds.includes(id));
            }
            return Array.from(new Set([...current, ...rowIds]));
        });
    };

    const bulkUsers = async (operation) => {
        if (!selected.length) return;
        if (operation === "deactivate" && !window.confirm("Deactivate the selected user accounts?")) return;
        if (operation === "delete" && !window.confirm(`Permanently delete ${selected.length} selected users? Users with reservation history cannot be deleted.`)) return;
        try {
            const result = operation === "delete"
                ? await bulkDeleteAdminUsers(selected)
                : await bulkUpdateAdminUsers({ ids: selected, operation });
            setNotice(result.detail || "User accounts updated.");
            await loadSection("users");
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    const bulkRooms = async (operation) => {
        if (!selected.length) return;
        if (operation === "delete" && !window.confirm(`Permanently delete ${selected.length} rooms and their related reservations, payments, reviews, favourites, and images?`)) return;
        try {
            if (operation === "delete") {
                const result = await bulkDeleteRooms(selected);
                setNotice(result.detail);
            } else {
                for (const id of selected) {
                    await updateRoom(id, { is_active: operation === "activate" });
                }
                setNotice("Selected rooms updated.");
            }
            await loadSection("rooms");
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    const bulkReservations = async (status) => {
        if (!selected.length) return;
        try {
            for (const id of selected) await setReservationStatus(id, status);
            setNotice("Selected reservations updated.");
            await loadSection("reservations");
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    const removeSelected = async (deleteRecords, label, warning = "") => {
        if (!selected.length) return;
        const detail = warning || `Permanently delete ${selected.length} selected ${label}?`;
        if (!window.confirm(detail)) return;
        try {
            const result = await deleteRecords(selected);
            setNotice(result.detail || `${selected.length} ${label}(s) deleted.`);
            await loadSection(activeSection);
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    const bulkReviews = async () => {
        await removeSelected(bulkDeleteReviews, "review");
    };

    const bulkNewsletter = async (isActive) => {
        if (!selected.length) return;
        try {
            for (const id of selected) await updateNewsletterSubscriber(id, { is_active: isActive });
            setNotice("Newsletter subscriptions updated.");
            await loadSection("newsletter");
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    const changeReservationStatus = async (reservation, status) => {
        try {
            await setReservationStatus(reservation.id, status);
            setNotice(`Reservation ${reservation.id.slice(0, 8)} updated.`);
            await loadSection("reservations");
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    const removeReview = async (review) => {
        if (!window.confirm("Delete this customer review?")) return;
        try {
            await deleteReview(review.id);
            setNotice("Review deleted.");
            await loadSection("reviews");
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    const exportCurrent = () => {
        const sections = {
            rooms,
            users,
            reservations,
            payments,
            reviews,
            newsletter: subscribers,
            messages,
        };
        exportCsv(`luxehub-${activeSection}.csv`, visibleRows || sections[activeSection] || []);
    };

    if (access === "checking") {
        return <main className="admin-loading-state"><span className="admin-spinner" /><p>Verifying staff access...</p></main>;
    }
    if (access === "denied") {
        return (
            <main className="admin-loading-state">
                <ShieldCheck size={30} />
                <h1>Staff access required</h1>
                <Link className="admin-secondary-button" to="/rooms"><ChevronLeft size={16} /> Return to guest site</Link>
            </main>
        );
    }
    if (access === "error") {
        return <main className="admin-loading-state"><h1>Could not verify access</h1><p>{pageError}</p></main>;
    }

    const statistics = dashboard?.statistics || {};
    const statCards = [
        ["Total revenue", formatCurrency(statistics.total_revenue), CircleDollarSign],
        ["Total users", statistics.total_users || 0, Users],
        ["Reservations", statistics.total_reservations || 0, CalendarDays],
        ["Rooms", statistics.total_rooms || 0, BedDouble],
        ["Available rooms", statistics.available_rooms || 0, Activity],
        ["Occupied rooms", statistics.occupied_rooms || 0, BedDouble],
        ["Pending", statistics.pending_reservations || 0, Bell],
        ["Cancelled", statistics.cancelled_reservations || 0, X],
    ];

    return (
        <main className={`admin-page ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
            {mobileMenuOpen && <button className="admin-mobile-backdrop" aria-label="Close menu" onClick={() => setMobileMenuOpen(false)} />}
            <aside className={`admin-sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
                <div className="admin-sidebar-brand">
                    <div className="admin-brand-mark">L</div>
                    <div><strong>LUXEHUB</strong><span>PROPERTY</span></div>
                    <button type="button" onClick={() => setMobileMenuOpen(false)} className="admin-mobile-close"><X size={18} /></button>
                </div>
                <nav className="admin-navigation" aria-label="Admin navigation">
                    {NAVIGATION.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            type="button"
                            className={activeSection === id ? "active" : ""}
                            onClick={() => chooseSection(id)}
                            title={label}
                        >
                            <Icon size={18} />
                            <span>{label}</span>
                        </button>
                    ))}
                </nav>
                <div className="admin-sidebar-footer">
                    <button type="button" onClick={() => setSidebarCollapsed((value) => !value)} className="admin-collapse" title="Collapse sidebar">
                        <ChevronLeft size={17} />
                    </button>
                    <Link to="/rooms"><BedDouble size={17} /><span>Guest site</span></Link>
                </div>
            </aside>

            <section className="admin-workspace">
                <header className="admin-header">
                    <button type="button" className="admin-mobile-menu" onClick={() => setMobileMenuOpen(true)}><Menu size={20} /></button>
                    <div>
                        <span>PROPERTY MANAGEMENT</span>
                        <strong>{staffName || "Staff"}</strong>
                    </div>
                    <button type="button" className="admin-header-icon" title="Notifications"><Bell size={18} /><span /></button>
                </header>

                <div className="admin-content">
                    {notice && <div className="admin-toast" role="status">{notice}<button type="button" onClick={() => setNotice("")}><X size={15} /></button></div>}
                    {pageError && <div className="admin-alert" role="alert">{pageError}</div>}

                    {activeSection === "dashboard" && (
                        <>
                            <div className="admin-page-heading">
                                <div><span>OVERVIEW</span><h1>Good evening, {staffName}.</h1></div>
                                <div className="admin-heading-actions">
                                    <button type="button" onClick={() => { setLoadingDashboard(true); loadDashboard(); }}>Refresh</button>
                                    <button type="button" onClick={() => exportCurrent()}><Download size={15} /> Export</button>
                                </div>
                            </div>
                            {loadingDashboard ? (
                                <div className="admin-skeleton-grid">{[1, 2, 3, 4].map((item) => <div key={item} />)}</div>
                            ) : (
                                <>
                                    <div className="admin-stat-grid">
                                        {statCards.map(([label, value, Icon]) => (
                                            <article className="admin-stat-card" key={label}>
                                                <div className="admin-stat-top"><span>{label}</span><Icon size={17} /></div>
                                                <strong>{value}</strong>
                                                {label === "Total revenue" && (
                                                    <small className={statistics.revenue_growth >= 0 ? "positive" : "negative"}>
                                                        {statistics.revenue_growth >= 0 ? "+" : ""}{statistics.revenue_growth}% this month
                                                    </small>
                                                )}
                                            </article>
                                        ))}
                                    </div>
                                    <div className="admin-chart-grid">
                                        <article className="admin-chart-card wide">
                                            <div className="admin-card-heading"><div><span>PERFORMANCE</span><h2>Revenue analytics</h2></div></div>
                                            <div className="admin-chart">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <AreaChart data={dashboard?.daily_revenue || []}>
                                                        <defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#a88754" stopOpacity=".28" /><stop offset="100%" stopColor="#a88754" stopOpacity="0" /></linearGradient></defs>
                                                        <CartesianGrid stroke="#ebe6dc" vertical={false} />
                                                        <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(value) => String(value).slice(5)} />
                                                        <YAxis tick={{ fontSize: 10 }} />
                                                        <Tooltip />
                                                        <Area type="monotone" dataKey="value" stroke="#a88754" fill="url(#revenueFill)" strokeWidth={2} />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </article>
                                        <article className="admin-chart-card">
                                            <div className="admin-card-heading"><div><span>GUESTS</span><h2>Customer growth</h2></div></div>
                                            <div className="admin-chart">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <BarChart data={dashboard?.customer_growth || []}>
                                                        <CartesianGrid stroke="#ebe6dc" vertical={false} />
                                                        <XAxis dataKey="date" tick={{ fontSize: 9 }} tickFormatter={(value) => String(value).slice(5)} />
                                                        <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                                                        <Tooltip />
                                                        <Bar dataKey="value" fill="#25241f" radius={[3, 3, 0, 0]} />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </article>
                                        <article className="admin-chart-card">
                                            <div className="admin-card-heading"><div><span>RESERVATIONS</span><h2>Status distribution</h2></div></div>
                                            <div className="admin-chart">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <PieChart>
                                                        <Pie data={dashboard?.reservations_by_status || []} dataKey="count" nameKey="status" innerRadius={58} outerRadius={82}>
                                                            {(dashboard?.reservations_by_status || []).map((entry, index) => <Cell key={entry.status} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />)}
                                                        </Pie>
                                                        <Tooltip />
                                                    </PieChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </article>
                                    </div>
                                </>
                            )}
                        </>
                    )}

                    <AnimatePresence mode="wait">
                    {activeSection !== "dashboard" && (
                        <motion.div
                            key={activeSection}
                            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduceMotion ? undefined : { opacity: 0, y: -5 }}
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        >
                            <div className="admin-page-heading">
                                <div><span>MANAGEMENT</span><h1>{activeSection[0].toUpperCase() + activeSection.slice(1)}</h1></div>
                                <div className="admin-heading-actions">
                                    {activeSection === "rooms" && <button type="button" onClick={beginCreateRoom}><Plus size={15} /> Add room</button>}
                                    <button type="button" onClick={exportCurrent}><Download size={15} /> Export CSV</button>
                                </div>
                            </div>
                            {activeSection === "rooms" && editorOpen && (
                                <form className="admin-editor" onSubmit={saveRoom}>
                                    <div className="admin-editor-heading"><h2>{editingId ? "Edit room" : "Add room"}</h2><button type="button" onClick={() => setEditorOpen(false)}><X size={18} /></button></div>
                                    <div className="admin-room-form">
                                        <label>Category<select value={roomForm.room_type} onChange={(e) => setRoomForm({ ...roomForm, room_type: e.target.value })}><option>SINGLE</option><option>DOUBLE</option><option>DELUXE</option><option>SUITE</option></select></label>
                                        <label>Room number<input type="number" min="1" value={roomForm.number} onChange={(e) => setRoomForm({ ...roomForm, number: e.target.value })} required /></label>
                                        <label>Capacity<input type="number" min="1" max="10" value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} required /></label>
                                        <label>Nightly rate<input type="number" min=".01" step=".01" value={roomForm.price_per_night} onChange={(e) => setRoomForm({ ...roomForm, price_per_night: e.target.value })} required /></label>
                                        <label>Offer rate<input type="number" min=".01" step=".01" value={roomForm.discount_price_per_night} onChange={(e) => setRoomForm({ ...roomForm, discount_price_per_night: e.target.value })} /></label>
                                        <label className="admin-description">Description<textarea value={roomForm.description} onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })} required /></label>
                                        <label className="admin-check"><input type="checkbox" checked={roomForm.is_active} onChange={(e) => setRoomForm({ ...roomForm, is_active: e.target.checked })} /> Available to guests</label>
                                        <label className="admin-image-upload">
                                            Room images
                                            <input type="file" accept="image/*" multiple />
                                        </label>
                                        {roomImages.length > 0 && (
                                            <div className="admin-existing-images">
                                                {roomImages.map((image) => (
                                                    <div className="admin-image-preview" key={image.id}>
                                                        <img src={getMediaUrl(image.image)} alt="Room preview" />
                                                        <button
                                                            type="button"
                                                            aria-label="Delete room image"
                                                            onClick={async () => {
                                                                try {
                                                                    await deleteRoomImage(image.id);
                                                                    setRoomImages((current) => current.filter((item) => item.id !== image.id));
                                                                    await loadSection("rooms");
                                                                } catch (error) {
                                                                    setPageError(getErrorMessage(error));
                                                                }
                                                            }}
                                                        ><X size={14} /></button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <div className="admin-form-actions"><button type="button" onClick={() => setEditorOpen(false)}>Cancel</button><button type="submit" disabled={saving}>{saving ? "Saving..." : "Save room"}</button></div>
                                </form>
                            )}

                            <section className="admin-table-card">
                                <div className="admin-table-toolbar">
                                    <label><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${activeSection}`} /></label>
                                    {activeSection === "users" && selected.length > 0 && (
                                        <div className="admin-bulk-actions">
                                            <button type="button" onClick={() => bulkUsers("activate")}>Activate</button>
                                            <button type="button" onClick={() => bulkUsers("deactivate")}>Deactivate</button>
                                            <button type="button" onClick={() => bulkUsers("verify")}>Verify email</button>
                                            <button type="button" className="danger" onClick={() => bulkUsers("delete")}>Delete selected</button>
                                        </div>
                                    )}
                                    {activeSection === "rooms" && selected.length > 0 && (
                                        <div className="admin-bulk-actions">
                                            <button type="button" onClick={() => bulkRooms("activate")}>Activate</button>
                                            <button type="button" onClick={() => bulkRooms("deactivate")}>Hide</button>
                                            <button type="button" className="danger" onClick={() => bulkRooms("delete")}>Delete</button>
                                        </div>
                                    )}
                                    {activeSection === "reservations" && selected.length > 0 && (
                                        <div className="admin-bulk-actions">
                                            <button type="button" onClick={() => bulkReservations("CONFIRMED")}>Confirm</button>
                                            <button type="button" onClick={() => bulkReservations("CANCELLED")}>Cancel</button>
                                            <button type="button" onClick={() => bulkReservations("COMPLETED")}>Complete</button>
                                            <button type="button" className="danger" onClick={() => removeSelected(bulkDeleteReservations, "reservation", `Permanently delete ${selected.length} reservations and their associated payment records?`)}>Delete selected</button>
                                        </div>
                                    )}
                                    {activeSection === "reviews" && selected.length > 0 && (
                                        <div className="admin-bulk-actions"><button type="button" className="danger" onClick={bulkReviews}>Delete selected</button></div>
                                    )}
                                    {activeSection === "newsletter" && selected.length > 0 && (
                                        <div className="admin-bulk-actions">
                                            <button type="button" onClick={() => bulkNewsletter(true)}>Activate</button>
                                            <button type="button" onClick={() => bulkNewsletter(false)}>Deactivate</button>
                                            <button type="button" className="danger" onClick={() => removeSelected(bulkDeleteNewsletter, "newsletter subscription")}>Delete selected</button>
                                        </div>
                                    )}
                                    {activeSection === "payments" && selected.length > 0 && (
                                        <div className="admin-bulk-actions">
                                            <button type="button" className="danger" onClick={() => removeSelected(bulkDeletePayments, "payment")}>Delete selected</button>
                                        </div>
                                    )}
                                    {activeSection === "messages" && selected.length > 0 && (
                                        <div className="admin-bulk-actions">
                                            <button type="button" className="danger" onClick={() => removeSelected(bulkDeleteMessages, "message")}>Delete selected</button>
                                        </div>
                                    )}
                                </div>
                                {listLoading ? <div className="admin-table-loading">Loading...</div> : (
                                    <>
                                        {activeSection === "rooms" && <AdminRooms rows={visibleRows || rooms} selected={selected} onToggleSelect={toggleSelected} onToggleAll={toggleVisibleRows} onEdit={beginEditRoom} onDelete={removeRoom} onToggle={async (room) => { await updateRoom(room.id, { is_active: !room.is_active }); await loadSection("rooms"); }} />}
                                        {activeSection === "users" && <AdminUsers rows={visibleRows || users} selected={selected} onToggle={toggleSelected} onToggleAll={toggleVisibleRows} onUpdate={async (id, payload) => { await updateAdminUser(id, payload); setNotice("User updated."); await loadSection("users"); }} />}
                                        {activeSection === "reservations" && <AdminReservations rows={visibleRows || reservations} selected={selected} onToggleSelect={toggleSelected} onToggleAll={toggleVisibleRows} onStatus={changeReservationStatus} />}
                                        {activeSection === "payments" && <AdminPayments rows={visibleRows || payments} selected={selected} onToggleSelect={toggleSelected} onToggleAll={toggleVisibleRows} />}
                                        {activeSection === "reviews" && <AdminReviews rows={visibleRows || reviews} selected={selected} onToggleSelect={toggleSelected} onToggleAll={toggleVisibleRows} onDelete={removeReview} />}
                                        {activeSection === "newsletter" && <AdminNewsletter rows={visibleRows || subscribers} selected={selected} onToggleSelect={toggleSelected} onToggleAll={toggleVisibleRows} onUpdate={async (id, payload) => { await updateNewsletterSubscriber(id, payload); await loadSection("newsletter"); }} />}
                                        {activeSection === "messages" && (
                                            <AdminMessages rows={visibleRows || messages} selected={selected} onToggleSelect={toggleSelected} onToggleAll={toggleVisibleRows} />
                                        )}
                                    </>
                                )}
                            </section>
                        </motion.div>
                    )}
                    </AnimatePresence>
                </div>
            </section>
        </main>
    );
}

function Table({ columns, children, rows = [], selected = [], onToggleAll }) {
    const allSelected = rows.length > 0 && rows.every((row) => selected.includes(row.id));
    const partiallySelected = selected.some((id) => rows.some((row) => row.id === id)) && !allSelected;
    return <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{columns.map((column) => (
        <th key={column}>
            {column === "Select" ? (
                <input
                    type="checkbox"
                    aria-label="Select all visible rows"
                    checked={allSelected}
                    ref={(element) => {
                        if (element) element.indeterminate = partiallySelected;
                    }}
                    onChange={() => onToggleAll?.(rows)}
                    disabled={!rows.length}
                />
            ) : column}
        </th>
    ))}</tr></thead><tbody>{children}</tbody></table></div>;
}

function AdminRooms({ rows, selected, onToggleSelect, onToggleAll, onEdit, onDelete, onToggle }) {
    return <Table columns={["Select", "Image", "Room", "Category", "Capacity", "Price", "Status", "Actions"]} rows={rows} selected={selected} onToggleAll={onToggleAll}>{rows.map((room) => {
        const image = room.images?.find((item) => item.is_primary) || room.images?.[0];
        return <tr key={room.id}><td><input type="checkbox" checked={selected.includes(room.id)} onChange={() => onToggleSelect(room.id)} /></td><td>{image?.image ? <img className="admin-room-thumb" src={getMediaUrl(image.image)} alt={`Room ${room.number}`} /> : <div className="admin-room-thumb empty"><BedDouble size={18} /></div>}</td><td><strong>#{room.number}</strong></td><td>{room.room_type}</td><td>{room.capacity}</td><td>{formatCurrency(room.discount_price_per_night || room.price_per_night)}</td><td><StatusPill value={room.is_active ? "Available" : "Hidden"} /></td><td><div className="admin-row-actions"><button type="button" title="Toggle status" onClick={() => onToggle(room)}><Activity size={15} /></button><button type="button" title="Edit" onClick={() => onEdit(room)}><Pencil size={15} /></button><button type="button" title="Delete" className="danger" onClick={() => onDelete(room)}><Trash2 size={15} /></button></div></td></tr>;
    })}</Table>;
}

function AdminUsers({ rows, selected, onToggle, onToggleAll, onUpdate }) {
    return <Table columns={["Select", "User", "Email", "Role", "Status", "Reservations", "Actions"]} rows={rows} selected={selected} onToggleAll={onToggleAll}>{rows.map((user) => <tr key={user.id}><td><input type="checkbox" checked={selected.includes(user.id)} onChange={() => onToggle(user.id)} /></td><td><strong>{user.first_name || user.username} {user.last_name || ""}</strong><small>@{user.username}</small></td><td>{user.email}</td><td><select defaultValue={user.role} onChange={(e) => onUpdate(user.id, { role: e.target.value })}><option>ADMIN</option><option>MANAGER</option><option>CUSTOMER</option></select></td><td><StatusPill value={user.is_active ? "Active" : "Inactive"} /></td><td>{user.reservation_count || 0}</td><td><button type="button" className="admin-inline-button" onClick={() => onUpdate(user.id, { is_active: !user.is_active })}>{user.is_active ? "Deactivate" : "Activate"}</button></td></tr>)}</Table>;
}

function AdminReservations({ rows, selected, onToggleSelect, onToggleAll, onStatus }) {
    return <Table columns={["Select", "Reservation", "Guest", "Room", "Dates", "Nights", "Total", "Status", "Actions"]} rows={rows} selected={selected} onToggleAll={onToggleAll}>{rows.map((row) => <tr key={row.id}><td><input type="checkbox" checked={selected.includes(row.id)} onChange={() => onToggleSelect(row.id)} /></td><td><strong>#{row.id.slice(0, 8)}</strong></td><td>{row.user}</td><td>{row.room_detail?.number || row.room}</td><td>{formatDate(row.check_in)} - {formatDate(row.check_out)}</td><td>{row.nights}</td><td>{formatCurrency(row.total_price)}</td><td><StatusPill value={row.status} /></td><td><select defaultValue={row.status} onChange={(e) => onStatus(row, e.target.value)}><option>PENDING</option><option>CONFIRMED</option><option>CANCELLED</option><option>COMPLETED</option></select></td></tr>)}</Table>;
}

function AdminPayments({ rows, selected, onToggleSelect, onToggleAll }) {
    return <Table columns={["Select", "Transaction", "Reservation", "Amount", "Method", "Status", "Paid at"]} rows={rows} selected={selected} onToggleAll={onToggleAll}>{rows.map((row) => <tr key={row.id}><td><input type="checkbox" checked={selected.includes(row.id)} onChange={() => onToggleSelect(row.id)} /></td><td><strong>{row.transaction_id || "-"}</strong></td><td>#{String(row.reservation).slice(0, 8)}</td><td>{formatCurrency(row.amount)}</td><td>{row.method}</td><td><StatusPill value={row.status} /></td><td>{formatDate(row.paid_at)}</td></tr>)}</Table>;
}

function AdminReviews({ rows, selected, onToggleSelect, onToggleAll, onDelete }) {
    return <Table columns={["Select", "Customer", "Room", "Rating", "Comment", "Date", "Actions"]} rows={rows} selected={selected} onToggleAll={onToggleAll}>{rows.map((row) => <tr key={row.id}><td><input type="checkbox" checked={selected.includes(row.id)} onChange={() => onToggleSelect(row.id)} /></td><td><strong>{row.user?.username}</strong></td><td>#{row.room}</td><td>{row.stars}/5</td><td className="admin-comment">{row.comment}</td><td>{formatDate(row.created_at)}</td><td><button type="button" className="admin-inline-button danger" onClick={() => onDelete(row)}><Trash2 size={14} /> Delete</button></td></tr>)}</Table>;
}

function AdminNewsletter({ rows, selected, onToggleSelect, onToggleAll, onUpdate }) {
    return <Table columns={["Select", "Email", "Status", "Subscribed", "Action"]} rows={rows} selected={selected} onToggleAll={onToggleAll}>{rows.map((row) => <tr key={row.id}><td><input type="checkbox" checked={selected.includes(row.id)} onChange={() => onToggleSelect(row.id)} /></td><td><strong>{row.email}</strong></td><td><StatusPill value={row.is_active ? "Active" : "Inactive"} /></td><td>{formatDate(row.created_at)}</td><td><button type="button" className="admin-inline-button" onClick={() => onUpdate(row.id, { is_active: !row.is_active })}>{row.is_active ? "Deactivate" : "Activate"}</button></td></tr>)}</Table>;
}

function AdminMessages({ rows, selected, onToggleSelect, onToggleAll }) {
    return (
        <Table columns={["Select", "From", "Email", "Message", "Received"]} rows={rows} selected={selected} onToggleAll={onToggleAll}>
            {rows.map((row) => (
                <tr key={row.id}>
                    <td><input type="checkbox" checked={selected.includes(row.id)} onChange={() => onToggleSelect(row.id)} /></td>
                    <td><strong>{row.name}</strong></td>
                    <td>{row.email}</td>
                    <td className="admin-comment">{row.message}</td>
                    <td>{formatDate(row.created_at)}</td>
                </tr>
            ))}
        </Table>
    );
}
