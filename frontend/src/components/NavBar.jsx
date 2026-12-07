import { useState } from "react";
import "../css/NavBar.css";
import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import logo from '../assets/logo.png'
import {
    FiBook,
    FiCalendar,
    FiChevronDown,
    FiHeart,
    FiHome,
    FiUser,
    FiBox,
} from "react-icons/fi";

const navigationGroups = [
    {
        label: "Discover",
        links: [
            { label: "Home", to: "/", Icon: FiHome, end: true },
            { label: "About", to: "/about", Icon: FiBook },
        ],
    },
    {
        label: "Stay",
        links: [
            { label: "Suites", to: "/rooms", Icon: FiBox },
            { label: "Reservations", to: "/reservations", Icon: FiCalendar },
            { label: "Favorites", to: "/favorites", Icon: FiHeart },
        ],
    },
    {
        label: "More",
        links: [
            { label: "Contact", to: "/contact", Icon: FiUser },
            { label: "Account", to: "/account", Icon: FiUser },
        ],
    },
];

const NavBar = ({ theme, onThemeChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [openDropdown, setOpenDropdown] = useState("");

    const closeMenu = () => {
        setIsOpen(false);
        setOpenDropdown("");
    };

    const handleEscape = (event) => {
        if (event.key !== "Escape") return;

        const dropdownToggle = event.target
            .closest(".nav-dropdown")
            ?.querySelector(".nav-dropdown-toggle");
        const menuToggle = event.currentTarget.querySelector(".menu-toggle");

        closeMenu();
        (dropdownToggle || menuToggle)?.focus();
    };

    const navLinkClass = ({ isActive }) =>
        isActive ? "nav-dropdown-link active" : "nav-dropdown-link";

    return (
        <nav
            className="navbar"
            aria-label="Main navigation"
            onKeyDown={handleEscape}
        >
            <div className="navbar-brand">
                <div className="brand">L</div>
                <NavLink
                    className="navbar-brand-link"
                    to="/"
                    onClick={closeMenu}
                >
                    {/* <img className="navbar-brand-logo" src={logo} /> */}
                    <div className="logo">
                        Luxe<span>Hub</span>
                    </div>
                    <span className="logo-text">
                        Premium Collection
                    </span>
                </NavLink>
            </div>

            <motion.button
                type="button"
                className={`menu-toggle ${isOpen ? "open" : ""}`}
                onClick={() => setIsOpen((current) => !current)}
                aria-label={isOpen ? "Close navigation" : "Open navigation"}
                aria-expanded={isOpen}
                whileTap={{ scale: 0.92 }}
            >
                <span />
                <span />
                <span />
            </motion.button>

            <ul className={`nav-links ${isOpen ? "active" : ""}`}>
                {navigationGroups.map((group) => {
                    const isExpanded = openDropdown === group.label;
                    const menuId = `nav-dropdown-${group.label.toLowerCase()}`;

                    return (
                        <li
                            className={`nav-item nav-dropdown ${
                                isExpanded ? "is-open" : ""
                            }`}
                            key={group.label}
                        >
                            <button
                                type="button"
                                className="nav-link nav-dropdown-toggle"
                                aria-expanded={isExpanded}
                                aria-controls={menuId}
                                onClick={() =>
                                    setOpenDropdown((current) =>
                                        current === group.label
                                            ? ""
                                            : group.label,
                                    )
                                }
                            >
                                {group.label}
                                <FiChevronDown aria-hidden="true" />
                            </button>

                            <ul className="nav-dropdown-menu" id={menuId}>
                                {group.links.map(({ label, to, Icon, end }) => (
                                    <li key={to}>
                                        <NavLink
                                            to={to}
                                            end={end}
                                            className={navLinkClass}
                                            onClick={closeMenu}
                                        >
                                            <Icon aria-hidden="true" />
                                            {label}
                                        </NavLink>
                                    </li>
                                ))}
                            </ul>
                        </li>
                    );
                })}

                <li className="nav-item theme-toggle-item">
                    <motion.button
                        type="button"
                        className="theme-toggle"
                        onClick={() =>
                            onThemeChange(theme === "dark" ? "light" : "dark")
                        }
                        whileTap={{ scale: 0.9 }}
                        aria-label={`Switch to ${
                            theme === "dark" ? "light" : "dark"
                        } mode`}
                        title={`Switch to ${
                            theme === "dark" ? "light" : "dark"
                        } mode`}
                    >
                        {theme === "dark" ? (
                            <Sun size={17} />
                        ) : (
                            <Moon size={17} />
                        )}
                        <span>
                            {theme === "dark" ? "Light mode" : "Dark mode"}
                        </span>
                    </motion.button>
                </li>

                <li className="nav-item">
                    <motion.div whileTap={{ scale: 0.96 }}>
                        <NavLink
                            className="reservation-btn"
                            to="/rooms"
                            onClick={closeMenu}
                        >
                            RESERVE NOW
                        </NavLink>
                    </motion.div>
                </li>
            </ul>
        </nav>
    );
};

export default NavBar;
