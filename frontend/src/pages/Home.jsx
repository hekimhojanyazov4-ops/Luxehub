
import { useCallback, useEffect, useRef, useState } from "react";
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
        image: "https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1400&q=85",
        number: "01",
    },
    {
        id: 2,
        category: "RELAXATION",
        title: "A World of Wellness",
        description:
            "Take time for yourself with peaceful surroundings and an atmosphere designed for relaxation.",
        image: "https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1400&q=85",
        number: "02",
    },
    {
        id: 3,
        category: "DINING",
        title: "Moments Worth Savoring",
        description:
            "Enjoy memorable dining experiences in an elegant and welcoming atmosphere.",
        image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1400&q=85",
        number: "03",
    },
    {
        id: 4,
        category: "ARCHITECTURE",
        title: "Spaces That Inspire",
        description:
            "Experience a thoughtful balance of contemporary design, timeless character and inviting spaces.",
        image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85",
        number: "04",
    },
];

const heroMessages = [
    {
        id: 1,
        title: "A stay designed around you.",
        description: "Enjoy comfort, elegance and thoughtful hospitality.",
    },
    {
        id: 2,
        title: "Make every moment count.",
        description: "Discover spaces made for unforgettable experiences.",
    },
    {
        id: 3,
        title: "Your comfort comes first.",
        description: "Every detail is considered, so you can simply relax.",
    },
    {
        id: 4,
        title: "A better way to stay.",
        description: "Find your place to unwind and feel at home.",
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

const easeOut = [0.22, 1, 0.36, 1];

const fadeUp = {
    hidden: {
        opacity: 0,
        y: 40,
        filter: "blur(5px)",
    },
    visible: {
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        transition: {
            duration: 0.8,
            ease: easeOut,
        },
    },
};

const staggerContainer = {
    hidden: {},
    visible: {
        transition: {
            staggerChildren: 0.12,
            delayChildren: 0.1,
        },
    },
};

/* =========================================
   SCROLL REVEAL
========================================= */

function useScrollReveal() {
    useEffect(() => {
        const elements = document.querySelectorAll(".reveal");

        if (!("IntersectionObserver" in window)) {
            elements.forEach((element) => element.classList.add("is-visible"));
            return;
        }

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
                rootMargin: "0px 0px -45px 0px",
            },
        );

        elements.forEach((element) => observer.observe(element));

        return () => observer.disconnect();
    }, []);
}

/* =========================================
   BOOKING FORM
========================================= */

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
        <motion.form
            className="booking-card"
            onSubmit={searchRooms}
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            whileHover={{
                y: -6,
                transition: { duration: 0.35, ease: easeOut },
            }}
        >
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

            <AnimatePresence>
                {error && (
                    <motion.p
                        className="booking-error"
                        role="alert"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                    >
                        {error}
                    </motion.p>
                )}
            </AnimatePresence>

            <motion.button
                className="booking-submit"
                type="submit"
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.975 }}
            >
                <span>Explore available rooms</span>
                <FiArrowRight />
            </motion.button>

            <p className="booking-note">
                <FiCheck /> Your stay starts with a simple search.
            </p>
        </motion.form>
    );
}

/* =========================================
   HERO MINI TEXT CAROUSEL
========================================= */

