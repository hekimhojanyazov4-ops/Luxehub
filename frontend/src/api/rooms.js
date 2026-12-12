import { api, publicApi } from "./client";
import { getPublicData, invalidatePublicApiCache } from "./publicCache";

export async function getRooms(filters = {}) {
    return getPublicData("/rooms/", filters);
}

export async function getRoom(id) {
    return getPublicData(`/rooms/${id}/`);
}

export async function getManagedRooms(params = {}) {
    const { data } = await api.get("/rooms/", { params });
    return data;
}

export async function getAdminDashboard(params = {}) {
    const { data } = await api.get("/admin/dashboard/", { params });
    return data;
}

export async function getAdminUsers(params = {}) {
    const { data } = await api.get("/users/", { params });
    return data;
}

export async function updateAdminUser(id, payload) {
    const { data } = await api.patch(`/users/${id}/`, payload);
    return data;
}

export async function bulkUpdateAdminUsers(payload) {
    const { data } = await api.post("/users/bulk/", payload);
    return data;
}

export async function bulkDeleteAdminUsers(ids) {
    const { data } = await api.post("/users/bulk/", { ids, operation: "delete" });
    return data;
}

export async function bulkDeleteRooms(ids) {
    const { data } = await api.post("/rooms/bulk-delete/", { ids });
    invalidatePublicApiCache();
    return data;
}

export async function getAdminReservations(params = {}) {
    const { data } = await api.get("/reservations/", { params });
    return data;
}

export async function bulkDeleteReservations(ids) {
    const { data } = await api.post("/reservations/bulk-delete/", { ids });
    return data;
}

export async function setReservationStatus(id, status) {
    const { data } = await api.patch(`/reservations/${id}/set_status/`, { status });
    return data;
}

export async function getAdminPayments(params = {}) {
    const { data } = await api.get("/payments/", { params });
    return data;
}

export async function bulkDeletePayments(ids) {
    const { data } = await api.post("/payments/bulk-delete/", { ids });
    return data;
}

export async function getAdminReviews(params = {}) {
    const { data } = await api.get("/reviews/", { params });
    return data;
}

export async function deleteReview(id) {
    await api.delete(`/reviews/${id}/`);
    invalidatePublicApiCache();
}

export async function bulkDeleteReviews(ids) {
    const { data } = await api.post("/reviews/bulk-delete/", { ids });
    invalidatePublicApiCache();
    return data;
}

export async function getAdminNewsletter(params = {}) {
    const { data } = await api.get("/newsletter/", { params });
    return data;
}

export async function bulkDeleteNewsletter(ids) {
    const { data } = await api.post("/newsletter/bulk-delete/", { ids });
    return data;
}

export async function updateNewsletterSubscriber(id, payload) {
    const { data } = await api.patch(`/newsletter/${id}/`, payload);
    return data;
}

export async function getAdminMessages(params = {}) {
    const { data } = await api.get("/messages/", { params });
    return data;
}

export async function bulkDeleteMessages(ids) {
    const { data } = await api.post("/messages/bulk-delete/", { ids });
    return data;
}

export async function createRoom(room) {
    const { data } = await api.post("/rooms/", room);
    invalidatePublicApiCache();
    return data;
}

export async function updateRoom(id, room) {
    const { data } = await api.patch(`/rooms/${id}/`, room);
    invalidatePublicApiCache();
    return data;
}

export async function deleteRoom(id) {
    await api.delete(`/rooms/${id}/`);
    invalidatePublicApiCache();
}

export async function uploadRoomImage(roomId, file, isPrimary = false) {
    const formData = new FormData();
    formData.append("room", roomId);
    formData.append("image", file);
    formData.append("is_primary", isPrimary ? "true" : "false");
    const { data } = await api.post("/room-images/", formData);
    invalidatePublicApiCache();
    return data;
}

export async function deleteRoomImage(id) {
    await api.delete(`/room-images/${id}/`);
    invalidatePublicApiCache();
}

export async function checkRoomAvailability(id, dates) {
    const { data } = await publicApi.post(`/rooms/${id}/check_availability/`, dates);
    return data;
}

export async function createReservation(reservation) {
    const { data } = await api.post("/reservations/", reservation);
    return data;
}

export async function getReservations(params = {}) {
    const { data } = await api.get("/reservations/", {
        params: { mine: "1", ...params },
    });
    return data;
}

export async function cancelReservation(id) {
    const { data } = await api.post(`/reservations/${id}/cancel/`);
    return data;
}

export async function subscribeToNewsletter(email) {
    const { data } = await publicApi.post("/newsletter/", { email });
    return data;
}
