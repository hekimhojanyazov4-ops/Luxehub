import axios from "axios";

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api";
export const BASE_URL = configuredBaseUrl.replace(/\/+$/, "");

export const publicApi = axios.create({
    baseURL: BASE_URL,
    headers: { Accept: "application/json" },
});

export const api = axios.create({
    baseURL: BASE_URL,
    headers: { Accept: "application/json" },
});

api.interceptors.request.use((config) => {
    const access = localStorage.getItem("access");
    if (access) {
        config.headers.Authorization = `Bearer ${access}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        const refresh = localStorage.getItem("refresh");

        if (error.response?.status !== 401 || !originalRequest || originalRequest._retry || !refresh) {
            return Promise.reject(error);
        }

        originalRequest._retry = true;
        try {
            const { data } = await publicApi.post("/token/refresh/", { refresh });
            localStorage.setItem("access", data.access);
            if (data.refresh) localStorage.setItem("refresh", data.refresh);
            originalRequest.headers.Authorization = `Bearer ${data.access}`;
            return api(originalRequest);
        } catch (refreshError) {
            localStorage.removeItem("access");
            localStorage.removeItem("refresh");
            return Promise.reject(refreshError);
        }
    },
);