function HeroTextCarousel() {
    const [activeIndex, setActiveIndex] = useState(0);
    const [paused, setPaused] = useState(false);

    const reduceMotion = useReducedMotion();
    const activeMessage = heroMessages[activeIndex];

    const next = useCallback(() => {
        setActiveIndex((current) => (current + 1) % heroMessages.length);
    }, []);

    const previous = useCallback(() => {
        setActiveIndex(
            (current) =>
                (current - 1 + heroMessages.length) % heroMessages.length,
        );
    }, []);

    useEffect(() => {
        if (paused || reduceMotion) return undefined;

        const timer = window.setInterval(next, 4500);

        return () => window.clearInterval(timer);
    }, [paused, reduceMotion, next]);

    return (
        <div
            className="hero-mini-carousel"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            aria-label="LuxeHub highlights"
        >
            <div className="hero-mini-carousel-content">
                <span className="hero-mini-indicator">
                    <span />A LITTLE MORE TO DISCOVER
                </span>

                <div className="hero-mini-text">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeMessage.id}
                            initial={
                                reduceMotion ? false : { opacity: 0, y: 12 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                                reduceMotion
                                    ? undefined
                                    : { opacity: 0, y: -12 }
                            }
                            transition={{
                                duration: 0.4,
                                ease: easeOut,
                            }}
                        >
                            <h3>{activeMessage.title}</h3>
                            <p>{activeMessage.description}</p>
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>

            <div className="hero-mini-controls">
                <span className="hero-mini-counter">
                    0{activeIndex + 1}
                    <span>/</span>0{heroMessages.length}
                </span>

                <div className="hero-mini-arrows">
                    <button
                        type="button"
                        onClick={previous}
                        aria-label="Previous highlight"
                    >
                        <FiChevronLeft />
                    </button>

                    <button
                        type="button"
                        onClick={next}
                        aria-label="Next highlight"
                    >
                        <FiChevronRight />
                    </button>
                </div>
            </div>

            <div className="hero-mini-progress">
                {heroMessages.map((message, index) => (
                    <button
                        key={message.id}
                        type="button"
                        className={activeIndex === index ? "active" : ""}
                        onClick={() => setActiveIndex(index)}
                        aria-label={`Show highlight ${index + 1}`}
                        aria-current={
                            activeIndex === index ? "true" : undefined
                        }
                    />
                ))}
            </div>
        </div>
    );
}

/* =========================================
   PREMIUM 3D EXPERIENCE CAROUSEL
========================================= */

