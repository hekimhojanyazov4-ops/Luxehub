
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

import {
    FiCalendar,
    FiUsers,
    FiArrowRight,
    FiChevronLeft,
    FiChevronRight,
    FiMapPin,
    FiStar,
    FiCheck,
} from "react-icons/fi";

import heroBg from "../assets/hotel/heroBg.jpg";
import "../css/Home.css";

const today = new Date();
today.setMinutes(today.getMinutes() - today.getTimezoneOffset());

const minimumDate = today.toISOString().slice(0, 10);

function getNextDate(dateString) {
    if (!dateString) return minimumDate;

    const date = new Date(`${dateString}T00:00:00`);
    date.setDate(date.getDate() + 1);

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
    ].join("-");
}

const experiences = [
    {
        id: 1,
        category: "ACCOMMODATION",
        title: "Exceptional Suites",
        description:
            "Discover beautifully designed spaces where thoughtful details and exceptional comfort come together.",
        image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=85",
        number: "01",
    },
    {
        id: 2,
        category: "RELAXATION",
        title: "A World of Wellness",
        description:
            "Take time for yourself with peaceful surroundings and an atmosphere designed for relaxation.",
        image: "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=85",
        number: "02",
    },
    {
        id: 3,
        category: "DINING",
        title: "Moments Worth Savoring",
        description:
            "Enjoy memorable dining experiences in an elegant and welcoming atmosphere.",
        image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=85",
        number: "03",
    },
];

const testimonials = [
    {
        quote: "An exceptional experience from the first moment. Every detail made the stay feel special.",
        author: "Guest experience",
        location: "A memorable stay",
    },
    {
        quote: "Beautiful surroundings, thoughtful details and a truly welcoming atmosphere.",
        author: "Guest experience",
        location: "A relaxing escape",
    },
    {
        quote: "The perfect place to slow down, enjoy comfort and create wonderful memories.",
        author: "Guest experience",
        location: "A special occasion",
    },
];

const revealVariants = {
    hidden: { opacity: 0, y: 45 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] },
    },
};

function useScrollReveal() {
    useEffect(() => {
        const elements = document.querySelectorAll(".reveal");

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            {
                threshold: 0.12,
                rootMargin: "0px 0px -50px 0px",
            },
        );

        elements.forEach((element) => observer.observe(element));

        return () => observer.disconnect();
    }, []);
}

