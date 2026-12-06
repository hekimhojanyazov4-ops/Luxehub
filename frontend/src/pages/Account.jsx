
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    ArrowRight,
    Eye,
    EyeOff,
    LockKeyhole,
    Mail,
    User,
    UserRound,
    Phone,
    Sparkles,
    CheckCircle2,
} from "lucide-react";

import { login, me, register, resendVerification } from "../api/auth";
import "../css/Account.css";

function getErrorMessage(error) {
    const data = error.response?.data;

    if (typeof data === "string") return data;

    if (data && typeof data === "object") {
        return Object.entries(data)
            .map(([field, messages]) => {
                const message = Array.isArray(messages)
                    ? messages.join(" ")
                    : String(messages);

                return `${field.replaceAll("_", " ")}: ${message}`;
            })
            .join(" ");
    }

    return error.message || "Unable to complete your request.";
}

export default function Account() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const [isRegistering, setIsRegistering] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [verificationEmail, setVerificationEmail] = useState("");
    const [verificationNotice, setVerificationNotice] = useState("");

    const [form, setForm] = useState({
        username: "",
        email: "",
        first_name: "",
        last_name: "",
        phone: "",
        password: "",
    });

    const updateForm = (event) => {
        const { name, value } = event.target;

        setForm((current) => ({
            ...current,
            [name]: value,
        }));
    };

    const submit = async (event) => {
        event.preventDefault();

        if (loading) return;

        setLoading(true);
        setError("");

        try {
            if (isRegistering) {
                await register(form);
                setVerificationEmail(form.email);
                setVerificationNotice(
                    "A verification link has been sent. Verify your email before signing in.",
                );
                return;
            }

            await login({
                username: form.username || form.email,
                password: form.password,
            });

            const user = await me();
            const isStaff = ["ADMIN", "MANAGER"].includes(user.role);

            navigate(
                isStaff ? "/admin" : searchParams.get("next") || "/rooms",
                {
                    replace: true,
                },
            );
        } catch (requestError) {
            if (isRegistering && requestError.response?.status === 503) {
                setVerificationEmail(form.email);
                setVerificationNotice(getErrorMessage(requestError));
            } else {
                setError(getErrorMessage(requestError));
            }
        } finally {
            setLoading(false);
        }
    };

    const resendLink = async (email) => {
        if (!email) {
            setError("Enter your email address first.");
            return;
        }

        setLoading(true);
        setError("");
        setVerificationNotice("");
        try {
            const result = await resendVerification(email);
            setVerificationNotice(result.detail);
        } catch (requestError) {
            setVerificationNotice(getErrorMessage(requestError));
        } finally {
            setLoading(false);
        }
    };

    const switchMode = () => {
        setIsRegistering((current) => !current);
        setError("");
        setVerificationNotice("");
        setShowPassword(false);
    };

    const inputField = ({
        name,
        label,
        type = "text",
        placeholder,
        icon: Icon,
        autoComplete,
        required = true,
    }) => (
        <label className="account-field" key={name}>
            <span className="account-label">{label}</span>

            <span className="account-input-wrap">
                <Icon size={18} strokeWidth={1.7} />

                <input
                    type={type}
                    name={name}
                    value={form[name]}
                    onChange={updateForm}
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    required={required}
                    minLength={
                        name === "password" && isRegistering ? 8 : undefined
                    }
                />

                {name === "password" && (
                    <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowPassword((current) => !current)}
                        aria-label={
                            showPassword ? "Hide password" : "Show password"
                        }
                    >
                        {showPassword ? (
                            <EyeOff size={18} />
                        ) : (
                            <Eye size={18} />
                        )}
                    </button>
                )}
            </span>
        </label>
    );

    return (
        <main className="account-page">
            <div className="account-shell">
                {/* Visual panel */}
                <aside className="account-visual">
                    <div className="visual-overlay" />

                    <div className="visual-top">
                        <a href="/" className="account-brand">
                            <span className="brand-symbol">L</span>
                            <span>LUXEHUB</span>
                        </a>

                        <span className="visual-tag">
                            <Sparkles size={14} />
                            EXPERIENCE LUXURY
                        </span>
                    </div>

                    <div className="visual-content">
                        <span className="visual-kicker">
                            YOUR NEXT ESCAPE BEGINS HERE
                        </span>

                        <h2>
                            Exceptional stays.
                            <br />
                            <em>Unforgettable</em> moments.
                        </h2>

                        <p>
                            Discover thoughtfully selected spaces, exceptional
                            comfort and experiences designed around you.
                        </p>

                        <div className="visual-benefits">
                            <div>
                                <CheckCircle2 size={17} />
                                <span>Effortless reservations</span>
                            </div>

                            <div>
                                <CheckCircle2 size={17} />
                                <span>Manage your stays</span>
                            </div>

                            <div>
                                <CheckCircle2 size={17} />
                                <span>A personalized experience</span>
                            </div>
                        </div>
                    </div>

                    <div className="visual-footer">
                        <span>CRAFTED FOR YOUR COMFORT</span>
                        <span>© LUXEHUB 2026</span>
                    </div>
                </aside>

                {/* Authentication panel */}
                <section className="account-content">
                    <div className="account-content-inner">
                        <div className="mobile-brand">
                            <span className="brand-symbol">L</span>
                            <span>LUXEHUB</span>
                        </div>

                        {verificationEmail ? (
                            <section className="account-verification">
                                <span className="account-eyebrow">ONE LAST STEP</span>
                                <h1>Verify your email.</h1>
                                <p>
                                    We sent a secure verification link to{" "}
                                    <strong>{verificationEmail}</strong>. You can
                                    sign in after verifying your address.
                                </p>
                                {verificationNotice && (
                                    <div className="account-verification-notice" role="status">
                                        {verificationNotice}
                                    </div>
                                )}
                                <button
                                    type="button"
                                    className="account-submit"
                                    onClick={() => resendLink(verificationEmail)}
                                    disabled={loading}
                                >
                                    {loading ? "Sending..." : "Resend verification link"}
                                    {!loading && <ArrowRight size={19} />}
                                </button>
                                <button
                                    type="button"
                                    className="account-verification-back"
                                    onClick={() => {
                                        setVerificationEmail("");
                                        setVerificationNotice("");
                                        setIsRegistering(false);
                                    }}
                                    disabled={loading}
                                >
                                    Back to sign in
                                </button>
                            </section>
                        ) : (
                            <>
                                <div className="account-heading">
                                    <span className="account-eyebrow">
                                        {isRegistering ? "JOIN LUXEHUB" : "WELCOME BACK"}
                                    </span>

                                    <h1>
                                        {isRegistering
                                            ? "Create your account."
                                            : "Good to see you."}
                                    </h1>

                                    <p>
                                        {isRegistering
                                            ? "Create your personal account and start discovering exceptional stays."
                                            : "Sign in to access your account and manage your reservations."}
                                    </p>
                                </div>

                                <form onSubmit={submit} className="account-form">
                            {isRegistering && (
                                <div className="account-name-row">
                                    {inputField({
                                        name: "first_name",
                                        label: "First name",
                                        placeholder: "John",
                                        icon: User,
                                        autoComplete: "given-name",
                                    })}

                                    {inputField({
                                        name: "last_name",
                                        label: "Last name",
                                        placeholder: "Smith",
                                        icon: UserRound,
                                        autoComplete: "family-name",
                                    })}
                                </div>
                            )}

                            {isRegistering && (
                                <>
                                    {inputField({
                                        name: "username",
                                        label: "Username",
                                        placeholder: "Choose a username",
                                        icon: User,
                                        autoComplete: "username",
                                    })}

                                    {inputField({
                                        name: "phone",
                                        label: "Phone number",
                                        placeholder: "+99361123456",
                                        icon: Phone,
                                        autoComplete: "tel",
                                    })}
                                </>
                            )}

                            {inputField({
                                name: "email",
                                label: "Email address",
                                type: "email",
                                placeholder: "you@example.com",
                                icon: Mail,
                                autoComplete: "email",
                            })}

                            <div className="password-field">
                                {inputField({
                                    name: "password",
                                    label: "Password",
                                    type: showPassword ? "text" : "password",
                                    placeholder: "Enter your password",
                                    icon: LockKeyhole,
                                    autoComplete: isRegistering
                                        ? "new-password"
                                        : "current-password",
                                })}
                            </div>

                            {!isRegistering && (
                                <div className="account-form-options">
                                    <span className="secure-label">
                                        <LockKeyhole size={13} />
                                        Secure sign in
                                    </span>
                                    <button
                                        type="button"
                                        className="account-resend-link"
                                        onClick={() => resendLink(form.email)}
                                        disabled={loading}
                                    >
                                        Resend verification email
                                    </button>
                                </div>
                            )}

                            {error && (
                                <div className="account-error" role="alert">
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="account-submit"
                                disabled={loading}
                            >
                                <span>
                                    {loading
                                        ? "Please wait..."
                                        : isRegistering
                                          ? "Create account"
                                          : "Sign in"}
                                </span>

                                {!loading && <ArrowRight size={19} />}
                            </button>
                            {verificationNotice && !verificationEmail && (
                                <div className="account-verification-notice" role="status">
                                    {verificationNotice}
                                </div>
                            )}
                                </form>

                                <div className="account-switch">
                                    <span>
                                        {isRegistering
                                            ? "Already have an account?"
                                            : "New to LuxeHub?"}
                                    </span>

                                    <button
                                        type="button"
                                        onClick={switchMode}
                                        disabled={loading}
                                    >
                                        {isRegistering
                                            ? "Sign in"
                                            : "Create an account"}
                                    </button>
                                </div>
                            </>
                        )}

                        <div className="account-bottom">
                            <span>YOUR COMFORT. OUR PRIORITY.</span>
                            <span>PRIVACY · SECURITY · COMFORT</span>
                        </div>
                    </div>
                </section>
            </div>
        </main>
    );
}