function ExperienceCarousel() {
    const [activeIndex, setActiveIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const [direction, setDirection] = useState(1);
    const [tilt, setTilt] = useState({ x: 0, y: 0 });

    const touchStartX = useRef(null);
    const reduceMotion = useReducedMotion();

    const activeExperience = experiences[activeIndex];

    const goTo = useCallback(
        (index) => {
            setDirection(index > activeIndex ? 1 : -1);
            setActiveIndex((index + experiences.length) % experiences.length);
            setTilt({ x: 0, y: 0 });
        },
        [activeIndex],
    );

    const next = useCallback(() => {
        setDirection(1);
        setActiveIndex((current) => (current + 1) % experiences.length);
        setTilt({ x: 0, y: 0 });
    }, []);

    const previous = useCallback(() => {
        setDirection(-1);
        setActiveIndex(
            (current) =>
                (current - 1 + experiences.length) % experiences.length,
        );
        setTilt({ x: 0, y: 0 });
    }, []);

    useEffect(() => {
        if (paused || reduceMotion) return undefined;

        const timer = window.setInterval(next, 6000);

        return () => window.clearInterval(timer);
    }, [paused, reduceMotion, next]);

    const handleKeyDown = (event) => {
        if (event.key === "ArrowRight") next();
        if (event.key === "ArrowLeft") previous();
    };

    const handleImagePointer = (event) => {
        if (reduceMotion || window.matchMedia("(pointer: coarse)").matches) {
            return;
        }

        const rect = event.currentTarget.getBoundingClientRect();

        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;

        setTilt({
            x: y * -7,
            y: x * 9,
        });
    };

    const resetTilt = () => setTilt({ x: 0, y: 0 });

    const handleTouchStart = (event) => {
        touchStartX.current = event.touches[0].clientX;
    };

    const handleTouchEnd = (event) => {
        if (touchStartX.current === null) return;

        const difference =
            touchStartX.current - event.changedTouches[0].clientX;

        if (Math.abs(difference) > 55) {
            if (difference > 0) next();
            else previous();
        }

        touchStartX.current = null;
    };

    const slideVariants = {
        enter: (directionValue) => ({
            opacity: 0,
            x: directionValue > 0 ? 90 : -90,
            rotateY: directionValue > 0 ? -12 : 12,
            scale: 0.94,
            filter: "blur(8px)",
        }),
        center: {
            opacity: 1,
            x: 0,
            rotateY: 0,
            scale: 1,
            filter: "blur(0px)",
        },
        exit: (directionValue) => ({
            opacity: 0,
            x: directionValue > 0 ? -70 : 70,
            rotateY: directionValue > 0 ? 10 : -10,
            scale: 0.96,
            filter: "blur(6px)",
        }),
    };

    return (
        <div
            className="experience-carousel"
            tabIndex={0}
            aria-label="LuxeHub experiences carousel"
            onKeyDown={handleKeyDown}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => {
                setPaused(false);
                resetTilt();
            }}
            onFocus={() => setPaused(true)}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                    setPaused(false);
                }
            }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
        >
            <div className="experience-stage">
                <AnimatePresence initial={false} custom={direction} mode="wait">
                    <motion.article
                        key={activeExperience.id}
                        className="experience-slide"
                        custom={direction}
                        variants={slideVariants}
                        initial={reduceMotion ? false : "enter"}
                        animate="center"
                        exit={reduceMotion ? undefined : "exit"}
                        transition={{
                            duration: reduceMotion ? 0 : 0.75,
                            ease: easeOut,
                        }}
                    >
                        <motion.div
                            className="experience-image-wrap"
                            onPointerMove={handleImagePointer}
                            onPointerLeave={resetTilt}
                            animate={{
                                rotateX: reduceMotion ? 0 : tilt.x,
                                rotateY: reduceMotion ? 0 : tilt.y,
                            }}
                            transition={{
                                type: "spring",
                                stiffness: 120,
                                damping: 18,
                            }}
                            style={{ transformStyle: "preserve-3d" }}
                        >
                            <motion.img
                                key={activeExperience.image}
                                src={activeExperience.image}
                                alt={activeExperience.title}
                                className="experience-image"
                                loading="lazy"
                                initial={reduceMotion ? false : { scale: 1.12 }}
                                animate={{ scale: 1 }}
                                transition={{
                                    duration: 1.1,
                                    ease: easeOut,
                                }}
                            />

                            <div className="experience-image-shade" />

                            <span className="experience-number">
                                {activeExperience.number}
                            </span>

                            <span className="experience-image-label">
                                THE LUXEHUB EXPERIENCE
                            </span>

                            <div className="experience-image-corner">
                                <FiArrowRight />
                            </div>
                        </motion.div>

                        <motion.div
                            className="experience-content"
                            variants={staggerContainer}
                            initial="hidden"
                            animate="visible"
                        >
                            <motion.span
                                className="section-eyebrow"
                                variants={fadeUp}
                            >
                                {activeExperience.category}
                            </motion.span>

                            <motion.h3 variants={fadeUp}>
                                {activeExperience.title}
                            </motion.h3>

                            <motion.p variants={fadeUp}>
                                {activeExperience.description}
                            </motion.p>

                            <motion.div variants={fadeUp}>
                                <Link to="/rooms" className="text-link">
                                    Discover more <FiArrowRight />
                                </Link>
                            </motion.div>

                            <motion.div
                                className="experience-content-index"
                                variants={fadeUp}
                            >
                                <span>{activeExperience.number}</span>
                                <span className="experience-index-line" />
                                <span>0{experiences.length}</span>
                            </motion.div>
                        </motion.div>
                    </motion.article>
                </AnimatePresence>
            </div>

            <div className="carousel-controls">
                <span className="carousel-counter">
                    0{activeIndex + 1}
                    <span>/</span>0{experiences.length}
                </span>

                <div
                    className="carousel-dots"
                    aria-label="Choose an experience"
                >
                    {experiences.map((item, index) => (
                        <button
                            key={item.id}
                            type="button"
                            className={`carousel-dot ${
                                activeIndex === index ? "active" : ""
                            }`}
                            onClick={() => goTo(index)}
                            aria-label={`Show ${item.title}`}
                            aria-current={
                                activeIndex === index ? "true" : undefined
                            }
                        />
                    ))}
                </div>

                <div className="carousel-arrows">
                    <motion.button
                        type="button"
                        onClick={previous}
                        aria-label="Previous experience"
                        whileHover={reduceMotion ? undefined : { x: -3 }}
                        whileTap={{ scale: 0.92 }}
                    >
                        <FiChevronLeft />
                    </motion.button>

                    <motion.button
                        type="button"
                        onClick={next}
                        aria-label="Next experience"
                        whileHover={reduceMotion ? undefined : { x: 3 }}
                        whileTap={{ scale: 0.92 }}
                    >
                        <FiChevronRight />
                    </motion.button>
                </div>
            </div>

            <div
                className={`carousel-progress ${
                    paused || reduceMotion ? "is-paused" : ""
                }`}
                key={`${activeIndex}-${paused}`}
            >
                <span />
            </div>
        </div>
    );
}

/* =========================================
   TESTIMONIALS
========================================= */

