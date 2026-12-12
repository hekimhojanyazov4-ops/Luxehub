
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
    Activity,
    BedDouble,
    Bell,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    CircleDollarSign,
    Download,
    LayoutDashboard,
    Menu,
    MessageSquareText,
    Moon,
    Newspaper,
    Pencil,
    Plus,
    Search,
    ShieldCheck,
    Star,
    Sun,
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

/* =========================================================
   CONSTANTS
========================================================= */

const EMPTY_ROOM = {
    room_type: "SINGLE",
    number: "",
    description: "",
    price_per_night: "",
    discount_price_per_night: "",
    capacity: "1",
    is_active: true,
};

const ADMIN_PAGE_SIZE = 12;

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

const STATUS_COLORS = {
    PENDING: "#a88754",
    CONFIRMED: "#66836a",
    CANCELLED: "#b45b55",
    COMPLETED: "#25241f",
};
const CHART_PERIODS = [7, 30];

const SECTION_LOADERS = {
    rooms: getManagedRooms,
    users: getAdminUsers,
    reservations: getAdminReservations,
    payments: getAdminPayments,
    reviews: getAdminReviews,
    newsletter: getAdminNewsletter,
    messages: getAdminMessages,
};

const SECTION_DELETERS = {
    users: bulkDeleteAdminUsers,
    rooms: bulkDeleteRooms,
    reservations: bulkDeleteReservations,
    payments: bulkDeletePayments,
    reviews: bulkDeleteReviews,
    newsletter: bulkDeleteNewsletter,
    messages: bulkDeleteMessages,
};

const SECTION_LABELS = {
    users: "users",
    rooms: "rooms",
    reservations: "reservations",
    payments: "payments",
    reviews: "reviews",
    newsletter: "newsletter subscriptions",
    messages: "messages",
};

/* =========================================================
   HELPERS
========================================================= */

function getErrorMessage(error) {
    const data = error?.response?.data;

    if (typeof data === "string") {
        return data;
    }

    if (data?.detail) {
        return data.detail;
    }

    if (data?.message) {
        return data.message;
    }

    if (data && typeof data === "object") {
        return Object.entries(data)
            .map(([key, value]) => {
                const message = Array.isArray(value)
                    ? value.join(" ")
                    : typeof value === "object"
                      ? JSON.stringify(value)
                      : String(value);

                return `${key.replaceAll("_", " ")}: ${message}`;
            })
            .join(" ");
    }

    return error?.message || "Unable to complete this request.";
}

function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);
}

function formatCompactCurrency(value) {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        notation: "compact",
        maximumFractionDigits: 1,
    }).format(Number(value) || 0);
}

function formatChartDate(value, includeYear = false) {
    const date = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return String(value);

    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        ...(includeYear ? { year: "numeric" } : {}),
        timeZone: "UTC",
    }).format(date);
}

function buildDailySeries(rows, days) {
    const totalsByDate = new Map(
        (Array.isArray(rows) ? rows : []).map((row) => [
            String(row.date),
            Number(row.value ?? row.total) || 0,
        ]),
    );
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    return Array.from({ length: days }, (_, index) => {
        const date = new Date(today);
        date.setUTCDate(today.getUTCDate() - days + index + 1);
        const dateKey = date.toISOString().slice(0, 10);

        return {
            date: dateKey,
            value: totalsByDate.get(dateKey) || 0,
        };
    });
}

function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "-";

    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(date);
}

function getMediaUrl(path) {
    if (!path) return "";

    if (/^https?:\/\//i.test(path)) {
        return path;
    }

    const serverUrl = BASE_URL.replace(/\/api\/?$/, "");

    return new URL(path, `${serverUrl}/`).href;
}

function resultsFrom(response) {
    if (Array.isArray(response)) {
        return response;
    }

    if (Array.isArray(response?.results)) {
        return response.results;
    }

    return [];
}

async function fetchSectionRows(section, page = 1) {
    const loader = SECTION_LOADERS[section];

    if (!loader) {
        return { rows: [], count: 0, next: false, previous: false };
    }

    const response = await loader({ page });
    const rows = resultsFrom(response);

    return {
        rows,
        count: Array.isArray(response)
            ? rows.length
            : Number(response?.count) || rows.length,
        next: Boolean(response?.next),
        previous: Boolean(response?.previous),
    };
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
    if (!rows?.length) {
        return false;
    }

    const headers = Object.keys(rows[0]);

    const escapeCsv = (value) => {
        const normalized =
            value === null || value === undefined
                ? ""
                : typeof value === "object"
                  ? JSON.stringify(value)
                  : String(value);

        return `"${normalized.replaceAll('"', '""')}"`;
    };

    const csv = [
        headers.map(escapeCsv).join(","),
        ...rows.map((row) =>
            headers.map((header) => escapeCsv(row[header])).join(","),
        ),
    ].join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    return true;
}

function StatusPill({ value }) {
    const normalized = String(value ?? "unknown")
        .toLowerCase()
        .replaceAll(" ", "-");

    return (
        <span className={`admin-status admin-status-${normalized}`}>
            {value}
        </span>
    );
}

/* =========================================================
   MAIN ADMIN COMPONENT
========================================================= */

