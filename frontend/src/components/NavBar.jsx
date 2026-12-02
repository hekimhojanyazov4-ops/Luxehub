import { useState } from "react";
import "../css/Navbar.css";
import { NavLink } from "react-router-dom";
import {
  FiUser, FiHome, FiBox, FiBook, FiCalendar
} from 'react-icons/fi';

const NavBar = () => {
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
      <button
        className={`menu-toggle ${isOpen ? "open" : ""}`}
        onClick={toggleMenu}
        aria-label="Toggle navigation"
        aria-expanded={isOpen}
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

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
        <li className="nav-item">
          <NavLink className="reservation-btn" to="/rooms" onClick={closeMenu}>
            RESERVE NOW
          </NavLink>
        </li>
      </ul>
    </nav>
  );
};

export default NavBar;
