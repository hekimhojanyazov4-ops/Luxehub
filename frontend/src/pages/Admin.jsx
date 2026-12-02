import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    ArrowRight,
    BedDouble,
    Check,
    ChevronLeft,
    ChevronRight,
    CircleAlert,
    DoorOpen,
    Edit3,
    Plus,
    Search,
    Trash2,
    X,
} from "lucide-react";

import { me } from "../api/auth";
import {
    createRoom,
    deleteRoom,
    getManagedRooms,
    updateRoom,
} from "../api/rooms";
import "../css/Admin.css";

const EMPTY_FORM = {
    room_type: "SINGLE",
    number: "",
    description: "",
    price_per_night: "",
    discount_price_per_night: "",
    capacity: "1",
    is_active: true,
};

function getErrorMessage(error) {
    const data = error.response?.data;
    if (typeof data === "string") return data;
    if (data?.detail) return data.detail;

    if (data && typeof data === "object") {
        return Object.entries(data)
            .map(([field, messages]) => {
                const text = Array.isArray(messages) ? messages.join(" ") : String(messages);
                return `${field.replaceAll("_", " ")}: ${text}`;
            })
            .join(" ");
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

function roomToForm(room) {
    return {
        room_type: room.room_type,
        number: String(room.number),
        description: room.description || "",
        price_per_night: String(room.price_per_night),
        discount_price_per_night: room.discount_price_per_night ?? "",
        capacity: String(room.capacity),
        is_active: room.is_active,
    };
}

export default function Admin() {
    const navigate = useNavigate();
    const [access, setAccess] = useState("checking");
    const [staffName, setStaffName] = useState("");
    const [rooms, setRooms] = useState([]);
    const [count, setCount] = useState(0);
    const [hasNext, setHasNext] = useState(false);
    const [hasPrevious, setHasPrevious] = useState(false);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");
    const [formError, setFormError] = useState("");
    const [notice, setNotice] = useState("");
    const [form, setForm] = useState(EMPTY_FORM);
    const [editingId, setEditingId] = useState(null);
    const [editorOpen, setEditorOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [query, setQuery] = useState("");

    useEffect(() => {
        if (!localStorage.getItem("access")) {
            navigate(`/account?next=${encodeURIComponent("/admin")}`, { replace: true });
            return;
        }

        let active = true;
        me()
            .then((user) => {
                if (!active) return;
                if (user.role !== "ADMIN" && user.role !== "MANAGER") {
                    setAccess("denied");
                    return;
                }
                setStaffName(`${user.first_name || user.username}`);
                setAccess("allowed");
            })
            .catch((error) => {
                if (!active) return;
                if (error.response?.status === 401) {
                    navigate(`/account?next=${encodeURIComponent("/admin")}`, { replace: true });
                    return;
                }
                setPageError(getErrorMessage(error));
                setAccess("error");
            });

        return () => {
            active = false;
        };
    }, [navigate]);

    const loadRooms = useCallback(async () => {
        try {
            const response = await getManagedRooms({ page });
            const results = Array.isArray(response) ? response : response.results || [];
            setRooms(results);
            setCount(Array.isArray(response) ? response.length : response.count || 0);
            setHasNext(Boolean(response.next));
            setHasPrevious(Boolean(response.previous));
            setPageError("");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        if (access !== "allowed") return undefined;

        let active = true;
        getManagedRooms({ page })
            .then((response) => {
                if (!active) return;
                const results = Array.isArray(response) ? response : response.results || [];
                setRooms(results);
                setCount(Array.isArray(response) ? response.length : response.count || 0);
                setHasNext(Boolean(response.next));
                setHasPrevious(Boolean(response.previous));
                setPageError("");
                setLoading(false);
            })
            .catch((error) => {
                if (!active) return;
                setPageError(getErrorMessage(error));
                setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [access, page]);

    const visibleRooms = rooms.filter((room) => {
        const term = query.trim().toLowerCase();
        return !term
            || String(room.number).includes(term)
            || room.room_type.toLowerCase().includes(term)
            || String(room.description || "").toLowerCase().includes(term);
    });

    const beginCreate = () => {
        setEditingId(null);
        setEditorOpen(true);
        setForm({ ...EMPTY_FORM });
        setFormError("");
        setNotice("");
    };

    const beginEdit = (room) => {
        setEditingId(room.id);
        setEditorOpen(true);
        setForm(roomToForm(room));
        setFormError("");
        setNotice("");
        document.querySelector(".admin-editor")?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    const closeEditor = () => {
        setEditingId(null);
        setEditorOpen(false);
        setForm({ ...EMPTY_FORM });
        setFormError("");
    };

    const updateForm = (event) => {
        const { name, value, checked, type } = event.target;
        setForm((current) => ({
            ...current,
            [name]: type === "checkbox" ? checked : value,
        }));
        setFormError("");
    };

    const submitForm = async (event) => {
        event.preventDefault();
        setSaving(true);
        setFormError("");
        setNotice("");

        const payload = {
            ...form,
            number: Number(form.number),
            price_per_night: Number(form.price_per_night),
            discount_price_per_night: form.discount_price_per_night === ""
                ? null
                : Number(form.discount_price_per_night),
            capacity: Number(form.capacity),
        };

        try {
            if (editingId) {
                await updateRoom(editingId, payload);
                setNotice("Room changes saved.");
            } else {
                await createRoom(payload);
                setNotice("Room added to your inventory.");
            }
            closeEditor();
            setLoading(true);
            await loadRooms();
        } catch (error) {
            setFormError(getErrorMessage(error));
        } finally {
            setSaving(false);
        }
    };

    const toggleRoom = async (room) => {
        setNotice("");
        setPageError("");
        try {
            await updateRoom(room.id, { is_active: !room.is_active });
            setNotice(`Room ${room.number} ${room.is_active ? "taken offline" : "made available"}.`);
            setLoading(true);
            await loadRooms();
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    const removeRoom = async (room) => {
        if (!window.confirm(`Permanently delete room ${room.number}? This cannot be undone.`)) {
            return;
        }

        setNotice("");
        setPageError("");
        try {
            await deleteRoom(room.id);
            setNotice(`Room ${room.number} was deleted.`);
            if (rooms.length === 1 && page > 1) {
                setLoading(true);
                setPage((current) => current - 1);
            } else {
                setLoading(true);
                await loadRooms();
            }
        } catch (error) {
            setPageError(getErrorMessage(error));
        }
    };

    if (access === "checking") {
        return <main className="admin-state"><span className="admin-spinner" /><p>Verifying staff access...</p></main>;
    }

    if (access === "denied") {
        return (
            <main className="admin-state">
                <div className="admin-state-icon"><CircleAlert /></div>
                <span className="admin-eyebrow">STAFF ACCESS ONLY</span>
                <h1>This area is for LuxeHub staff.</h1>
                <p>Your account does not have permission to manage room inventory.</p>
                <Link to="/rooms" className="admin-secondary-button"><ArrowLeft size={16} /> Return to rooms</Link>
            </main>
        );
    }

    if (access === "error") {
        return (
            <main className="admin-state">
                <div className="admin-state-icon"><CircleAlert /></div>
                <span className="admin-eyebrow">ADMIN CONSOLE</span>
                <h1>Could not verify access.</h1>
                <p>{pageError}</p>
                <Link to="/account" className="admin-secondary-button"><ArrowLeft size={16} /> Sign in again</Link>
            </main>
        );
    }

    return (
        <main className="admin-page">
            <div className="admin-shell">
                <div className="admin-topline">
                    <Link to="/" className="admin-brand"><span>L</span> LUXEHUB <small>STAFF</small></Link>
                    <Link to="/rooms" className="admin-exit-link"><ArrowLeft size={15} /> View guest site</Link>
                </div>

                <header className="admin-heading">
                    <div>
                        <span className="admin-eyebrow">PROPERTY MANAGEMENT</span>
                        <h1>Room <em>inventory</em></h1>
                        <p>Welcome back, {staffName}. Manage every room in your collection.</p>
                    </div>
                    <button className="admin-primary-button" type="button" onClick={beginCreate}>
                        <Plus size={17} /> Add a room
                    </button>
                </header>

                <section className="admin-overview" aria-label="Inventory overview">
                    <div className="admin-stat-icon"><BedDouble size={20} /></div>
                    <div><span>ROOMS IN COLLECTION</span><strong>{count}</strong></div>
                    <div className="admin-stat-divider" />
                    <div><span>ACTIVE ON THIS PAGE</span><strong>{rooms.filter((room) => room.is_active).length}</strong></div>
                    <div className="admin-stat-note"><Check size={15} /> Inventory syncs with the guest site</div>
                </section>

                {notice && <div className="admin-notice" role="status"><Check size={16} /> {notice}</div>}
                {pageError && <div className="admin-alert" role="alert"><CircleAlert size={17} /> <span>{pageError}</span></div>}

                {editorOpen && (
                    <section className="admin-editor" aria-labelledby="editor-heading">
                        <div className="admin-editor-heading">
                            <div>
                                <span className="admin-eyebrow">{editingId ? "UPDATE YOUR COLLECTION" : "GROW YOUR COLLECTION"}</span>
                                <h2 id="editor-heading">{editingId ? "Edit room details" : "Add a new room"}</h2>
                            </div>
                            <button className="admin-close-button" type="button" onClick={closeEditor} aria-label="Close room editor"><X size={19} /></button>
                        </div>

                        <form className="admin-room-form" onSubmit={submitForm}>
                            <label>
                                Room category
                                <select name="room_type" value={form.room_type} onChange={updateForm} required>
                                    <option value="SINGLE">Single</option>
                                    <option value="DOUBLE">Double</option>
                                    <option value="DELUXE">Deluxe</option>
                                    <option value="SUITE">Suite</option>
                                </select>
                            </label>
                            <label>
                                Room number
                                <input name="number" type="number" min="1" value={form.number} onChange={updateForm} required />
                            </label>
                            <label>
                                Guests
                                <input name="capacity" type="number" min="1" max="10" value={form.capacity} onChange={updateForm} required />
                            </label>
                            <label>
                                Nightly rate ($)
                                <input name="price_per_night" type="number" min="0.01" step="0.01" value={form.price_per_night} onChange={updateForm} required />
                            </label>
                            <label>
                                Offer rate ($) <small>Optional</small>
                                <input name="discount_price_per_night" type="number" min="0.01" step="0.01" value={form.discount_price_per_night} onChange={updateForm} />
                            </label>
                            <label className="admin-description-field">
                                Description
                                <textarea name="description" rows="4" value={form.description} onChange={updateForm} required />
                            </label>
                            <label className="admin-active-toggle">
                                <input name="is_active" type="checkbox" checked={form.is_active} onChange={updateForm} />
                                <span><strong>Available to guests</strong><small>Active rooms appear in the public room collection.</small></span>
                            </label>

                            {formError && <div className="admin-alert admin-form-alert" role="alert"><CircleAlert size={17} /><span>{formError}</span></div>}

                            <div className="admin-form-actions">
                                <button className="admin-secondary-button" type="button" onClick={closeEditor}>Cancel</button>
                                <button className="admin-primary-button" type="submit" disabled={saving}>
                                    {saving ? "Saving..." : editingId ? "Save changes" : "Add room"}
                                    {!saving && <ArrowRight size={16} />}
                                </button>
                            </div>
                        </form>
                    </section>
                )}

                <section className="admin-inventory">
                    <div className="admin-list-heading">
                        <div>
                            <span className="admin-eyebrow">YOUR PROPERTY</span>
                            <h2>All rooms <span>{count}</span></h2>
                        </div>
                        <label className="admin-search">
                            <Search size={16} />
                            <input
                                type="search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Search this page"
                                aria-label="Search current room page"
                            />
                        </label>
                    </div>

                    {loading && <div className="admin-loading"><span className="admin-spinner" /> Loading room inventory...</div>}

                    {!loading && visibleRooms.length === 0 && (
                        <div className="admin-empty">
                            <DoorOpen size={25} />
                            <h3>{rooms.length ? "No rooms match your search." : "Your inventory is waiting."}</h3>
                            <p>{rooms.length ? "Try another room number or category." : "Add your first room to begin building your collection."}</p>
                            {!rooms.length && <button className="admin-primary-button" type="button" onClick={beginCreate}><Plus size={16} /> Add a room</button>}
                        </div>
                    )}

                    {!loading && visibleRooms.length > 0 && (
                        <div className="admin-room-list">
                            {visibleRooms.map((room) => (
                                <article className={`admin-room-row ${room.is_active ? "" : "inactive"}`} key={room.id}>
                                    <div className="admin-room-symbol"><BedDouble size={19} /></div>
                                    <div className="admin-room-identity">
                                        <div className="admin-room-title">
                                            <h3>{room.room_type} <span>·</span> Room {room.number}</h3>
                                            <span className={`admin-status-pill ${room.is_active ? "active" : "inactive"}`}>
                                                {room.is_active ? "Available" : "Hidden"}
                                            </span>
                                        </div>
                                        <p>{room.description || "No room description added."}</p>
                                        <div className="admin-room-meta">
                                            <span>{room.capacity} {room.capacity === 1 ? "guest" : "guests"}</span>
                                            <span>{formatCurrency(room.discount_price_per_night || room.price_per_night)} / night</span>
                                            {room.images?.length > 0 && <span>{room.images.length} {room.images.length === 1 ? "photo" : "photos"}</span>}
                                        </div>
                                    </div>
                                    <div className="admin-row-actions">
                                        <button type="button" onClick={() => toggleRoom(room)} aria-label={`${room.is_active ? "Hide" : "Publish"} room ${room.number}`} title={room.is_active ? "Hide room" : "Make available"}>
                                            {room.is_active ? <DoorOpen size={17} /> : <Check size={17} />}
                                        </button>
                                        <button type="button" onClick={() => beginEdit(room)} aria-label={`Edit room ${room.number}`} title="Edit room"><Edit3 size={17} /></button>
                                        <button className="danger" type="button" onClick={() => removeRoom(room)} aria-label={`Delete room ${room.number}`} title="Delete room"><Trash2 size={17} /></button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}

                    {!loading && count > 0 && (
                        <div className="admin-pagination">
                            <span>Page {page} · {count} rooms in total</span>
                            <div>
                                <button type="button" disabled={!hasPrevious} onClick={() => { setLoading(true); setPage((current) => Math.max(1, current - 1)); }} aria-label="Previous page"><ChevronLeft size={17} /></button>
                                <button type="button" disabled={!hasNext} onClick={() => { setLoading(true); setPage((current) => current + 1); }} aria-label="Next page"><ChevronRight size={17} /></button>
                            </div>
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}