export default function Admin({ theme, onThemeChange }) {
    const navigate = useNavigate();
    const reduceMotion = useReducedMotion();

    const fileInputRef = useRef(null);

    /* ---------------- ACCESS ---------------- */

    const [access, setAccess] = useState("checking");
    const [staffName, setStaffName] = useState("");

    /* ---------------- NAVIGATION ---------------- */

    const [activeSection, setActiveSection] = useState("dashboard");
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [listPage, setListPage] = useState(1);
    const [listPageData, setListPageData] = useState({
        count: 0,
        next: false,
        previous: false,
    });

    /* ---------------- NOTIFICATIONS ---------------- */

    const [notice, setNotice] = useState("");
    const [pageError, setPageError] = useState("");

    /* ---------------- DASHBOARD ---------------- */

    const [dashboard, setDashboard] = useState(null);
    const [loadingDashboard, setLoadingDashboard] = useState(true);
    const [chartPeriod, setChartPeriod] = useState(30);
    const revenueChartData = useMemo(
        () => buildDailySeries(dashboard?.daily_revenue, chartPeriod),
        [dashboard?.daily_revenue, chartPeriod],
    );
    const customerChartData = useMemo(
        () => buildDailySeries(dashboard?.customer_growth, chartPeriod),
        [dashboard?.customer_growth, chartPeriod],
    );
    const reservationStatusData = dashboard?.reservations_by_status || [];
    const totalStatusReservations = reservationStatusData.reduce(
        (total, entry) => total + Number(entry.count || 0),
        0,
    );

    /* ---------------- DATA ---------------- */

    const [rooms, setRooms] = useState([]);
    const [users, setUsers] = useState([]);
    const [reservations, setReservations] = useState([]);
    const [payments, setPayments] = useState([]);
    const [reviews, setReviews] = useState([]);
    const [subscribers, setSubscribers] = useState([]);
    const [messages, setMessages] = useState([]);

    const [listLoading, setListLoading] = useState(false);

    /* ---------------- TABLE ---------------- */

    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState([]);

    /* ---------------- OPERATIONS ---------------- */

    const [busyAction, setBusyAction] = useState(false);

    /* ---------------- ROOM EDITOR ---------------- */

    const [editorOpen, setEditorOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [roomForm, setRoomForm] = useState(EMPTY_ROOM);
    const [saving, setSaving] = useState(false);
    const [roomImages, setRoomImages] = useState([]);

    /* =====================================================
       SHARED STATE SETTERS
    ===================================================== */

    const sectionSetters = useMemo(
        () => ({
            setRooms,
            setUsers,
            setReservations,
            setPayments,
            setReviews,
            setSubscribers,
            setMessages,
        }),
        [],
    );

    /* =====================================================
       ACCESS VERIFICATION
    ===================================================== */

    useEffect(() => {
        let active = true;

        const verifyAccess = async () => {
            if (!localStorage.getItem("access")) {
                navigate(`/account?next=${encodeURIComponent("/admin")}`, {
                    replace: true,
                });
                return;
            }

            try {
                const user = await me();

                if (!active) return;

                if (!["ADMIN", "MANAGER"].includes(user.role)) {
                    setAccess("denied");
                    return;
                }

                setStaffName(
                    user.first_name || user.username || "Administrator",
                );

                setAccess("allowed");
            } catch (error) {
                if (!active) return;

                if (error.response?.status === 401) {
                    navigate(`/account?next=${encodeURIComponent("/admin")}`, {
                        replace: true,
                    });
                } else {
                    setPageError(getErrorMessage(error));
                    setAccess("error");
                }
            }
        };

        verifyAccess();

        return () => {
            active = false;
        };
    }, [navigate]);

    /* =====================================================
       LOAD DASHBOARD
    ===================================================== */

    const loadDashboard = useCallback(async () => {
        setLoadingDashboard(true);

        try {
            const data = await getAdminDashboard();

            setDashboard(data);
            setPageError("");

            return data;
        } catch (error) {
            setPageError(getErrorMessage(error));
            throw error;
        } finally {
            setLoadingDashboard(false);
        }
    }, []);

    useEffect(() => {
        if (access !== "allowed" || activeSection !== "dashboard") {
            return undefined;
        }

        let active = true;

        const fetchDashboard = async () => {
            setLoadingDashboard(true);

            try {
                const data = await getAdminDashboard();

                if (!active) return;

                setDashboard(data);
                setPageError("");
            } catch (error) {
                if (active) {
                    setPageError(getErrorMessage(error));
                }
            } finally {
                if (active) {
                    setLoadingDashboard(false);
                }
            }
        };

        fetchDashboard();

        return () => {
            active = false;
        };
    }, [access, activeSection]);

    /* =====================================================
       LOAD MANAGEMENT SECTION
    ===================================================== */

    const loadSection = useCallback(
        async (section, requestedPage = listPage) => {
            if (!SECTION_LOADERS[section]) return [];

            setListLoading(true);

            try {
                let page = requestedPage;
                let pageData;

                try {
                    pageData = await fetchSectionRows(section, page);
                } catch (error) {
                    if (page === 1 || error.response?.status !== 404) {
                        throw error;
                    }

                    page -= 1;
                    pageData = await fetchSectionRows(section, page);
                }

                updateSectionRows(section, pageData.rows, sectionSetters);
                setListPage(page);
                setListPageData({
                    count: pageData.count,
                    next: pageData.next,
                    previous: pageData.previous,
                });

                setPageError("");

                return pageData.rows;
            } catch (error) {
                setPageError(getErrorMessage(error));
                throw error;
            } finally {
                setListLoading(false);
            }
        },
        [listPage, sectionSetters],
    );

    useEffect(() => {
        if (access !== "allowed" || activeSection === "dashboard") {
            return undefined;
        }

        let active = true;

        const fetchActiveSection = async () => {
            setListLoading(true);

            try {
                const pageData = await fetchSectionRows(
                    activeSection,
                    listPage,
                );

                if (!active) return;

                updateSectionRows(
                    activeSection,
                    pageData.rows,
                    sectionSetters,
                );
                setListPageData({
                    count: pageData.count,
                    next: pageData.next,
                    previous: pageData.previous,
                });

                setPageError("");
            } catch (error) {
                if (active) {
                    setPageError(getErrorMessage(error));
                }
            } finally {
                if (active) {
                    setListLoading(false);
                }
            }
        };

        fetchActiveSection();

        return () => {
            active = false;
        };
    }, [access, activeSection, listPage, sectionSetters]);

    /* =====================================================
       GET CURRENT SECTION DATA
    ===================================================== */

    const currentRows = useMemo(() => {
        const sections = {
            rooms,
            users,
            reservations,
            payments,
            reviews,
            newsletter: subscribers,
            messages,
        };

        return sections[activeSection] || [];
    }, [
        activeSection,
        rooms,
        users,
        reservations,
        payments,
        reviews,
        subscribers,
        messages,
    ]);

    /* =====================================================
       SEARCH
    ===================================================== */

    const visibleRows = useMemo(() => {
        const term = search.trim().toLowerCase();

        if (!term) return currentRows;

        return currentRows.filter((row) =>
            JSON.stringify(row).toLowerCase().includes(term),
        );
    }, [currentRows, search]);

    const totalListPages = Math.max(
        1,
        Math.ceil(listPageData.count / ADMIN_PAGE_SIZE),
    );

    /* =====================================================
       NAVIGATION
    ===================================================== */

    const chooseSection = (section) => {
        if (busyAction) return;

        setActiveSection(section);
        setListPage(1);
        setListPageData({ count: 0, next: false, previous: false });
        setSearch("");
        setSelected([]);
        setMobileMenuOpen(false);
        setNotice("");
        setPageError("");
        setEditorOpen(false);
    };

    const changeListPage = (nextPage) => {
        if (
            busyAction ||
            listLoading ||
            nextPage < 1 ||
            nextPage > totalListPages ||
            nextPage === listPage
        ) {
            return;
        }

        setSelected([]);
        setListPage(nextPage);
    };

    /* =====================================================
       SELECTION MANAGEMENT
    ===================================================== */

    const toggleSelected = useCallback((id) => {
        setSelected((current) => {
            if (current.includes(id)) {
                return current.filter((item) => item !== id);
            }

            return [...current, id];
        });
    }, []);

    const toggleVisibleRows = useCallback((rows) => {
        const rowIds = rows.map((row) => row.id);

        if (!rowIds.length) return;

        setSelected((current) => {
            const allSelected = rowIds.every((id) => current.includes(id));

            if (allSelected) {
                return current.filter((id) => !rowIds.includes(id));
            }

            return Array.from(new Set([...current, ...rowIds]));
        });
    }, []);

    const clearSelection = () => {
        setSelected([]);
    };

    /* =====================================================
       GENERIC BULK DELETE
    ===================================================== */

    const removeSelected = async (deleteRecords, label, warning = "") => {
        const ids = [...selected];

        if (!ids.length || busyAction) return;

        const detail =
            warning || `Permanently delete ${ids.length} selected ${label}?`;

        if (!window.confirm(detail)) return;

        setBusyAction(true);
        setPageError("");
        setNotice("");

        try {
            const result = await deleteRecords(ids);

            setSelected((current) => current.filter((id) => !ids.includes(id)));

            setNotice(
                result?.detail ||
                    `${ids.length} ${label}(s) deleted successfully.`,
            );

            await loadSection(activeSection);
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setBusyAction(false);
        }
    };

    /* =====================================================
       BULK USERS
    ===================================================== */

    const bulkUsers = async (operation) => {
        const ids = [...selected];

        if (!ids.length || busyAction) return;

        if (
            operation === "deactivate" &&
            !window.confirm("Deactivate the selected user accounts?")
        ) {
            return;
        }

        if (
            operation === "delete" &&
            !window.confirm(
                `Permanently delete ${ids.length} selected users? Users with reservation history may not be deletable.`,
            )
        ) {
            return;
        }

        setBusyAction(true);
        setPageError("");
        setNotice("");

        try {
            const result =
                operation === "delete"
                    ? await bulkDeleteAdminUsers(ids)
                    : await bulkUpdateAdminUsers({
                          ids,
                          operation,
                      });

            setSelected((current) => current.filter((id) => !ids.includes(id)));

            setNotice(result?.detail || "User accounts updated successfully.");

            await loadSection("users");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setBusyAction(false);
        }
    };

    /* =====================================================
       BULK ROOMS
    ===================================================== */

    const bulkRooms = async (operation) => {
        const ids = [...selected];

        if (!ids.length || busyAction) return;

        if (
            operation === "delete" &&
            !window.confirm(
                `Permanently delete ${ids.length} rooms and their related records? This action may also remove associated reservations, payments, reviews, favourites and images depending on your backend deletion rules.`,
            )
        ) {
            return;
        }

        setBusyAction(true);
        setPageError("");
        setNotice("");

        try {
            if (operation === "delete") {
                const result = await bulkDeleteRooms(ids);

                setNotice(result?.detail || "Selected rooms deleted.");
            } else {
                for (const id of ids) {
                    await updateRoom(id, {
                        is_active: operation === "activate",
                    });
                }

                setNotice("Selected rooms updated successfully.");
            }

            setSelected((current) => current.filter((id) => !ids.includes(id)));

            await loadSection("rooms");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setBusyAction(false);
        }
    };

    /* =====================================================
       BULK RESERVATIONS
    ===================================================== */

    const bulkReservations = async (status) => {
        const ids = [...selected];

        if (!ids.length || busyAction) return;

        if (
            !window.confirm(
                `Change the status of ${ids.length} selected reservations to ${status}?`,
            )
        ) {
            return;
        }

        setBusyAction(true);
        setPageError("");
        setNotice("");

        try {
            const results = await Promise.allSettled(
                ids.map((id) => setReservationStatus(id, status)),
            );

            const failed = results.filter(
                (result) => result.status === "rejected",
            );

            if (failed.length) {
                throw new Error(
                    `${failed.length} of ${ids.length} reservations could not be updated.`,
                );
            }

            setSelected([]);

            setNotice(`${ids.length} reservations updated successfully.`);

            await loadSection("reservations");
        } catch (error) {
            setPageError(getErrorMessage(error));
            await loadSection("reservations").catch(() => {});
        } finally {
            setBusyAction(false);
        }
    };

    /* =====================================================
       BULK NEWSLETTER
    ===================================================== */

    const bulkNewsletter = async (isActive) => {
        const ids = [...selected];

        if (!ids.length || busyAction) return;

        setBusyAction(true);
        setPageError("");
        setNotice("");

        try {
            const results = await Promise.allSettled(
                ids.map((id) =>
                    updateNewsletterSubscriber(id, {
                        is_active: isActive,
                    }),
                ),
            );

            const failed = results.filter(
                (result) => result.status === "rejected",
            );

            if (failed.length) {
                throw new Error(
                    `${failed.length} newsletter subscriptions could not be updated.`,
                );
            }

            setSelected([]);

            setNotice("Newsletter subscriptions updated.");

            await loadSection("newsletter");
        } catch (error) {
            setPageError(getErrorMessage(error));
            await loadSection("newsletter").catch(() => {});
        } finally {
            setBusyAction(false);
        }
    };

    /* =====================================================
       RESERVATION STATUS
    ===================================================== */

    const changeReservationStatus = async (reservation, status) => {
        if (busyAction) return;

        setBusyAction(true);
        setPageError("");

        try {
            await setReservationStatus(reservation.id, status);

            setNotice(
                `Reservation ${String(reservation.id).slice(0, 8)} updated.`,
            );

            await loadSection("reservations");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setBusyAction(false);
        }
    };

    /* =====================================================
       ROOM EDITOR
    ===================================================== */

    const beginCreateRoom = () => {
        setEditingId(null);
        setRoomForm({ ...EMPTY_ROOM });
        setRoomImages([]);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }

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

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }

        setEditorOpen(true);
    };

    const saveRoom = async (event) => {
        event.preventDefault();

        if (saving) return;

        setSaving(true);
        setPageError("");
        setNotice("");

        // Capture files before awaiting API requests.
        const pendingImages = Array.from(fileInputRef.current?.files || []);

        try {
            const payload = {
                ...roomForm,
                number: Number(roomForm.number),
                capacity: Number(roomForm.capacity),
                price_per_night: Number(roomForm.price_per_night),
                discount_price_per_night:
                    roomForm.discount_price_per_night === ""
                        ? null
                        : Number(roomForm.discount_price_per_night),
            };

            const savedRoom = editingId
                ? await updateRoom(editingId, payload)
                : await createRoom(payload);

            for (let index = 0; index < pendingImages.length; index += 1) {
                await uploadRoomImage(
                    savedRoom.id,
                    pendingImages[index],
                    index === 0 && roomImages.length === 0,
                );
            }

            setEditorOpen(false);
            setEditingId(null);
            setRoomForm({ ...EMPTY_ROOM });
            setRoomImages([]);

            setNotice(
                editingId
                    ? "Room changes saved successfully."
                    : "Room added to inventory successfully.",
            );

            await loadSection("rooms");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setSaving(false);
        }
    };

    /* =====================================================
       DELETE SINGLE ROOM
    ===================================================== */

    const removeRoom = async (room) => {
        if (busyAction) return;

        if (!window.confirm(`Permanently delete room ${room.number}?`)) {
            return;
        }

        setBusyAction(true);
        setPageError("");

        try {
            await deleteRoom(room.id);

            setSelected((current) => current.filter((id) => id !== room.id));

            setNotice(`Room ${room.number} deleted successfully.`);

            await loadSection("rooms");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setBusyAction(false);
        }
    };

    /* =====================================================
       DELETE ROOM IMAGE
    ===================================================== */

    const removeRoomImage = async (image) => {
        if (busyAction) return;

        if (!window.confirm("Delete this room image?")) {
            return;
        }

        setBusyAction(true);

        try {
            await deleteRoomImage(image.id);

            setRoomImages((current) =>
                current.filter((item) => item.id !== image.id),
            );

            setNotice("Room image deleted successfully.");

            await loadSection("rooms");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setBusyAction(false);
        }
    };

    /* =====================================================
       DELETE SINGLE REVIEW
    ===================================================== */

    const removeReview = async (review) => {
        if (busyAction) return;

        if (!window.confirm("Delete this customer review?")) {
            return;
        }

        setBusyAction(true);

        try {
            await deleteReview(review.id);

            setSelected((current) => current.filter((id) => id !== review.id));

            setNotice("Review deleted successfully.");

            await loadSection("reviews");
        } catch (error) {
            setPageError(getErrorMessage(error));
        } finally {
            setBusyAction(false);
        }
    };

    /* =====================================================
       EXPORT
    ===================================================== */

    const exportCurrent = () => {
        const rows = visibleRows;

        if (!rows.length) {
            setNotice("There are no records to export.");
            return;
        }

        const success = exportCsv(`luxehub-${activeSection}.csv`, rows);

        if (success) {
            setNotice("CSV exported successfully.");
        }
    };

    /* =====================================================
       ACCESS STATES
    ===================================================== */

    if (access === "checking") {
        return (
            <main className="admin-loading-state">
                <span className="admin-spinner" />
                <p>Verifying staff access...</p>
            </main>
        );
    }

    if (access === "denied") {
        return (
            <main className="admin-loading-state">
                <ShieldCheck size={30} />
                <h1>Staff access required</h1>

                <Link className="admin-secondary-button" to="/rooms">
                    <ChevronLeft size={16} />
                    Return to guest site
                </Link>
            </main>
        );
    }

    if (access === "error") {
        return (
            <main className="admin-loading-state">
                <h1>Could not verify access</h1>
                <p>{pageError}</p>

                <Link to="/rooms" className="admin-secondary-button">
                    Return to guest site
                </Link>
            </main>
        );
    }

    /* =====================================================
       DASHBOARD STATISTICS
    ===================================================== */

    const statistics = dashboard?.statistics || {};

    const statCards = [
        [
            "Total revenue",
            formatCurrency(statistics.total_revenue),
            CircleDollarSign,
        ],
        ["Total users", statistics.total_users || 0, Users],
        ["Reservations", statistics.total_reservations || 0, CalendarDays],
        ["Rooms", statistics.total_rooms || 0, BedDouble],
        ["Available rooms", statistics.available_rooms || 0, Activity],
        ["Occupied rooms", statistics.occupied_rooms || 0, BedDouble],
        ["Pending", statistics.pending_reservations || 0, Bell],
        ["Cancelled", statistics.cancelled_reservations || 0, X],
    ];

    /* =====================================================
       RENDER
    ===================================================== */

    return (
        <main
            className={`admin-page ${
                sidebarCollapsed ? "sidebar-collapsed" : ""
            }`}
        >
            {/* MOBILE BACKDROP */}

            {mobileMenuOpen && (
                <button
                    className="admin-mobile-backdrop"
                    aria-label="Close menu"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            {/* SIDEBAR */}

            <aside
                className={`admin-sidebar ${
                    mobileMenuOpen ? "mobile-open" : ""
                }`}
            >
                <div className="admin-sidebar-brand">
                    <div className="admin-brand-mark">L</div>

                    <div>
                        <strong>LUXEHUB</strong>
                        <span>PROPERTY</span>
                    </div>

                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(false)}
                        className="admin-mobile-close"
                        aria-label="Close navigation"
                    >
                        <X size={18} />
                    </button>
                </div>

                <nav className="admin-navigation" aria-label="Admin navigation">
                    {NAVIGATION.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            type="button"
                            className={activeSection === id ? "active" : ""}
                            onClick={() => chooseSection(id)}
                            title={label}
                            aria-current={
                                activeSection === id ? "page" : undefined
                            }
                        >
                            <Icon size={18} />
                            <span>{label}</span>
                        </button>
                    ))}
                </nav>

                <div className="admin-sidebar-footer">
                    <button
                        type="button"
                        onClick={() => setSidebarCollapsed((value) => !value)}
                        className="admin-collapse"
                        title="Collapse sidebar"
                        aria-label="Toggle sidebar"
                    >
                        <ChevronLeft size={17} />
                    </button>

                    <Link to="/rooms">
                        <BedDouble size={17} />
                        <span>Guest site</span>
                    </Link>
                </div>
            </aside>

            {/* MAIN WORKSPACE */}

            <section className="admin-workspace">
                {/* HEADER */}

                <header className="admin-header">
                    <button
                        type="button"
                        className="admin-mobile-menu"
                        onClick={() => setMobileMenuOpen(true)}
                        aria-label="Open navigation"
                    >
                        <Menu size={20} />
                    </button>

                    <div>
                        <span>PROPERTY MANAGEMENT</span>
                        <strong>{staffName || "Staff"}</strong>
                    </div>

                    <button
                        type="button"
                        className="admin-header-icon admin-theme-toggle"
                        onClick={() =>
                            onThemeChange(theme === "dark" ? "light" : "dark")
                        }
                        aria-label={`Switch to ${
                            theme === "dark" ? "light" : "dark"
                        } mode`}
                        aria-pressed={theme === "dark"}
                        title={`Switch to ${
                            theme === "dark" ? "light" : "dark"
                        } mode`}
                    >
                        {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                    </button>

                    <button
                        type="button"
                        className="admin-header-icon"
                        title="Notifications"
                        aria-label="Notifications"
                    >
                        <Bell size={18} />
                        <span />
                    </button>
                </header>

                {/* CONTENT */}

                <div className="admin-content">
                    {/* SUCCESS MESSAGE */}

                    <AnimatePresence>
                        {notice && (
                            <motion.div
                                className="admin-toast"
                                role="status"
                                initial={
                                    reduceMotion ? false : { opacity: 0, y: -8 }
                                }
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                            >
                                {notice}

                                <button
                                    type="button"
                                    onClick={() => setNotice("")}
                                    aria-label="Dismiss notification"
                                >
                                    <X size={15} />
                                </button>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* ERROR MESSAGE */}

                    {pageError && (
                        <div className="admin-alert" role="alert">
                            {pageError}

                            <button
                                type="button"
                                onClick={() => setPageError("")}
                                aria-label="Dismiss error"
                            >
                                <X size={15} />
                            </button>
                        </div>
                    )}

                    {/* =================================================
                       DASHBOARD
                    ================================================= */}

                    {activeSection === "dashboard" && (
                        <>
                            <div className="admin-page-heading">
                                <div>
                                    <span>OVERVIEW</span>
                                    <h1>Good evening, {staffName}.</h1>
                                </div>

                                <div className="admin-heading-actions">
                                    <button
                                        type="button"
                                        disabled={loadingDashboard}
                                        onClick={() =>
                                            loadDashboard().catch(() => {})
                                        }
                                    >
                                        {loadingDashboard
                                            ? "Refreshing..."
                                            : "Refresh"}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={exportCurrent}
                                    >
                                        <Download size={15} />
                                        Export
                                    </button>
                                </div>
                            </div>

                            {loadingDashboard ? (
                                <div className="admin-skeleton-grid">
                                    {[1, 2, 3, 4].map((item) => (
                                        <div key={item} />
                                    ))}
                                </div>
                            ) : (
                                <>
                                    {/* STATISTICS */}

                                    <div className="admin-stat-grid">
                                        {statCards.map(
                                            ([label, value, Icon]) => (
                                                <article
                                                    className="admin-stat-card"
                                                    key={label}
                                                >
                                                    <div className="admin-stat-top">
                                                        <span>{label}</span>
                                                        <Icon size={17} />
                                                    </div>

                                                    <strong>{value}</strong>

                                                    {label ===
                                                        "Total revenue" && (
                                                        <small
                                                            className={
                                                                Number(
                                                                    statistics.revenue_growth,
                                                                ) >= 0
                                                                    ? "positive"
                                                                    : "negative"
                                                            }
                                                        >
                                                            {Number(
                                                                statistics.revenue_growth,
                                                            ) >= 0
                                                                ? "+"
                                                                : ""}
                                                            {statistics.revenue_growth ??
                                                                0}
                                                            % this month
                                                        </small>
                                                    )}
                                                </article>
                                            ),
                                        )}
                                    </div>

                                    {/* CHARTS */}

                                    <div className="admin-chart-toolbar">
                                        <p>
                                            Daily revenue and new customers
                                        </p>
                                        <div
                                            className="admin-chart-period"
                                            role="group"
                                            aria-label="Daily chart date range"
                                        >
                                            {CHART_PERIODS.map((period) => (
                                                <button
                                                    type="button"
                                                    key={period}
                                                    aria-pressed={
                                                        chartPeriod === period
                                                    }
                                                    onClick={() =>
                                                        setChartPeriod(period)
                                                    }
                                                >
                                                    {period} days
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="admin-chart-grid">
                                        <article className="admin-chart-card wide">
                                            <div className="admin-card-heading">
                                                <div>
                                                    <span>PERFORMANCE</span>
                                                    <h2>Revenue analytics</h2>
                                                    <p className="admin-chart-description">
                                                        Paid revenue per day
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="admin-chart">
                                                <ResponsiveContainer
                                                    width="100%"
                                                    height="100%"
                                                >
                                                    <AreaChart
                                                        data={revenueChartData}
                                                        margin={{
                                                            top: 8,
                                                            right: 12,
                                                            left: 4,
                                                            bottom: 0,
                                                        }}
                                                    >
                                                        <defs>
                                                            <linearGradient
                                                                id="revenueFill"
                                                                x1="0"
                                                                y1="0"
                                                                x2="0"
                                                                y2="1"
                                                            >
                                                                <stop
                                                                    offset="0%"
                                                                    stopColor="#a88754"
                                                                    stopOpacity=".28"
                                                                />
                                                                <stop
                                                                    offset="100%"
                                                                    stopColor="#a88754"
                                                                    stopOpacity="0"
                                                                />
                                                            </linearGradient>
                                                        </defs>

                                                        <CartesianGrid
                                                            stroke="var(--admin-border)"
                                                            strokeDasharray="3 5"
                                                            vertical={false}
                                                        />

                                                        <XAxis
                                                            dataKey="date"
                                                            axisLine={false}
                                                            tickLine={false}
                                                            minTickGap={28}
                                                            interval="preserveStartEnd"
                                                            tick={{
                                                                fontSize: 10,
                                                                fill: "#858176",
                                                            }}
                                                            tickFormatter={formatChartDate}
                                                        />

                                                        <YAxis
                                                            width={70}
                                                            axisLine={false}
                                                            tickLine={false}
                                                            tick={{
                                                                fontSize: 10,
                                                                fill: "#858176",
                                                            }}
                                                            tickFormatter={formatCompactCurrency}
                                                        />

                                                        <Tooltip
                                                            labelFormatter={(value) =>
                                                                formatChartDate(
                                                                    value,
                                                                    true,
                                                                )
                                                            }
                                                            formatter={(value) => [
                                                                formatCurrency(value),
                                                                "Revenue",
                                                            ]}
                                                            cursor={{
                                                                strokeDasharray:
                                                                    "4 4",
                                                            }}
                                                            contentStyle={{
                                                                border: "1px solid var(--admin-border)",
                                                                borderRadius: 2,
                                                                boxShadow:
                                                                    "0 8px 24px rgba(37, 36, 31, .12)",
                                                                fontFamily:
                                                                    "DM Sans, sans-serif",
                                                                fontSize: 12,
                                                            }}
                                                        />

                                                        <Area
                                                            type="monotone"
                                                            dataKey="value"
                                                            stroke="#a88754"
                                                            fill="url(#revenueFill)"
                                                            strokeWidth={2.5}
                                                            dot={false}
                                                            activeDot={{
                                                                r: 5,
                                                                strokeWidth: 0,
                                                            }}
                                                            isAnimationActive={
                                                                false
                                                            }
                                                        />
                                                    </AreaChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </article>

                                        <article className="admin-chart-card">
                                            <div className="admin-card-heading">
                                                <div>
                                                    <span>GUESTS</span>
                                                    <h2>Customer growth</h2>
                                                    <p className="admin-chart-description">
                                                        New registrations per day
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="admin-chart">
                                                <ResponsiveContainer
                                                    width="100%"
                                                    height="100%"
                                                >
                                                    <BarChart
                                                        data={customerChartData}
                                                        margin={{
                                                            top: 8,
                                                            right: 8,
                                                            left: 0,
                                                            bottom: 0,
                                                        }}
                                                    >
                                                        <CartesianGrid
                                                            stroke="var(--admin-border)"
                                                            strokeDasharray="3 5"
                                                            vertical={false}
                                                        />

                                                        <XAxis
                                                            dataKey="date"
                                                            axisLine={false}
                                                            tickLine={false}
                                                            minTickGap={22}
                                                            interval="preserveStartEnd"
                                                            tick={{
                                                                fontSize: 9,
                                                                fill: "#858176",
                                                            }}
                                                            tickFormatter={formatChartDate}
                                                        />

                                                        <YAxis
                                                            width={34}
                                                            axisLine={false}
                                                            tickLine={false}
                                                            tick={{
                                                                fontSize: 10,
                                                                fill: "#858176",
                                                            }}
                                                            allowDecimals={
                                                                false
                                                            }
                                                        />

                                                        <Tooltip
                                                            labelFormatter={(value) =>
                                                                formatChartDate(
                                                                    value,
                                                                    true,
                                                                )
                                                            }
                                                            formatter={(value) => [
                                                                `${Number(value)} ${
                                                                    Number(value) ===
                                                                    1
                                                                        ? "customer"
                                                                        : "customers"
                                                                }`,
                                                                "New registrations",
                                                            ]}
                                                            cursor={{
                                                                fill: "rgba(168, 135, 84, .08)",
                                                            }}
                                                            contentStyle={{
                                                                border: "1px solid var(--admin-border)",
                                                                borderRadius: 2,
                                                                boxShadow:
                                                                    "0 8px 24px rgba(37, 36, 31, .12)",
                                                                fontFamily:
                                                                    "DM Sans, sans-serif",
                                                                fontSize: 12,
                                                            }}
                                                        />

                                                        <Bar
                                                            dataKey="value"
                                                            fill="#a88754"
                                                            maxBarSize={18}
                                                            radius={[
                                                                4, 4, 0, 0,
                                                            ]}
                                                            isAnimationActive={
                                                                false
                                                            }
                                                        />
                                                    </BarChart>
                                                </ResponsiveContainer>
                                            </div>
                                        </article>

                                        <article className="admin-chart-card">
                                            <div className="admin-card-heading">
                                                <div>
                                                    <span>RESERVATIONS</span>
                                                    <h2>Status distribution</h2>
                                                    <p className="admin-chart-description">
                                                        All reservations
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="admin-status-chart">
                                                {reservationStatusData.length ? (
                                                    <>
                                                        <div className="admin-status-donut">
                                                            <ResponsiveContainer
                                                                width="100%"
                                                                height="100%"
                                                            >
                                                                <PieChart>
                                                                    <Pie
                                                                        data={reservationStatusData}
                                                                        dataKey="count"
                                                                        nameKey="status"
                                                                        innerRadius="62%"
                                                                        outerRadius="84%"
                                                                        paddingAngle={2}
                                                                        stroke="#ffffff"
                                                                        strokeWidth={3}
                                                                        isAnimationActive={
                                                                            false
                                                                        }
                                                                    >
                                                                        {reservationStatusData.map(
                                                                            (
                                                                                entry,
                                                                            ) => (
                                                                                <Cell
                                                                                    key={
                                                                                        entry.status
                                                                                    }
                                                                                    fill={
                                                                                        STATUS_COLORS[
                                                                                            entry.status
                                                                                        ] ||
                                                                                        "#8b8790"
                                                                                    }
                                                                                />
                                                                            ),
                                                                        )}
                                                                    </Pie>
                                                                    <Tooltip
                                                                        formatter={(
                                                                            value,
                                                                        ) => [
                                                                            value,
                                                                            "Reservations",
                                                                        ]}
                                                                        contentStyle={{
                                                                            border: "1px solid var(--admin-border)",
                                                                            borderRadius: 2,
                                                                            boxShadow:
                                                                                "0 8px 24px rgba(37, 36, 31, .12)",
                                                                            fontFamily:
                                                                                "DM Sans, sans-serif",
                                                                            fontSize: 12,
                                                                        }}
                                                                    />
                                                                </PieChart>
                                                            </ResponsiveContainer>
                                                            <div className="admin-status-center">
                                                                <strong>
                                                                    {totalStatusReservations.toLocaleString(
                                                                        "en-US",
                                                                    )}
                                                                </strong>
                                                                <span>
                                                                    reservations
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <ul className="admin-status-legend">
                                                            {reservationStatusData.map(
                                                                (entry) => {
                                                                    const count =
                                                                        Number(
                                                                            entry.count,
                                                                        ) || 0;
                                                                    const percent =
                                                                        totalStatusReservations
                                                                            ? Math.round(
                                                                                  (count /
                                                                                      totalStatusReservations) *
                                                                                      100,
                                                                              )
                                                                            : 0;
                                                                    const color =
                                                                        STATUS_COLORS[
                                                                            entry.status
                                                                        ] ||
                                                                        "#8b8790";

                                                                    return (
                                                                        <li
                                                                            key={
                                                                                entry.status
                                                                            }
                                                                        >
                                                                            <span
                                                                                className="admin-status-dot"
                                                                                style={{
                                                                                    backgroundColor:
                                                                                        color,
                                                                                }}
                                                                            />
                                                                            <span className="admin-status-label">
                                                                                {entry.status.toLowerCase()}
                                                                            </span>
                                                                            <strong>
                                                                                {count.toLocaleString(
                                                                                    "en-US",
                                                                                )}
                                                                            </strong>
                                                                            <small>
                                                                                {percent}%
                                                                            </small>
                                                                        </li>
                                                                    );
                                                                },
                                                            )}
                                                        </ul>
                                                    </>
                                                ) : (
                                                    <p className="admin-chart-empty">
                                                        Reservation data will
                                                        appear here when the
                                                        first booking is
                                                        created.
                                                    </p>
                                                )}
                                            </div>
                                        </article>
                                    </div>
                                </>
                            )}
                        </>
                    )}

                    {/* =================================================
                       MANAGEMENT SECTIONS
                    ================================================= */}

                    <AnimatePresence mode="wait">
                        {activeSection !== "dashboard" && (
                            <motion.div
                                key={activeSection}
                                initial={
                                    reduceMotion ? false : { opacity: 0, y: 8 }
                                }
                                animate={{ opacity: 1, y: 0 }}
                                exit={
                                    reduceMotion
                                        ? undefined
                                        : { opacity: 0, y: -5 }
                                }
                                transition={{
                                    duration: 0.22,
                                    ease: [0.22, 1, 0.36, 1],
                                }}
                            >
                                {/* SECTION HEADING */}

                                <div className="admin-page-heading">
                                    <div>
                                        <span>MANAGEMENT</span>
                                        <h1>
                                            {activeSection[0].toUpperCase() +
                                                activeSection.slice(1)}
                                        </h1>
                                    </div>

                                    <div className="admin-heading-actions">
                                        {activeSection === "rooms" && (
                                            <button
                                                type="button"
                                                onClick={beginCreateRoom}
                                            >
                                                <Plus size={15} />
                                                Add room
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={exportCurrent}
                                        >
                                            <Download size={15} />
                                            Export CSV
                                        </button>
                                    </div>
                                </div>

                                {/* ROOM EDITOR */}

                                {activeSection === "rooms" && editorOpen && (
                                    <form
                                        className="admin-editor"
                                        onSubmit={saveRoom}
                                    >
                                        <div className="admin-editor-heading">
                                            <h2>
                                                {editingId
                                                    ? "Edit room"
                                                    : "Add room"}
                                            </h2>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setEditorOpen(false)
                                                }
                                                aria-label="Close editor"
                                            >
                                                <X size={18} />
                                            </button>
                                        </div>

                                        <div className="admin-room-form">
                                            <label>
                                                Category
                                                <select
                                                    value={roomForm.room_type}
                                                    onChange={(e) =>
                                                        setRoomForm(
                                                            (current) => ({
                                                                ...current,
                                                                room_type:
                                                                    e.target
                                                                        .value,
                                                            }),
                                                        )
                                                    }
                                                >
                                                    <option>SINGLE</option>
                                                    <option>DOUBLE</option>
                                                    <option>DELUXE</option>
                                                    <option>SUITE</option>
                                                </select>
                                            </label>

                                            <label>
                                                Room number
                                                <input
                                                    type="number"
                                                    min="1"
                                                    value={roomForm.number}
                                                    onChange={(e) =>
                                                        setRoomForm(
                                                            (current) => ({
                                                                ...current,
                                                                number: e.target
                                                                    .value,
                                                            }),
                                                        )
                                                    }
                                                    required
                                                />
                                            </label>

                                            <label>
                                                Capacity
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="10"
                                                    value={roomForm.capacity}
                                                    onChange={(e) =>
                                                        setRoomForm(
                                                            (current) => ({
                                                                ...current,
                                                                capacity:
                                                                    e.target
                                                                        .value,
                                                            }),
                                                        )
                                                    }
                                                    required
                                                />
                                            </label>

                                            <label>
                                                Nightly rate
                                                <input
                                                    type="number"
                                                    min=".01"
                                                    step=".01"
                                                    value={
                                                        roomForm.price_per_night
                                                    }
                                                    onChange={(e) =>
                                                        setRoomForm(
                                                            (current) => ({
                                                                ...current,
                                                                price_per_night:
                                                                    e.target
                                                                        .value,
                                                            }),
                                                        )
                                                    }
                                                    required
                                                />
                                            </label>

                                            <label>
                                                Offer rate
                                                <input
                                                    type="number"
                                                    min=".01"
                                                    step=".01"
                                                    value={
                                                        roomForm.discount_price_per_night
                                                    }
                                                    onChange={(e) =>
                                                        setRoomForm(
                                                            (current) => ({
                                                                ...current,
                                                                discount_price_per_night:
                                                                    e.target
                                                                        .value,
                                                            }),
                                                        )
                                                    }
                                                />
                                            </label>

                                            <label className="admin-description">
                                                Description
                                                <textarea
                                                    value={roomForm.description}
                                                    onChange={(e) =>
                                                        setRoomForm(
                                                            (current) => ({
                                                                ...current,
                                                                description:
                                                                    e.target
                                                                        .value,
                                                            }),
                                                        )
                                                    }
                                                    required
                                                />
                                            </label>

                                            <label className="admin-check">
                                                <input
                                                    type="checkbox"
                                                    checked={roomForm.is_active}
                                                    onChange={(e) =>
                                                        setRoomForm(
                                                            (current) => ({
                                                                ...current,
                                                                is_active:
                                                                    e.target
                                                                        .checked,
                                                            }),
                                                        )
                                                    }
                                                />
                                                Available to guests
                                            </label>

                                            <label className="admin-image-upload">
                                                Room images
                                                <input
                                                    ref={fileInputRef}
                                                    type="file"
                                                    accept="image/*"
                                                    multiple
                                                />
                                            </label>

                                            {roomImages.length > 0 && (
                                                <div className="admin-existing-images">
                                                    {roomImages.map((image) => (
                                                        <div
                                                            className="admin-image-preview"
                                                            key={image.id}
                                                        >
                                                            <img
                                                                src={getMediaUrl(
                                                                    image.image,
                                                                )}
                                                                alt={`Room image ${image.id}`}
                                                            />

                                                            <button
                                                                type="button"
                                                                aria-label="Delete room image"
                                                                disabled={
                                                                    busyAction
                                                                }
                                                                onClick={() =>
                                                                    removeRoomImage(
                                                                        image,
                                                                    )
                                                                }
                                                            >
                                                                <X size={14} />
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        <div className="admin-form-actions">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setEditorOpen(false)
                                                }
                                                disabled={saving}
                                            >
                                                Cancel
                                            </button>

                                            <button
                                                type="submit"
                                                disabled={saving}
                                            >
                                                {saving
                                                    ? "Saving..."
                                                    : "Save room"}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                {/* TABLE */}

                                <section className="admin-table-card">
                                    <div className="admin-table-toolbar">
                                        <label>
                                            <Search size={16} />

                                            <input
                                                value={search}
                                                onChange={(e) =>
                                                    setSearch(e.target.value)
                                                }
                                                placeholder={`Search ${activeSection}`}
                                            />
                                        </label>

                                        {/* SELECTED COUNT */}

                                        {selected.length > 0 && (
                                            <span className="admin-selected-count">
                                                {selected.length} selected
                                            </span>
                                        )}

                                        {/* USER BULK ACTIONS */}

                                        {activeSection === "users" &&
                                            selected.length > 0 && (
                                                <div className="admin-bulk-actions">
                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkUsers(
                                                                "activate",
                                                            )
                                                        }
                                                    >
                                                        Activate
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkUsers(
                                                                "deactivate",
                                                            )
                                                        }
                                                    >
                                                        Deactivate
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkUsers("verify")
                                                        }
                                                    >
                                                        Verify email
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkUsers("delete")
                                                        }
                                                    >
                                                        <Trash2 size={14} />
                                                        Delete selected
                                                    </button>
                                                </div>
                                            )}

                                        {/* ROOM BULK ACTIONS */}

                                        {activeSection === "rooms" &&
                                            selected.length > 0 && (
                                                <div className="admin-bulk-actions">
                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkRooms(
                                                                "activate",
                                                            )
                                                        }
                                                    >
                                                        Activate
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkRooms(
                                                                "deactivate",
                                                            )
                                                        }
                                                    >
                                                        Hide
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkRooms("delete")
                                                        }
                                                    >
                                                        <Trash2 size={14} />
                                                        Delete
                                                    </button>
                                                </div>
                                            )}

                                        {/* RESERVATION BULK ACTIONS */}

                                        {activeSection === "reservations" &&
                                            selected.length > 0 && (
                                                <div className="admin-bulk-actions">
                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkReservations(
                                                                "CONFIRMED",
                                                            )
                                                        }
                                                    >
                                                        Confirm
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkReservations(
                                                                "CANCELLED",
                                                            )
                                                        }
                                                    >
                                                        Cancel
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkReservations(
                                                                "COMPLETED",
                                                            )
                                                        }
                                                    >
                                                        Complete
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            removeSelected(
                                                                bulkDeleteReservations,
                                                                "reservation",
                                                                `Permanently delete ${selected.length} reservations and their associated payment records?`,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 size={14} />
                                                        Delete selected
                                                    </button>
                                                </div>
                                            )}

                                        {/* REVIEW BULK ACTIONS */}

                                        {activeSection === "reviews" &&
                                            selected.length > 0 && (
                                                <div className="admin-bulk-actions">
                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            removeSelected(
                                                                bulkDeleteReviews,
                                                                "review",
                                                            )
                                                        }
                                                    >
                                                        <Trash2 size={14} />
                                                        Delete selected
                                                    </button>
                                                </div>
                                            )}

                                        {/* NEWSLETTER BULK ACTIONS */}

                                        {activeSection === "newsletter" &&
                                            selected.length > 0 && (
                                                <div className="admin-bulk-actions">
                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkNewsletter(true)
                                                        }
                                                    >
                                                        Activate
                                                    </button>

                                                    <button
                                                        type="button"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            bulkNewsletter(
                                                                false,
                                                            )
                                                        }
                                                    >
                                                        Deactivate
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            removeSelected(
                                                                bulkDeleteNewsletter,
                                                                "newsletter subscription",
                                                            )
                                                        }
                                                    >
                                                        <Trash2 size={14} />
                                                        Delete selected
                                                    </button>
                                                </div>
                                            )}

                                        {/* PAYMENT BULK ACTIONS */}

                                        {activeSection === "payments" &&
                                            selected.length > 0 && (
                                                <div className="admin-bulk-actions">
                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            removeSelected(
                                                                bulkDeletePayments,
                                                                "payment",
                                                            )
                                                        }
                                                    >
                                                        <Trash2 size={14} />
                                                        Delete selected
                                                    </button>
                                                </div>
                                            )}

                                        {/* MESSAGE BULK ACTIONS */}

                                        {activeSection === "messages" &&
                                            selected.length > 0 && (
                                                <div className="admin-bulk-actions">
                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        disabled={busyAction}
                                                        onClick={() =>
                                                            removeSelected(
                                                                bulkDeleteMessages,
                                                                "message",
                                                            )
                                                        }
                                                    >
                                                        <Trash2 size={14} />
                                                        Delete selected
                                                    </button>
                                                </div>
                                            )}
                                    </div>

                                    {/* TABLE LOADING */}

                                    {listLoading ? (
                                        <div className="admin-table-loading">
                                            <span className="admin-spinner" />
                                            Loading records...
                                        </div>
                                    ) : (
                                        <>
                                            {activeSection === "rooms" && (
                                                <AdminRooms
                                                    rows={visibleRows}
                                                    selected={selected}
                                                    onToggleSelect={
                                                        toggleSelected
                                                    }
                                                    onToggleAll={
                                                        toggleVisibleRows
                                                    }
                                                    onEdit={beginEditRoom}
                                                    onDelete={removeRoom}
                                                    onToggle={async (room) => {
                                                        if (busyAction) return;

                                                        setBusyAction(true);

                                                        try {
                                                            await updateRoom(
                                                                room.id,
                                                                {
                                                                    is_active:
                                                                        !room.is_active,
                                                                },
                                                            );

                                                            setNotice(
                                                                "Room status updated.",
                                                            );

                                                            await loadSection(
                                                                "rooms",
                                                            );
                                                        } catch (error) {
                                                            setPageError(
                                                                getErrorMessage(
                                                                    error,
                                                                ),
                                                            );
                                                        } finally {
                                                            setBusyAction(
                                                                false,
                                                            );
                                                        }
                                                    }}
                                                />
                                            )}

                                            {activeSection === "users" && (
                                                <AdminUsers
                                                    rows={visibleRows}
                                                    selected={selected}
                                                    onToggle={toggleSelected}
                                                    onToggleAll={
                                                        toggleVisibleRows
                                                    }
                                                    onUpdate={async (
                                                        id,
                                                        payload,
                                                    ) => {
                                                        if (busyAction) return;

                                                        setBusyAction(true);

                                                        try {
                                                            await updateAdminUser(
                                                                id,
                                                                payload,
                                                            );

                                                            setNotice(
                                                                "User updated.",
                                                            );

                                                            await loadSection(
                                                                "users",
                                                            );
                                                        } catch (error) {
                                                            setPageError(
                                                                getErrorMessage(
                                                                    error,
                                                                ),
                                                            );
                                                        } finally {
                                                            setBusyAction(
                                                                false,
                                                            );
                                                        }
                                                    }}
                                                />
                                            )}

                                            {activeSection ===
                                                "reservations" && (
                                                <AdminReservations
                                                    rows={visibleRows}
                                                    selected={selected}
                                                    onToggleSelect={
                                                        toggleSelected
                                                    }
                                                    onToggleAll={
                                                        toggleVisibleRows
                                                    }
                                                    onStatus={
                                                        changeReservationStatus
                                                    }
                                                />
                                            )}

                                            {activeSection === "payments" && (
                                                <AdminPayments
                                                    rows={visibleRows}
                                                    selected={selected}
                                                    onToggleSelect={
                                                        toggleSelected
                                                    }
                                                    onToggleAll={
                                                        toggleVisibleRows
                                                    }
                                                />
                                            )}

                                            {activeSection === "reviews" && (
                                                <AdminReviews
                                                    rows={visibleRows}
                                                    selected={selected}
                                                    onToggleSelect={
                                                        toggleSelected
                                                    }
                                                    onToggleAll={
                                                        toggleVisibleRows
                                                    }
                                                    onDelete={removeReview}
                                                />
                                            )}

                                            {activeSection === "newsletter" && (
                                                <AdminNewsletter
                                                    rows={visibleRows}
                                                    selected={selected}
                                                    onToggleSelect={
                                                        toggleSelected
                                                    }
                                                    onToggleAll={
                                                        toggleVisibleRows
                                                    }
                                                    onUpdate={async (
                                                        id,
                                                        payload,
                                                    ) => {
                                                        if (busyAction) return;

                                                        setBusyAction(true);

                                                        try {
                                                            await updateNewsletterSubscriber(
                                                                id,
                                                                payload,
                                                            );

                                                            setNotice(
                                                                "Newsletter subscriber updated.",
                                                            );

                                                            await loadSection(
                                                                "newsletter",
                                                            );
                                                        } catch (error) {
                                                            setPageError(
                                                                getErrorMessage(
                                                                    error,
                                                                ),
                                                            );
                                                        } finally {
                                                            setBusyAction(
                                                                false,
                                                            );
                                                        }
                                                    }}
                                                />
                                            )}

                                            {activeSection === "messages" && (
                                                <AdminMessages
                                                    rows={visibleRows}
                                                    selected={selected}
                                                    onToggleSelect={
                                                        toggleSelected
                                                    }
                                                    onToggleAll={
                                                        toggleVisibleRows
                                                    }
                                                />
                                            )}
                                        </>
                                    )}

                                    {!listLoading &&
                                        listPageData.count >
                                            ADMIN_PAGE_SIZE && (
                                            <nav
                                                className="admin-pagination"
                                                aria-label={`${activeSection} pages`}
                                            >
                                                <span>
                                                    Page {listPage} of{" "}
                                                    {totalListPages} ·{" "}
                                                    {listPageData.count} records
                                                </span>

                                                <div>
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            !listPageData.previous ||
                                                            busyAction
                                                        }
                                                        onClick={() =>
                                                            changeListPage(
                                                                listPage - 1,
                                                            )
                                                        }
                                                    >
                                                        <ChevronLeft size={16} />
                                                        Previous
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            !listPageData.next ||
                                                            busyAction
                                                        }
                                                        onClick={() =>
                                                            changeListPage(
                                                                listPage + 1,
                                                            )
                                                        }
                                                    >
                                                        Next
                                                        <ChevronRight size={16} />
                                                    </button>
                                                </div>
                                            </nav>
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

