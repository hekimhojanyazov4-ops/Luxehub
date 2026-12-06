import { useState } from "react";
import "../css/NavBar.css";
import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import {
  FiUser, FiHome, FiBox, FiBook, FiCalendar, FiSettings
} from 'react-icons/fi';

const NavBar = ({ theme, onThemeChange }) => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleMenu = () => setIsOpen(!isOpen);
  const closeMenu = () => setIsOpen(false);

  const navLinkClass = ({ isActive }) =>
    isActive ? "nav-link active" : "nav-link";

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <NavLink className='navbar-brand-link' to="/" onClick={closeMenu}>
          Luxe<span>Hub</span>
        </NavLink>
      </div>

      {/* Hamburger Toggle Button (Visible only on mobile) */}
      <motion.button
        className={`menu-toggle ${isOpen ? "open" : ""}`}
        onClick={toggleMenu}
        aria-label="Toggle navigation"
        aria-expanded={isOpen}
        whileTap={{ scale: 0.92 }}
      >
        <span></span>
        <span></span>
        <span></span>
      </motion.button>

      {/* Navigation Links & CTA */}
      <ul className={`nav-links ${isOpen ? "active" : ""}`}>
        <li className="nav-item">
          <NavLink to="/" end className={navLinkClass} onClick={closeMenu}>
            <FiHome/>
            Home
          </NavLink>
        </li>
        <li className="nav-item">
          <NavLink to="/rooms" className={navLinkClass} onClick={closeMenu}>
            <FiBox/>
            Suites
          </NavLink>
        </li>
        <li className="nav-item">
          <NavLink to="/reservations" className={navLinkClass} onClick={closeMenu}>
            <FiCalendar />
            Reservations
          </NavLink>
        </li>
        <li className="nav-item">
          <NavLink to="/contact" className={navLinkClass} onClick={closeMenu}>
           <FiUser/> Contact
          </NavLink>
        </li>
        <li className="nav-item">
          <NavLink to="/about" className={navLinkClass} onClick={closeMenu}>
            <FiBook/>
            About
          </NavLink>
        </li>
        <li className="nav-item">
          <NavLink to="/account" className={navLinkClass} onClick={closeMenu}>
            <FiUser/>
            Account
          </NavLink>
        </li>
        <li className="nav-item theme-toggle-item">
          <motion.button
            type="button"
            className="theme-toggle"
            onClick={() => onThemeChange(theme === "dark" ? "light" : "dark")}
            whileTap={{ scale: 0.9 }}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
          </motion.button>
        </li>
        <li className="nav-item">
          <motion.div whileTap={{ scale: 0.96 }}>
            <NavLink className="reservation-btn" to="/rooms" onClick={closeMenu}>
              RESERVE NOW
            </NavLink>
          </motion.div>
        </li>
      </ul>
    </nav>
  );
};

export default NavBar;