function Testimonials() {
    const [active, setActive] = useState(0);
    const reduceMotion = useReducedMotion();

    const testimonial = testimonials[active];

    return (
        <section className="testimonial-section reveal">
            <span className="section-eyebrow">GUEST IMPRESSIONS</span>

            <div
                className="testimonial-stars"
                aria-label="Five decorative stars"
            >
                {[1, 2, 3, 4, 5].map((star, index) => (
                    <motion.span
                        key={star}
                        initial={
                            reduceMotion
                                ? false
                                : {
                                      opacity: 0,
                                      scale: 0.5,
                                      rotate: -25,
                                  }
                        }
                        whileInView={{
                            opacity: 1,
                            scale: 1,
                            rotate: 0,
                        }}
                        viewport={{ once: true }}
                        transition={{
                            delay: index * 0.08,
                            duration: 0.4,
                        }}
                    >
                        <FiStar />
                    </motion.span>
                ))}
            </div>

            <AnimatePresence mode="wait">
                <motion.div
                    key={active}
                    className="testimonial-content"
                    initial={
                        reduceMotion
                            ? false
                            : { opacity: 0, y: 22, rotateX: -8 }
                    }
                    animate={{
                        opacity: 1,
                        y: 0,
                        rotateX: 0,
                    }}
                    exit={
                        reduceMotion
                            ? undefined
                            : { opacity: 0, y: -18, rotateX: 6 }
                    }
                    transition={{
                        duration: 0.45,
                        ease: easeOut,
                    }}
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
                        type="button"
                        onClick={() => setActive(index)}
                        className={active === index ? "active" : ""}
                        aria-label={`Show testimonial ${index + 1}`}
                        aria-current={active === index ? "true" : undefined}
                    />
                ))}
            </div>
        </section>
    );
}

/* =========================================
   HOME PAGE
========================================= */

