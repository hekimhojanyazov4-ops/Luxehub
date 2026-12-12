import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Mail, ShieldCheck } from "lucide-react";

import { resendVerification, verifyEmail } from "../api/auth";
import "../css/VerifyEmail.css";

function getErrorMessage(error) {
    const data = error.response?.data;
    return data?.detail || error.message || "Unable to verify this email address.";
}

export default function VerifyEmail() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get("token") || "";
    const [result, setResult] = useState({
        token: "",
        status: "checking",
        message: "",
    });
    const [email, setEmail] = useState("");
    const [resending, setResending] = useState(false);
    const [resendMessage, setResendMessage] = useState("");
    const [resendError, setResendError] = useState(false);

    useEffect(() => {
        if (!token) return undefined;

        let active = true;
        verifyEmail(token)
            .then((response) => {
                if (!active) return;
                setResult({
                    token,
                    status: "verified",
                    message: response.detail,
                });
            })
            .catch((error) => {
                if (!active) return;
                setResult({
                    token,
                    status: "invalid",
                    message: getErrorMessage(error),
                });
            });

        return () => {
            active = false;
        };
    }, [token]);

    const handleResend = async (event) => {
        event.preventDefault();
        setResending(true);
        setResendError(false);
        setResendMessage("");
        try {
            const response = await resendVerification(email);
            setResendMessage(response.detail);
        } catch (error) {
            setResendError(true);
            setResendMessage(getErrorMessage(error));
        } finally {
            setResending(false);
        }
    };

    const currentResult = token
        ? result.token === token
            ? result
            : { status: "checking", message: "" }
        : {
              status: "invalid",
              message: "This verification link is missing its token.",
          };
    const verified = currentResult.status === "verified";

    return (
        <main className="verify-email-page">
            <section className="verify-email-card">
                <div className="verify-email-icon">
                    {verified ? <CheckCircle2 size={24} /> : <ShieldCheck size={24} />}
                </div>
                <span className="verify-email-eyebrow">
                    {verified ? "EMAIL CONFIRMED" : "ACCOUNT VERIFICATION"}
                </span>
                <h1>
                    {currentResult.status === "checking"
                        ? "Verifying your email..."
                        : verified
                          ? "You're all set."
                          : "We couldn't verify this link."}
                </h1>
                <p>
                    {currentResult.status === "checking"
                        ? "Please wait while we confirm your email address."
                        : currentResult.message}
                </p>

                {currentResult.status === "checking" && (
                    <span className="verify-email-spinner" aria-label="Verifying" />
                )}

                {verified && (
                    <Link to="/account">
                        Sign in to your account <ArrowRight size={16} />
                    </Link>
                )}

                {!verified && currentResult.status !== "checking" && (
                    <form className="verify-email-resend" onSubmit={handleResend}>
                        <label htmlFor="verification-resend-email">
                            Request a 6-digit verification code
                        </label>
                        <input
                            id="verification-resend-email"
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="you@example.com"
                            autoComplete="email"
                            required
                        />
                        <button type="submit" disabled={resending}>
                            {resending ? "Sending..." : "Resend verification code"}
                        </button>
                        {resendMessage && (
                            <span
                                className={`verify-email-feedback ${resendError ? "error" : ""}`}
                                role="status"
                            >
                                {resendMessage}
                            </span>
                        )}
                        <Link to="/account">
                            Return to sign in <Mail size={14} />
                        </Link>
                    </form>
                )}
            </section>
        </main>
    );
}
