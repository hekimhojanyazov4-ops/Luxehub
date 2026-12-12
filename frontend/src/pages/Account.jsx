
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

import {
    login,
    me,
    register,
    resendVerification,
    verifyEmailCode,
} from "../api/auth";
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
    const [verificationCode, setVerificationCode] = useState("");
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

    const continueAfterSignIn = async () => {
        const user = await me();
        const isStaff = ["ADMIN", "MANAGER"].includes(user.role);

        navigate(
            isStaff ? "/admin" : searchParams.get("next") || "/rooms",
            { replace: true },
        );
    };

    const submit = async (event) => {
        event.preventDefault();

        if (loading) return;

        setLoading(true);
        setError("");

        try {
            if (isRegistering) {
                await register(form);
                setIsRegistering(false);
                setVerificationNotice(
                    "Account created. Sign in with your email and password to receive a 6-digit verification code.",
                );
                return;
            }

            const result = await login({
                username: form.username || form.email,
                password: form.password,
            });

            if (result.verification_required) {
                setVerificationEmail(form.email);
                setVerificationCode("");
                setVerificationNotice(result.detail);
                setForm((current) => ({ ...current, password: "" }));
                return;
            }

            await continueAfterSignIn();
        } catch (requestError) {
            setError(getErrorMessage(requestError));
        } finally {
            setLoading(false);
        }
    };

    const submitVerificationCode = async (event) => {
        event.preventDefault();
        if (loading) return;

        setLoading(true);
        setError("");
        try {
            await verifyEmailCode(verificationEmail, verificationCode);
            await continueAfterSignIn();
        } catch (requestError) {
            setError(getErrorMessage(requestError));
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
                                <h1>Enter your code.</h1>
                                <p>
                                    A 6-digit code was sent to{" "}
                                    <strong>{verificationEmail}</strong>. Enter it
                                    below to verify your email and sign in.
                                </p>
                                {verificationNotice && (
                                    <div className="account-verification-notice" role="status">
                                        {verificationNotice}
                                    </div>
                                )}
                                <form
                                    onSubmit={submitVerificationCode}
                                    className="account-form"
                                >
                                    <label className="account-field">
                                        <span className="account-label">
                                            6-digit verification code
                                        </span>
                                        <span className="account-input-wrap">
                                            <Mail size={18} strokeWidth={1.7} />
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                autoComplete="one-time-code"
                                                pattern="[0-9]{6}"
                                                maxLength={6}
                                                className="account-code-input"
                                                value={verificationCode}
                                                onChange={(event) =>
                                                    setVerificationCode(
                                                        event.target.value
                                                            .replace(/\D/g, "")
                                                            .slice(0, 6),
                                                    )
                                                }
                                                placeholder="000000"
                                                aria-label="6-digit verification code"
                                                required
                                            />
                                        </span>
                                    </label>
                                    {error && (
                                        <div className="account-error" role="alert">
                                            {error}
                                        </div>
                                    )}
                                    <button
                                        type="submit"
                                        className="account-submit"
                                        disabled={loading || verificationCode.length !== 6}
                                    >
                                        <span>
                                            {loading ? "Please wait..." : "Verify code & sign in"}
                                        </span>
                                        {!loading && <ArrowRight size={19} />}
                                    </button>
                                </form>
                                <button
                                    type="button"
                                    className="account-resend-link"
                                    onClick={() => resendLink(verificationEmail)}
                                    disabled={loading}
                                >
                                    Resend verification code
                                </button>
                                <button
                                    type="button"
                                    className="account-verification-back"
                                    onClick={() => {
                                        setVerificationEmail("");
                                        setVerificationCode("");
                                        setVerificationNotice("");
                                        setError("");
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
                                        Resend verification code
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
