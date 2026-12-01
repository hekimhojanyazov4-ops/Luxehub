import { api, publicApi } from "./client";

export async function getRooms(filters = {}) {
    const { data } = await publicApi.get("/rooms/", { params: filters });
    return data;
}

export async function getRoom(id) {
    const { data } = await publicApi.get(`/rooms/${id}/`);
    return data;
}

export async function checkRoomAvailability(id, dates) {
    const { data } = await publicApi.post(`/rooms/${id}/check_availability/`, dates);
    return data;
}

export async function createReservation(reservation) {
    const { data } = await api.post("/reservations/", reservation);
    return data;
}

export async function subscribeToNewsletter(email) {
    const { data } = await publicApi.post("/newsletter/", { email });
    return data;
}