export default function Home() {
    useScrollReveal();

    const reduceMotion = useReducedMotion();
    const heroRef = useRef(null);

    const [pointer, setPointer] = useState({
        x: 0,
        y: 0,
    });

    const handleHeroPointer = (event) => {
        if (
            reduceMotion ||
            window.matchMedia("(pointer: coarse)").matches ||
            !heroRef.current
        ) {
            return;
        }

        const rect = heroRef.current.getBoundingClientRect();

        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;

        setPointer({ x, y });
    };

    const resetHeroPointer = () => {
        setPointer({ x: 0, y: 0 });
    };

    const heroMotionStyle = reduceMotion
        ? {}
        : {
              "--hero-x": `${pointer.x * 15}px`,
              "--hero-y": `${pointer.y * 15}px`,
              "--hero-rotate-x": `${pointer.y * -2.5}deg`,
              "--hero-rotate-y": `${pointer.x * 3}deg`,
          };

    return (
        <main className="home-page">
            {/* HERO */}

            <section
                className="home-hero"
                ref={heroRef}
                onPointerMove={handleHeroPointer}
                onPointerLeave={resetHeroPointer}
                style={heroMotionStyle}
            >
                <div className="hero-background">
                    <motion.img
                        src={heroBg}
                        alt=""
                        fetchPriority="high"
                        initial={
                            reduceMotion ? false : { scale: 1.18, opacity: 0.5 }
                        }
                        animate={{
                            scale: 1,
                            opacity: 1,
                        }}
                        transition={{
                            duration: 2.2,
                            ease: [0.2, 0.65, 0.3, 1],
                        }}
                    />
                </div>

                <div className="hero-shade" />
                <div className="hero-light-leak" />

                <div className="hero-inner">
                    <motion.div
                        className="hero-copy"
                        variants={staggerContainer}
                        initial="hidden"
                        animate="visible"
                    >
                        <motion.span className="hero-eyebrow" variants={fadeUp}>
                            <span />
                            THE ART OF HOSPITALITY
                        </motion.span>

                        <motion.h1 variants={fadeUp}>
                            Discover the
                            <br />
                            art of <em>living</em>
                            <br />
                            beautifully.
                        </motion.h1>

                        <motion.p variants={fadeUp}>
                            Where timeless elegance meets exceptional comfort.
                            Discover remarkable spaces, thoughtful service and
                            moments worth remembering.
                        </motion.p>

                        <motion.div className="hero-actions" variants={fadeUp}>
                            <motion.div
                                whileHover={{ y: -5, scale: 1.025 }}
                                whileTap={{ scale: 0.97 }}
                            >
                                <Link to="/rooms" className="hero-primary-btn">
                                    Discover our rooms <FiArrowRight />
                                </Link>
                            </motion.div>

                            <motion.a
                                href="#experiences"
                                className="hero-secondary-btn"
                                whileHover={{ y: -3 }}
                            >
                                Explore experiences
                            </motion.a>
                        </motion.div>

                        <motion.div className="hero-location" variants={fadeUp}>
                            <FiMapPin />
                            <span>AN EXPERIENCE BEYOND EXPECTATIONS</span>
                        </motion.div>

                        {/* NEW MINI TEXT CAROUSEL */}
                        <motion.div variants={fadeUp}>
                            <HeroTextCarousel />
                        </motion.div>
                    </motion.div>

                    <div className="hero-booking">
                        <BookingForm />
                    </div>
                </div>

                <div className="hero-bottom">
                    <span>01 — DISCOVER LUXEHUB</span>
                    <a href="#experiences">SCROLL TO EXPLORE ↓</a>
                </div>

                <div className="hero-orbit" aria-hidden="true" />

                <div className="hero-particles" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                </div>
            </section>

            {/* INTRODUCTION */}

            <section className="intro-section reveal reveal-stagger">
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
                <div className="section-heading reveal reveal-stagger">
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

                <div className="reveal experience-reveal">
                    <ExperienceCarousel />
                </div>
            </section>

            {/* HIGHLIGHTS */}

            <section className="highlights-section">
                <motion.div
                    className="highlights-image reveal"
                    whileHover={
                        reduceMotion
                            ? undefined
                            : {
                                  rotateY: -3,
                                  rotateX: 2,
                                  y: -7,
                              }
                    }
                    transition={{
                        duration: 0.5,
                        ease: easeOut,
                    }}
                >
                    <img
                        src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85"
                        alt="Elegant luxury hotel interior"
                        loading="lazy"
                    />

                    <div className="highlights-image-caption">
                        THE ART OF REFINED LIVING
                    </div>
                </motion.div>

                <motion.div
                    className="highlights-copy reveal"
                    variants={staggerContainer}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{
                        once: true,
                        amount: 0.2,
                    }}
                >
                    <motion.span className="section-eyebrow" variants={fadeUp}>
                        THE LUXEHUB DIFFERENCE
                    </motion.span>

                    <motion.h2 variants={fadeUp}>
                        Every detail
                        <br />
                        has a <em>purpose.</em>
                    </motion.h2>

                    <motion.p variants={fadeUp}>
                        Comfort is more than a beautiful room. It's the feeling
                        of being welcomed, the ease of every moment and the
                        freedom to enjoy your time exactly as you wish.
                    </motion.p>

                    {[
                        "Thoughtfully designed spaces",
                        "Comfort-focused experiences",
                        "Simple and convenient reservations",
                    ].map((point) => (
                        <motion.div
                            className="highlight-point"
                            key={point}
                            variants={fadeUp}
                        >
                            <FiCheck />
                            <span>{point}</span>
                        </motion.div>
                    ))}

                    <motion.div variants={fadeUp}>
                        <Link to="/rooms" className="text-link">
                            Find your perfect stay <FiArrowRight />
                        </Link>
                    </motion.div>
                </motion.div>
            </section>

            {/* TESTIMONIALS */}

            <Testimonials />

            {/* FINAL CTA */}

            <section className="final-cta reveal">
                <div className="final-cta-overlay" />

                <motion.div
                    className="final-cta-content"
                    initial={
                        reduceMotion
                            ? false
                            : {
                                  opacity: 0,
                                  y: 35,
                                  rotateX: -5,
                              }
                    }
                    whileInView={{
                        opacity: 1,
                        y: 0,
                        rotateX: 0,
                    }}
                    viewport={{
                        once: true,
                        amount: 0.35,
                    }}
                    transition={{
                        duration: 0.9,
                        ease: easeOut,
                    }}
                >
                    <span className="section-eyebrow">
                        YOUR NEXT CHAPTER BEGINS HERE
                    </span>

                    <h2>
                        Make room for
                        <br />
                        <em>something extraordinary.</em>
                    </h2>

                    <p>Your next memorable stay is just a reservation away.</p>

                    <motion.div
                        whileHover={{ y: -5, scale: 1.025 }}
                        whileTap={{ scale: 0.97 }}
                    >
                        <Link to="/rooms" className="hero-primary-btn">
                            Reserve your stay <FiArrowRight />
                        </Link>
                    </motion.div>
                </motion.div>
            </section>
        </main>
    );
}
