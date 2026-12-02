
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    LuMail,
    LuMessageSquare,
    LuMapPin,
    LuPhone,
    LuClock3,
    LuArrowUpRight,
    LuInstagram,
    LuFacebook,
    LuSend,
    LuCheck,
} from "react-icons/lu";

import { me } from "../api/auth";
import { sendContactMessage } from "../api/contact";
import "../css/Contact.css";

const Contact = () => {
    const [form, setForm] = useState({
        email: "",
        message: "",
    });
    const [authStatus, setAuthStatus] = useState(() =>
        localStorage.getItem("access") ? "checking" : "signed-out",
    );
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState({
        type: "",
        message: "",
    });

    useEffect(() => {
        if (!localStorage.getItem("access")) return undefined;

        let active = true;
        me()
            .then((user) => {
                if (!active) return;
                setForm((current) => ({ ...current, email: user.email }));
                setAuthStatus("authenticated");
            })
            .catch(() => {
                if (!active) return;
                setAuthStatus("signed-out");
            });

        return () => {
            active = false;
        };
    }, []);

    const handleChange = (event) => {
        setForm((current) => ({
            ...current,
            [event.target.name]: event.target.value,
        }));

        setStatus({ type: "", message: "" });
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (authStatus !== "authenticated") {
            setStatus({ type: "error", message: "Sign in to send a message." });
            return;
        }

        setLoading(true);
        setStatus({ type: "", message: "" });

        try {
            await sendContactMessage({ message: form.message });

            setForm((current) => ({ ...current, message: "" }));
            setStatus({
                type: "success",
                message: "Your message has been delivered to LuxeHub support.",
            });
        } catch (error) {
            setStatus({
                type: "error",
                message:
                    error.response?.data?.detail ||
                    error.message ||
                    "Unable to send your message. Please try again.",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="contact-page">
            <div className="contact-background" />

            <div className="contact-container">
                {/* Header */}
                <header className="contact-header">
                    <a href="/" className="contact-brand">
                        <span className="contact-brand-symbol">L</span>
                        <span>LUXEHUB</span>
                    </a>

                    <span className="contact-header-label">
                        WE ARE HERE FOR YOU
                    </span>
                </header>

                {/* Main content */}
                <section className="contact-main">
                    {/* Form */}
                    <div className="contact-form-panel">
                        <div className="contact-eyebrow">
                            <span />
                            LET'S CONNECT
                        </div>

                        <h1>
                            Get in <em>touch.</em>
                        </h1>

                        <p className="contact-intro">
                            Whether you have a question about a reservation,
                            need assistance or simply want to share your
                            thoughts, we'd love to hear from you.
                        </p>

                        {authStatus === "authenticated" ? (
                        <form className="contact-form" onSubmit={handleSubmit}>
                            <div className="contact-field">
                                <label htmlFor="contact-email">
                                    Your account email
                                </label>

                                <div className="contact-input-wrap">
                                    <LuMail />

                                    <input
                                        id="contact-email"
                                        name="email"
                                        type="email"
                                        placeholder="you@example.com"
                                        value={form.email}
                                        readOnly
                                        aria-readonly="true"
                                    />
                                </div>
                            </div>

                            <div className="contact-field">
                                <div className="contact-label-row">
                                    <label htmlFor="contact-message">
                                        Your message
                                    </label>

                                    <span>WE'RE LISTENING</span>
                                </div>

                                <div className="contact-textarea-wrap">
                                    <LuMessageSquare />

                                    <textarea
                                        id="contact-message"
                                        name="message"
                                        placeholder="Tell us how we can help you..."
                                        value={form.message}
                                        onChange={handleChange}
                                        rows={6}
                                        maxLength={2000}
                                        required
                                    />
                                </div>

                                <span className="contact-character-count">
                                    {form.message.length} / 2000
                                </span>
                            </div>

                            {status.message && (
                                <div
                                    className={`contact-status ${status.type}`}
                                    role="status"
                                >
                                    {status.type === "success" ? (
                                        <LuCheck />
                                    ) : (
                                        <LuMessageSquare />
                                    )}

                                    {status.message}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="contact-submit"
                                disabled={loading}
                            >
                                <span>
                                    {loading ? "Sending..." : "Send message"}
                                </span>

                                <LuSend size={18} />
                            </button>

                            <p className="contact-form-note">
                                <LuLockIcon />
                                Your information is treated with care.
                            </p>
                        </form>
                        ) : (
                            <div className="contact-auth-panel" role="status">
                                <span className="contact-eyebrow">
                                    {authStatus === "checking"
                                        ? "CHECKING YOUR ACCOUNT"
                                        : "ACCOUNT REQUIRED"}
                                </span>
                                <p>
                                    {authStatus === "checking"
                                        ? "Please wait while we confirm your sign-in."
                                        : "Sign in to send a message directly to our support team."}
                                </p>
                                {authStatus === "signed-out" && (
                                    <Link
                                        to={`/account?next=${encodeURIComponent("/contact")}`}
                                        className="contact-submit"
                                    >
                                        <span>Sign in to contact us</span>
                                        <LuSend size={18} />
                                    </Link>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Information panel */}
                    <aside className="contact-info-panel">
                        <div className="contact-info-heading">
                            <span>THE LUXEHUB EXPERIENCE</span>

                            <h2>
                                We're always
                                <br />
                                happy to <em>help.</em>
                            </h2>

                            <p>
                                Exceptional hospitality begins with exceptional
                                communication.
                            </p>
                        </div>

                        <div className="contact-info-list">
                            <div className="contact-info-item">
                                <div className="contact-info-icon">
                                    <LuMail />
                                </div>

                                <div>
                                    <span>EMAIL SUPPORT</span>
                                    <h3>Send us an email</h3>
                                    <p>For general inquiries and assistance</p>
                                </div>

                                <LuArrowUpRight className="contact-info-arrow" />
                            </div>

                            <div className="contact-info-item">
                                <div className="contact-info-icon">
                                    <LuPhone />
                                </div>

                                <div>
                                    <span>PHONE SUPPORT</span>
                                    <h3>Speak with our team</h3>
                                    <p>For personal assistance</p>
                                </div>

                                <LuArrowUpRight className="contact-info-arrow" />
                            </div>

                            <div className="contact-info-item">
                                <div className="contact-info-icon">
                                    <LuMapPin />
                                </div>

                                <div>
                                    <span>OUR LOCATION</span>
                                    <h3>Visit LuxeHub</h3>
                                    <p>Discover our hospitality experience</p>
                                </div>

                                <LuArrowUpRight className="contact-info-arrow" />
                            </div>

                            <div className="contact-info-item">
                                <div className="contact-info-icon">
                                    <LuClock3 />
                                </div>

                                <div>
                                    <span>SUPPORT</span>
                                    <h3>We're ready to listen</h3>
                                    <p>Send us a message at any time</p>
                                </div>
                            </div>
                        </div>

                        <div className="contact-info-footer">
                            <div>
                                <span>FOLLOW OUR JOURNEY</span>

                                <div className="contact-socials">
                                    <a
                                        href="https://instagram.com"
                                        target="_blank"
                                        rel="noreferrer"
                                        aria-label="Instagram"
                                    >
                                        <LuInstagram />
                                    </a>

                                    <a
                                        href="https://facebook.com"
                                        target="_blank"
                                        rel="noreferrer"
                                        aria-label="Facebook"
                                    >
                                        <LuFacebook />
                                    </a>
                                </div>
                            </div>

                            <p>
                                YOUR COMFORT.
                                <br />
                                OUR PRIORITY.
                            </p>
                        </div>
                    </aside>
                </section>

                {/* Footer */}
                <footer className="contact-footer">
                    <div className="contact-footer-brand">
                        <span className="contact-footer-symbol">L</span>
                        <span>LUXEHUB</span>
                    </div>

                    <p>Premium stays. Unforgettable moments.</p>

                    <span className="contact-copyright">
                        © 2026 LUXEHUB. ALL RIGHTS RESERVED.
                    </span>
                </footer>
            </div>
        </main>
    );
};

// Small reusable lock icon.
function LuLockIcon() {
    return <span className="contact-lock">●</span>;
}

export default Contact;