function BookingForm() {
    const navigate = useNavigate();

    const [guests, setGuests] = useState(1);
    const [checkIn, setCheckIn] = useState("");
    const [checkOut, setCheckOut] = useState("");
    const [error, setError] = useState("");

    const searchRooms = (event) => {
        event.preventDefault();

        if (!checkIn || !checkOut) {
            setError("Please select both check-in and check-out dates.");
            return;
        }

        if (checkOut <= checkIn) {
            setError("Check-out must be after check-in.");
            return;
        }

        setError("");

        const params = new URLSearchParams({
            guests: String(guests),
            check_in: checkIn,
            check_out: checkOut,
        });

        navigate(`/rooms?${params.toString()}`);
    };

    return (
        <form className="booking-card" onSubmit={searchRooms}>
            <div className="booking-heading">
                <span className="section-eyebrow">PLAN YOUR STAY</span>
                <h2>Find your escape.</h2>
                <p>Choose your dates and discover your next stay.</p>
            </div>

            <div className="booking-dates">
                <div className="booking-field">
                    <label htmlFor="check-in">CHECK IN</label>

                    <div className="booking-input">
                        <FiCalendar />

                        <input
                            id="check-in"
                            name="check_in"
                            type="date"
                            min={minimumDate}
                            value={checkIn}
                            onChange={(event) => {
                                const value = event.target.value;
                                setCheckIn(value);

                                if (checkOut && checkOut <= value) {
                                    setCheckOut("");
                                }

                                setError("");
                            }}
                            required
                        />
                    </div>
                </div>

                <div className="booking-field">
                    <label htmlFor="check-out">CHECK OUT</label>

                    <div className="booking-input">
                        <FiCalendar />

                        <input
                            id="check-out"
                            name="check_out"
                            type="date"
                            min={getNextDate(checkIn)}
                            value={checkOut}
                            onChange={(event) => {
                                setCheckOut(event.target.value);
                                setError("");
                            }}
                            required
                        />
                    </div>
                </div>
            </div>

            <div className="booking-field">
                <label htmlFor="guest-count">GUESTS</label>

                <div className="booking-input">
                    <FiUsers />

                    <select
                        id="guest-count"
                        value={guests}
                        onChange={(event) =>
                            setGuests(Number(event.target.value))
                        }
                    >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((number) => (
                            <option key={number} value={number}>
                                {number} {number === 1 ? "Guest" : "Guests"}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {error && (
                <p className="booking-error" role="alert">
                    {error}
                </p>
            )}

            <button className="booking-submit" type="submit">
                <span>Explore available rooms</span>
                <FiArrowRight />
            </button>

            <p className="booking-note">
                <FiCheck /> Your stay starts with a simple search.
            </p>
        </form>
    );
}

function ExperienceCarousel() {
    const [activeIndex, setActiveIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const reduceMotion = useReducedMotion();

    const next = () => {
        setActiveIndex((current) => (current + 1) % experiences.length);
    };

    const previous = () => {
        setActiveIndex(
            (current) =>
                (current - 1 + experiences.length) % experiences.length,
        );
    };

    useEffect(() => {
        if (paused || reduceMotion) return;

        const timer = window.setInterval(next, 5500);

        return () => window.clearInterval(timer);
    }, [paused, reduceMotion]);

    return (
        <div
            className="experience-carousel"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                    setPaused(false);
                }
            }}
        >
            <div className="experience-stage">
                <AnimatePresence mode="wait">
                    <motion.article
                        key={experiences[activeIndex].id}
                        className="experience-slide"
                        initial={
                            reduceMotion
                                ? false
                                : { opacity: 0, x: 45, rotateY: -8 }
                        }
                        animate={{ opacity: 1, x: 0, rotateY: 0 }}
                        exit={
                            reduceMotion
                                ? undefined
                                : { opacity: 0, x: -35, rotateY: 7 }
                        }
                        transition={{ duration: 0.65, ease: "easeInOut" }}
                    >
                        <div className="experience-image-wrap">
                            <img
                                src={experiences[activeIndex].image}
                                alt={experiences[activeIndex].title}
                                className="experience-image"
                                loading="lazy"
                            />

                            <span className="experience-number">
                                {experiences[activeIndex].number}
                            </span>
                        </div>

                        <div className="experience-content">
                            <span className="section-eyebrow">
                                {experiences[activeIndex].category}
                            </span>

                            <h3>{experiences[activeIndex].title}</h3>

                            <p>{experiences[activeIndex].description}</p>

                            <Link to="/rooms" className="text-link">
                                Discover more <FiArrowRight />
                            </Link>
                        </div>
                    </motion.article>
                </AnimatePresence>
            </div>

            <div className="carousel-controls">
                <span className="carousel-counter">
                    0{activeIndex + 1} <span>/</span> 0{experiences.length}
                </span>

                <div className="carousel-dots">
                    {experiences.map((item, index) => (
                        <button
                            key={item.id}
                            className={`carousel-dot ${activeIndex === index ? "active" : ""}`}
                            onClick={() => setActiveIndex(index)}
                            aria-label={`Show ${item.title}`}
                            aria-current={
                                activeIndex === index ? "true" : undefined
                            }
                        />
                    ))}
                </div>

                <div className="carousel-arrows">
                    <button onClick={previous} aria-label="Previous experience">
                        <FiChevronLeft />
                    </button>

                    <button onClick={next} aria-label="Next experience">
                        <FiChevronRight />
                    </button>
                </div>
            </div>
        </div>
    );
}

function Testimonials() {
    const [active, setActive] = useState(0);
    const testimonial = testimonials[active];

    return (
        <section className="testimonial-section reveal">
            <span className="section-eyebrow">GUEST IMPRESSIONS</span>

            <div
                className="testimonial-stars"
                aria-label="Five decorative stars"
            >
                {[1, 2, 3, 4, 5].map((star) => (
                    <FiStar key={star} />
                ))}
            </div>

            <AnimatePresence mode="wait">
                <motion.div
                    key={active}
                    className="testimonial-content"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -15 }}
                    transition={{ duration: 0.35 }}
                >
                    <blockquote>“{testimonial.quote}”</blockquote>
                    <h4>{testimonial.author}</h4>
                    <p>{testimonial.location}</p>
                </motion.div>
            </AnimatePresence>

            <div className="testimonial-dots">
                {testimonials.map((item, index) => (
                    <button
                        key={item.location}
                        onClick={() => setActive(index)}
                        className={active === index ? "active" : ""}
                        aria-label={`Show testimonial ${index + 1}`}
                    />
                ))}
            </div>
        </section>
    );
}

