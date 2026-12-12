import { api, publicApi } from "./client";

export async function register(user) {
    const { data } = await publicApi.post("/auth/register/", user);
    return data;
}

export async function resendVerification(email) {
    const { data } = await publicApi.post("/auth/resend-verification/", { email });
    return data;
}

export async function verifyEmail(token) {
    const { data } = await publicApi.post("/auth/verify-email/", { token });
    return data;
}

export async function verifyEmailCode(email, code) {
    const { data } = await publicApi.post("/auth/verify-email-code/", {
        email,
        code,
    });
    localStorage.setItem("access", data.access);
    localStorage.setItem("refresh", data.refresh);
    return data;
}

export async function login({ username, email, password }) {
    const { data } = await publicApi.post("/token/", {
        username: username || email,
        password,
    });
    if (data.verification_required) {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
    } else if (data.access && data.refresh) {
        localStorage.setItem("access", data.access);
        localStorage.setItem("refresh", data.refresh);
    }
    return data;
}

export function logout() {
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
}

export async function me() {
    const { data } = await api.get("/auth/me/");
    return data;
}
