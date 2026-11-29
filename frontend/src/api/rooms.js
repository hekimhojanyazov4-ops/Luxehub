import axios from "axios";
import { api } from "./client";

export const getRooms = async () => {
    const data = await axios.get("127.0.0.1/api/rooms/");
    console.log(data);
    return data;
}

export const getRoom = async (id) => {
    const { data } = await api.get(`rooms/${id}/`);
    return data;
}