export default function Home() {
    useScrollReveal();

    const reduceMotion = useReducedMotion();
    const heroRef = useRef(null);

    const [pointer, setPointer] = useState({ x: 0, y: 0 });

    const handleHeroPointer = (event) => {
        if (reduceMotion || window.matchMedia("(pointer: coarse)").matches)
            return;

        const rect = heroRef.current.getBoundingClientRect();

        setPointer({
            x: (event.clientX - rect.left) / rect.width - 0.5,
            y: (event.clientY - rect.top) / rect.height - 0.5,
        });
    };

    return (
        <main className="home-page">
            {/* HERO */}
            <section
                className="home-hero"
                ref={heroRef}
                onPointerMove={handleHeroPointer}
                onPointerLeave={() => setPointer({ x: 0, y: 0 })}
                style={{
                    "--hero-x": `${pointer.x * 12}px`,
                    "--hero-y": `${pointer.y * 12}px`,
                }}
            >
                <div className="hero-background">
                    <img src={heroBg} alt="" fetchPriority="high" />
                </div>

                <div className="hero-shade" />

                <div className="hero-inner">
                    <motion.div
                        className="hero-copy"
                        initial={reduceMotion ? false : { opacity: 0, y: 45 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 1, ease: "easeOut" }}
                    >
                        <span className="hero-eyebrow">
                            <span /> THE ART OF HOSPITALITY
                        </span>

                        <h1>
                            Discover the
                            <br />
                            art of <em>living</em>
                            <br />
                            beautifully.
                        </h1>

                        <p>
                            Where timeless elegance meets exceptional comfort.
                            Discover remarkable spaces, thoughtful service and
                            moments worth remembering.
                        </p>

                        <div className="hero-actions">
                            <Link to="/rooms" className="hero-primary-btn">
                                Discover our rooms <FiArrowRight />
                            </Link>

                            <a
                                href="#experiences"
                                className="hero-secondary-btn"
                            >
                                Explore experiences
                            </a>
                        </div>

                        <div className="hero-location">
                            <FiMapPin />
                            <span>AN EXPERIENCE BEYOND EXPECTATIONS</span>
                        </div>
                    </motion.div>

                    <motion.div
                        className="hero-booking"
                        initial={reduceMotion ? false : { opacity: 0, x: 45 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 1, delay: 0.25 }}
                    >
                        <BookingForm />
                    </motion.div>
                </div>

                <div className="hero-bottom">
                    <span>01 — DISCOVER LUXEHUB</span>
                    <a href="#experiences">SCROLL TO EXPLORE ↓</a>
                </div>

                <div
                    className="hero-orbit"
                    style={{
                        transform: `translate3d(var(--hero-x), var(--hero-y), 0) rotateX(${pointer.y * -8}deg) rotateY(${pointer.x * 8}deg)`,
                    }}
                />
            </section>

            {/* INTRODUCTION */}
            <section className="intro-section reveal">
                <span className="section-eyebrow">WELCOME TO LUXEHUB</span>

                <h2>
                    More than a stay.
                    <br />
                    <em>A feeling that stays with you.</em>
                </h2>

                <p>
                    At LuxeHub, we believe the finest experiences are created
                    through thoughtful details, exceptional surroundings and
                    genuine hospitality.
                </p>

                <Link to="/about" className="text-link">
                    Our story <FiArrowRight />
                </Link>
            </section>

            {/* EXPERIENCES CAROUSEL */}
            <section className="experiences-section" id="experiences">
                <div className="section-heading reveal">
                    <div>
                        <span className="section-eyebrow">EXPLORE LUXEHUB</span>
                        <h2>
                            Designed for <em>every moment.</em>
                        </h2>
                    </div>

                    <p>
                        From peaceful retreats to memorable experiences,
                        discover what makes every stay special.
                    </p>
                </div>

                <div className="reveal">
                    <ExperienceCarousel />
                </div>
            </section>

            {/* HIGHLIGHTS */}
            <section className="highlights-section">
                <div className="highlights-image reveal">
                    <img
                        src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85"
                        alt="Elegant luxury hotel interior"
                        loading="lazy"
                    />
                    <div className="highlights-image-caption">
                        THE ART OF REFINED LIVING
                    </div>
                </div>

                <div className="highlights-copy reveal">
                    <span className="section-eyebrow">
                        THE LUXEHUB DIFFERENCE
                    </span>

                    <h2>
                        Every detail
                        <br />
                        has a <em>purpose.</em>
                    </h2>

                    <p>
                        Comfort is more than a beautiful room. It's the feeling
                        of being welcomed, the ease of every moment and the
                        freedom to enjoy your time exactly as you wish.
                    </p>

                    <div className="highlight-point">
                        <FiCheck />
                        <span>Thoughtfully designed spaces</span>
                    </div>

                    <div className="highlight-point">
                        <FiCheck />
                        <span>Comfort-focused experiences</span>
                    </div>

                    <div className="highlight-point">
                        <FiCheck />
                        <span>Simple and convenient reservations</span>
                    </div>

                    <Link to="/rooms" className="text-link">
                        Find your perfect stay <FiArrowRight />
                    </Link>
                </div>
            </section>

            {/* TESTIMONIALS */}
            <Testimonials />

            {/* FINAL CTA */}
            <section className="final-cta reveal">
                <div className="final-cta-overlay" />

                <div className="final-cta-content">
                    <span className="section-eyebrow">
                        YOUR NEXT CHAPTER BEGINS HERE
                    </span>

                    <h2>
                        Make room for
                        <br />
                        <em>something extraordinary.</em>
                    </h2>

                    <p>Your next memorable stay is just a reservation away.</p>

                    <Link to="/rooms" className="hero-primary-btn">
                        Reserve your stay <FiArrowRight />
                    </Link>
                </div>
            </section>
        </main>
    );
}
