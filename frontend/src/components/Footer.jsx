import { useState } from "react";
import { Link } from "react-router-dom";
import '../css/Footer.css'
import { subscribeToNewsletter } from "../api/rooms";
import {
    FiFacebook,
    FiInstagram,
    FiMail,
    FiMapPin,
    FiPhone,
    FiTwitter,
} from "react-icons/fi";

const EXPLORE_LINKS = [
    { label: "Rooms & Suites", to: "/rooms" },
    { label: "Book A Stay", to: "/booking" },
    { label: "Gallery", to: "/gallery" },
    { label: "Offers", to: "/offers" },
];

const COMPANY_LINKS = [
    { label: "About Us", to: "/about" },
    { label: "Careers", to: "/careers" },
    { label: "Reviews", to: "/reviews" },
    { label: "Contact", to: "/contact" },
];

const SUPPORT_LINKS = [
    { label: "FAQ", to: "/faq" },
    { label: "Privacy Policy", to: "/privacy" },
    { label: "Terms of Service", to: "/terms" },
    { label: "Cancellation Policy", to: "/cancellation" },
];

const SOCIALS = [
    { label: "Facebook", Icon: FiFacebook, href: "https://facebook.com" },
    { label: "Instagram", Icon: FiInstagram, href: "https://instagram.com" },
    { label: "Twitter", Icon: FiTwitter, href: "https://twitter.com" },
];

const Footer = () => {
    const year = new Date().getFullYear();
    const [newsletterMessage, setNewsletterMessage] = useState("");
    const [subscribing, setSubscribing] = useState(false);

    const subscribe = async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const email = String(new FormData(form).get("email") || "");
        setSubscribing(true);
        setNewsletterMessage("");
        try {
            await subscribeToNewsletter(email);
            setNewsletterMessage("Thanks for subscribing.");
            form.reset();
        } catch (error) {
            setNewsletterMessage(
                error.response?.data?.email?.[0] ||
                error.response?.data?.detail ||
                "Subscription failed. Please try again.",
            );
        } finally {
            setSubscribing(false);
        }
    };

    return (
        <footer className="site-footer">
            <div className="footer-top">
                <div className="footer-brand">
                    <p className="footer-logo">
                        Luxe<span>Hub</span>
                    </p>
                    <p className="footer-tagline">
                        Timeless comfort, modern hospitality. Book your stay with us and
                        experience a home away from home.
                    </p>

                    <ul className="footer-contact">
                        <li>
                            <FiMapPin aria-hidden="true" />
                            <span>123 Garden Street, Ashgabat, Turkmenistan</span>
                        </li>
                        <li>
                            <FiPhone aria-hidden="true" />
                            <a href="tel:+99312345678">+993 12 345 678</a>
                        </li>
                        <li>
                            <FiMail aria-hidden="true" />
                            <a href="mailto:hello@luxehub.com">hello@luxehub.com</a>
                        </li>
                    </ul>
                </div>

                <div className="footer-links">
                    <div className="footer-column">
                        <h3>Explore</h3>
                        <ul>
                            {EXPLORE_LINKS.map((link) => (
                                <li key={link.label}>
                                    <Link to={link.to}>{link.label}</Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="footer-column">
                        <h3>Company</h3>
                        <ul>
                            {COMPANY_LINKS.map((link) => (
                                <li key={link.label}>
                                    <Link to={link.to}>{link.label}</Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="footer-column">
                        <h3>Support</h3>
                        <ul>
                            {SUPPORT_LINKS.map((link) => (
                                <li key={link.label}>
                                    <Link to={link.to}>{link.label}</Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
                <form className="email-form" onSubmit={subscribe}>
                    <input
                        type="email"
                        required
                        placeholder="example@mail.ru"
                        name="email"
                        className="email"
                        aria-label="Email address for newsletter"
                    />
                    <button className="email-btn" disabled={subscribing}>
                        {subscribing ? "Submitting..." : "Subscribe"}
                    </button>
                </form>
                {newsletterMessage && <p className="newsletter-message" role="status">{newsletterMessage}</p>}
            </div>

            <div className="footer-bottom">
                <p className="footer-copyright">
                    &copy; {year} LuxeHub. All rights reserved.
                </p>

                <ul className="footer-socials">
                    {SOCIALS.map(({ label, Icon, href }) => (
                        <li key={label}>
                            <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={label}
                            >
                                <Icon aria-hidden="true" />
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
        </footer>
    );
};

export default Footer;