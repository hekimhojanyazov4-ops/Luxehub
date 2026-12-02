import { api, publicApi } from "./client";

export async function getRooms(filters = {}) {
    const { data } = await publicApi.get("/rooms/", { params: filters });
    return data;
}

export async function getRoom(id) {
    const { data } = await publicApi.get(`/rooms/${id}/`);
    return data;
}

export async function getManagedRooms(params = {}) {
    const { data } = await api.get("/rooms/", { params });
    return data;
}

export async function createRoom(room) {
    const { data } = await api.post("/rooms/", room);
    return data;
}

export async function updateRoom(id, room) {
    const { data } = await api.patch(`/rooms/${id}/`, room);
    return data;
}

export async function deleteRoom(id) {
    await api.delete(`/rooms/${id}/`);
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
