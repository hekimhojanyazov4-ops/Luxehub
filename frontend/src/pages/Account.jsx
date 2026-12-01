import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { login, register } from "../api/auth";
import "../css/Account.css";

function getErrorMessage(error) {
    const data = error.response?.data;
    if (typeof data === "string") return data;
    if (data && typeof data === "object") {
        return Object.entries(data)
            .map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(" ") : messages}`)
            .join(" ");
    }
    return error.message || "Unable to complete your request.";
}

export default function Account() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [isRegistering, setIsRegistering] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [form, setForm] = useState({
        username: "",
        email: "",
        first_name: "",
        last_name: "",
        phone: "",
        password: "",
    });

    const updateForm = (event) => {
        setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    };

    const submit = async (event) => {
        event.preventDefault();
        setLoading(true);
        setError("");

        try {
            if (isRegistering) {
                await register(form);
            }
            await login({
                username: form.username || form.email,
                password: form.password,
            });
            navigate(searchParams.get("next") || "/rooms", { replace: true });
        } catch (requestError) {
            setError(getErrorMessage(requestError));
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="account-page">
            <form className="account-form" onSubmit={submit}>
                <p className="account-eyebrow">LuxeHub account</p>
                <h1>{isRegistering ? "Create your account" : "Welcome back"}</h1>
                <p className="account-description">
                    {isRegistering
                        ? "Create an account to request and manage room reservations."
                        : "Sign in to continue with your reservation."}
                </p>

                {isRegistering && (
                    <>
                        <label>
                            Username
                            <input name="username" value={form.username} onChange={updateForm} autoComplete="username" required />
                        </label>
                        <label>
                            First name
                            <input name="first_name" value={form.first_name} onChange={updateForm} autoComplete="given-name" required />
                        </label>
                        <label>
                            Last name
                            <input name="last_name" value={form.last_name} onChange={updateForm} autoComplete="family-name" required />
                        </label>
                        <label>
                            Phone (+993...)
                            <input name="phone" type="tel" value={form.phone} onChange={updateForm} placeholder="+99361123456" required />
                        </label>
                    </>
                )}

                <label>
                    Email
                    <input
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={updateForm}
                        autoComplete="email"
                        required
                    />
                </label>
                <label>
                    Password
                    <input
                        name="password"
                        type="password"
                        value={form.password}
                        onChange={updateForm}
                        autoComplete={isRegistering ? "new-password" : "current-password"}
                        minLength={isRegistering ? 8 : undefined}
                        required
                    />
                </label>

                {error && <p className="account-error" role="alert">{error}</p>}
                <button className="account-submit" type="submit" disabled={loading}>
                    {loading ? "Please wait..." : isRegistering ? "Create account" : "Sign in"}
                </button>
                <button
                    className="account-mode-toggle"
                    type="button"
                    onClick={() => {
                        setIsRegistering((current) => !current);
                        setError("");
                    }}
                >
                    {isRegistering ? "Already registered? Sign in" : "New to LuxeHub? Create an account"}
                </button>
            </form>
        </section>
    );
}
