import { api } from "./client";

export async function sendContactMessage(message) {
    const { data } = await api.post("/contact/messages/", message);
    return data;
}