/* =========================================================
   REUSABLE TABLE
========================================================= */

function Table({ columns, children, rows = [], selected = [], onToggleAll }) {
    const allSelected =
        rows.length > 0 && rows.every((row) => selected.includes(row.id));

    const partiallySelected =
        selected.some((id) => rows.some((row) => row.id === id)) &&
        !allSelected;

    return (
        <div className="admin-table-wrap">
            <table className="admin-table">
                <thead>
                    <tr>
                        {columns.map((column) => (
                            <th key={column}>
                                {column === "Select" ? (
                                    <input
                                        type="checkbox"
                                        aria-label="Select all visible rows"
                                        checked={allSelected}
                                        ref={(element) => {
                                            if (element) {
                                                element.indeterminate =
                                                    partiallySelected;
                                            }
                                        }}
                                        onChange={() => onToggleAll?.(rows)}
                                        disabled={!rows.length}
                                    />
                                ) : (
                                    column
                                )}
                            </th>
                        ))}
                    </tr>
                </thead>

                <tbody>
                    {rows.length > 0 ? (
                        children
                    ) : (
                        <tr>
                            <td
                                colSpan={columns.length}
                                className="admin-empty-state"
                            >
                                No records found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}

/* =========================================================
   ROOMS
========================================================= */

function AdminRooms({
    rows,
    selected,
    onToggleSelect,
    onToggleAll,
    onEdit,
    onDelete,
    onToggle,
}) {
    return (
        <Table
            columns={[
                "Select",
                "Image",
                "Room",
                "Category",
                "Capacity",
                "Price",
                "Status",
                "Actions",
            ]}
            rows={rows}
            selected={selected}
            onToggleAll={onToggleAll}
        >
            {rows.map((room) => {
                const image =
                    room.images?.find((item) => item.is_primary) ||
                    room.images?.[0];

                return (
                    <tr key={room.id}>
                        <td>
                            <input
                                type="checkbox"
                                aria-label={`Select room ${room.number}`}
                                checked={selected.includes(room.id)}
                                onChange={() => onToggleSelect(room.id)}
                            />
                        </td>

                        <td>
                            {image?.image ? (
                                <img
                                    className="admin-room-thumb"
                                    src={getMediaUrl(image.image)}
                                    alt={`Room ${room.number}`}
                                />
                            ) : (
                                <div className="admin-room-thumb empty">
                                    <BedDouble size={18} />
                                </div>
                            )}
                        </td>

                        <td>
                            <strong>#{room.number}</strong>
                        </td>

                        <td>{room.room_type}</td>
                        <td>{room.capacity}</td>

                        <td>
                            {formatCurrency(
                                room.discount_price_per_night ||
                                    room.price_per_night,
                            )}
                        </td>

                        <td>
                            <StatusPill
                                value={room.is_active ? "Available" : "Hidden"}
                            />
                        </td>

                        <td>
                            <div className="admin-row-actions">
                                <button
                                    type="button"
                                    title="Toggle status"
                                    onClick={() => onToggle(room)}
                                >
                                    <Activity size={15} />
                                </button>

                                <button
                                    type="button"
                                    title="Edit"
                                    onClick={() => onEdit(room)}
                                >
                                    <Pencil size={15} />
                                </button>

                                <button
                                    type="button"
                                    title="Delete"
                                    className="danger"
                                    onClick={() => onDelete(room)}
                                >
                                    <Trash2 size={15} />
                                </button>
                            </div>
                        </td>
                    </tr>
                );
            })}
        </Table>
    );
}

/* =========================================================
   USERS
========================================================= */

function AdminUsers({ rows, selected, onToggle, onToggleAll, onUpdate }) {
    return (
        <Table
            columns={[
                "Select",
                "User",
                "Email",
                "Role",
                "Status",
                "Reservations",
                "Actions",
            ]}
            rows={rows}
            selected={selected}
            onToggleAll={onToggleAll}
        >
            {rows.map((user) => (
                <tr key={user.id}>
                    <td>
                        <input
                            type="checkbox"
                            aria-label={`Select user ${user.username}`}
                            checked={selected.includes(user.id)}
                            onChange={() => onToggle(user.id)}
                        />
                    </td>

                    <td>
                        <strong>
                            {user.first_name || user.username}{" "}
                            {user.last_name || ""}
                        </strong>
                        <small>@{user.username}</small>
                    </td>

                    <td>{user.email}</td>

                    <td>
                        <select
                            value={user.role}
                            onChange={(e) =>
                                onUpdate(user.id, {
                                    role: e.target.value,
                                })
                            }
                        >
                            <option value="ADMIN">ADMIN</option>
                            <option value="MANAGER">MANAGER</option>
                            <option value="CUSTOMER">CUSTOMER</option>
                        </select>
                    </td>

                    <td>
                        <StatusPill
                            value={user.is_active ? "Active" : "Inactive"}
                        />
                    </td>

                    <td>{user.reservation_count || 0}</td>

                    <td>
                        <button
                            type="button"
                            className="admin-inline-button"
                            onClick={() =>
                                onUpdate(user.id, {
                                    is_active: !user.is_active,
                                })
                            }
                        >
                            {user.is_active ? "Deactivate" : "Activate"}
                        </button>
                    </td>
                </tr>
            ))}
        </Table>
    );
}

/* =========================================================
   RESERVATIONS
========================================================= */

function AdminReservations({
    rows,
    selected,
    onToggleSelect,
    onToggleAll,
    onStatus,
}) {
    return (
        <Table
            columns={[
                "Select",
                "Reservation",
                "Guest",
                "Room",
                "Dates",
                "Nights",
                "Total",
                "Status",
                "Actions",
            ]}
            rows={rows}
            selected={selected}
            onToggleAll={onToggleAll}
        >
            {rows.map((row) => (
                <tr key={row.id}>
                    <td>
                        <input
                            type="checkbox"
                            aria-label={`Select reservation ${row.id}`}
                            checked={selected.includes(row.id)}
                            onChange={() => onToggleSelect(row.id)}
                        />
                    </td>

                    <td>
                        <strong>#{String(row.id).slice(0, 8)}</strong>
                    </td>

                    <td>{row.user}</td>

                    <td>{row.room_detail?.number || row.room}</td>

                    <td>
                        {formatDate(row.check_in)} - {formatDate(row.check_out)}
                    </td>

                    <td>{row.nights}</td>

                    <td>{formatCurrency(row.total_price)}</td>

                    <td>
                        <StatusPill value={row.status} />
                    </td>

                    <td>
                        <select
                            value={row.status}
                            onChange={(e) => onStatus(row, e.target.value)}
                        >
                            <option value="PENDING">PENDING</option>
                            <option value="CONFIRMED">CONFIRMED</option>
                            <option value="CANCELLED">CANCELLED</option>
                            <option value="COMPLETED">COMPLETED</option>
                        </select>
                    </td>
                </tr>
            ))}
        </Table>
    );
}

/* =========================================================
   PAYMENTS
========================================================= */

function AdminPayments({ rows, selected, onToggleSelect, onToggleAll }) {
    return (
        <Table
            columns={[
                "Select",
                "Transaction",
                "Reservation",
                "Amount",
                "Method",
                "Status",
                "Paid at",
            ]}
            rows={rows}
            selected={selected}
            onToggleAll={onToggleAll}
        >
            {rows.map((row) => (
                <tr key={row.id}>
                    <td>
                        <input
                            type="checkbox"
                            aria-label={`Select payment ${row.id}`}
                            checked={selected.includes(row.id)}
                            onChange={() => onToggleSelect(row.id)}
                        />
                    </td>

                    <td>
                        <strong>{row.transaction_id || "-"}</strong>
                    </td>

                    <td>#{String(row.reservation).slice(0, 8)}</td>

                    <td>{formatCurrency(row.amount)}</td>
                    <td>{row.method}</td>

                    <td>
                        <StatusPill value={row.status} />
                    </td>

                    <td>{formatDate(row.paid_at)}</td>
                </tr>
            ))}
        </Table>
    );
}

/* =========================================================
   REVIEWS
========================================================= */

function AdminReviews({
    rows,
    selected,
    onToggleSelect,
    onToggleAll,
    onDelete,
}) {
    return (
        <Table
            columns={[
                "Select",
                "Customer",
                "Room",
                "Rating",
                "Comment",
                "Date",
                "Actions",
            ]}
            rows={rows}
            selected={selected}
            onToggleAll={onToggleAll}
        >
            {rows.map((row) => (
                <tr key={row.id}>
                    <td>
                        <input
                            type="checkbox"
                            aria-label={`Select review ${row.id}`}
                            checked={selected.includes(row.id)}
                            onChange={() => onToggleSelect(row.id)}
                        />
                    </td>

                    <td>
                        <strong>{row.user?.username || "Guest"}</strong>
                    </td>

                    <td>#{row.room}</td>
                    <td>{row.stars}/5</td>

                    <td className="admin-comment">{row.comment}</td>

                    <td>{formatDate(row.created_at)}</td>

                    <td>
                        <button
                            type="button"
                            className="admin-inline-button danger"
                            onClick={() => onDelete(row)}
                        >
                            <Trash2 size={14} />
                            Delete
                        </button>
                    </td>
                </tr>
            ))}
        </Table>
    );
}

/* =========================================================
   NEWSLETTER
========================================================= */

function AdminNewsletter({
    rows,
    selected,
    onToggleSelect,
    onToggleAll,
    onUpdate,
}) {
    return (
        <Table
            columns={["Select", "Email", "Status", "Subscribed", "Action"]}
            rows={rows}
            selected={selected}
            onToggleAll={onToggleAll}
        >
            {rows.map((row) => (
                <tr key={row.id}>
                    <td>
                        <input
                            type="checkbox"
                            aria-label={`Select subscriber ${row.email}`}
                            checked={selected.includes(row.id)}
                            onChange={() => onToggleSelect(row.id)}
                        />
                    </td>

                    <td>
                        <strong>{row.email}</strong>
                    </td>

                    <td>
                        <StatusPill
                            value={row.is_active ? "Active" : "Inactive"}
                        />
                    </td>

                    <td>{formatDate(row.created_at)}</td>

                    <td>
                        <button
                            type="button"
                            className="admin-inline-button"
                            onClick={() =>
                                onUpdate(row.id, {
                                    is_active: !row.is_active,
                                })
                            }
                        >
                            {row.is_active ? "Deactivate" : "Activate"}
                        </button>
                    </td>
                </tr>
            ))}
        </Table>
    );
}

/* =========================================================
   MESSAGES
========================================================= */

function AdminMessages({ rows, selected, onToggleSelect, onToggleAll }) {
    return (
        <Table
            columns={["Select", "From", "Email", "Message", "Received"]}
            rows={rows}
            selected={selected}
            onToggleAll={onToggleAll}
        >
            {rows.map((row) => (
                <tr key={row.id}>
                    <td>
                        <input
                            type="checkbox"
                            aria-label={`Select message from ${row.name}`}
                            checked={selected.includes(row.id)}
                            onChange={() => onToggleSelect(row.id)}
                        />
                    </td>

                    <td>
                        <strong>{row.name}</strong>
                    </td>

                    <td>{row.email}</td>

                    <td className="admin-comment">{row.message}</td>

                    <td>{formatDate(row.created_at)}</td>
                </tr>
            ))}
        </Table>
    );
}
