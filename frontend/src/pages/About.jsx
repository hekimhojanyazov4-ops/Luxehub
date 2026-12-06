
import "../css/About.css";

import image1 from "../assets/hotel/5.jpg";
import image2 from "../assets/hotel/2.jpg";

import { NavLink } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";

const scrollReveal = {
    hidden: { opacity: 0, y: 30 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.75, ease: [0.22, 1, 0.36, 1] },
    },
};

const scrollStagger = {
    hidden: {},
    visible: {
        transition: { staggerChildren: 0.12, delayChildren: 0.06 },
    },
};

const highlights = [
    {
        number: "01",
        title: "Thoughtful Hospitality",
        description:
            "Every interaction is shaped around your comfort, privacy and individual preferences.",
    },
    {
        number: "02",
        title: "Exceptional Spaces",
        description:
            "Carefully designed interiors combine timeless architecture with contemporary elegance.",
    },
    {
        number: "03",
        title: "Meaningful Experiences",
        description:
            "From peaceful mornings to memorable evenings, every moment deserves attention.",
    },
];

const statistics = [
    { value: "48", label: "Exclusive suites" },
    { value: "24/7", label: "Personal concierge" },
    { value: "5★", label: "Exceptional service" },
];

const About = () => {
    const reduceMotion = useReducedMotion();

    return (
        <main className="about-page" id="about">
            {/* INTRODUCTION */}
            <section className="about-hero">
                <div className="about-container">
                    <div className="about-hero-grid">
                        {/* IMAGE COMPOSITION */}
                        <div className="about-visual">
                            <div className="about-visual-label">
                                <span className="about-label-line" />
                                <span>THE LUXEHUB EXPERIENCE</span>
                            </div>

                            <div className="about-image-frame">
                                <div className="about-image-border" />

                                <img
                                    className="about-image-main"
                                    src={image1}
                                    alt="Elegant LuxeHub Hotel interior"
                                />

                                <div className="about-image-secondary">
                                    <img
                                        src={image2}
                                        alt="Comfortable luxury hotel suite"
                                    />
                                </div>

                                <div className="about-image-index">
                                    <span>01</span>
                                    <span className="index-divider" />
                                    <span>02</span>
                                </div>

                                <div className="about-floating-card">
                                    <span className="floating-card-icon">
                                        ✳
                                    </span>
                                    <div>
                                        <strong>Stay extraordinary.</strong>
                                        <span>
                                            Discover a different kind of luxury.
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="about-visual-caption">
                                <span>DESIGNED FOR THE ART OF LIVING</span>
                                <span>EST. LUXEHUB</span>
                            </div>
                        </div>

                        {/* EDITORIAL CONTENT */}
                        <div className="about-intro">
                            <div className="about-eyebrow">
                                <span className="about-eyebrow-line" />
                                <span>OUR STORY</span>
                            </div>

                            <h1>
                                A place to
                                <span className="about-heading-italic">
                                    {" "}
                                    belong.
                                </span>
                                <br />A world to
                                <span className="about-heading-italic">
                                    {" "}
                                    discover.
                                </span>
                            </h1>

                            <p className="about-intro-lead">
                                More than a destination. A carefully considered
                                experience where timeless elegance meets the
                                warmth of genuine hospitality.
                            </p>

                            <div className="about-intro-divider" />

                            <p className="about-description">
                                At <strong>LuxeHub Hotel</strong>, we believe
                                true luxury is found in the details. It is the
                                quiet comfort of a thoughtfully designed room,
                                the feeling of being genuinely welcomed, and the
                                freedom to enjoy every moment at your own pace.
                            </p>

                            <p className="about-description">
                                Our philosophy brings together refined spaces,
                                attentive service and a personal approach to
                                hospitality. Whether you are travelling for
                                business or taking time to unwind, every stay is
                                designed to feel effortless and memorable.
                            </p>

                            <NavLink to="/rooms" className="about-primary-link">
                                <span>EXPLORE OUR ROOMS</span>
                                <span className="about-link-arrow">↗</span>
                            </NavLink>

                            <div className="about-intro-signature">
                                <span className="signature-line" />
                                <span>THE LUXEHUB PROMISE</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* STATISTICS */}
            <section className="about-statistics">
                <div className="about-container">
                    <motion.div
                        className="about-statistics-inner"
                        variants={scrollStagger}
                        initial={reduceMotion ? false : "hidden"}
                        whileInView="visible"
                        viewport={{ once: true, amount: 0.3 }}
                    >
                        <motion.div
                            className="statistics-heading"
                            variants={scrollReveal}
                        >
                            <span>THE EXPERIENCE</span>
                            <p>
                                Defined by details.
                                <br />
                                Remembered for moments.
                            </p>
                        </motion.div>

                        {statistics.map((item) => (
                            <motion.div
                                className="about-stat-item"
                                key={item.label}
                                variants={scrollReveal}
                            >
                                <span className="about-stat-value">
                                    {item.value}
                                </span>
                                <span className="about-stat-label">
                                    {item.label}
                                </span>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* PHILOSOPHY */}
            <section className="about-philosophy">
                <div className="about-container">
                    <motion.div
                        className="philosophy-heading"
                        variants={scrollStagger}
                        initial={reduceMotion ? false : "hidden"}
                        whileInView="visible"
                        viewport={{ once: true, amount: 0.25 }}
                    >
                        <motion.div variants={scrollStagger}>
                            <motion.div
                                className="about-eyebrow"
                                variants={scrollReveal}
                            >
                                <span className="about-eyebrow-line" />
                                <span>WHAT DEFINES US</span>
                            </motion.div>

                            <motion.h2 variants={scrollReveal}>
                                Luxury is not just
                                <br />
                                what you <em>see.</em>
                            </motion.h2>
                        </motion.div>

                        <motion.p
                            className="philosophy-intro"
                            variants={scrollReveal}
                        >
                            It is what you feel. The atmosphere, the attention,
                            and the little things that make a stay truly
                            exceptional.
                        </motion.p>
                    </motion.div>

                    <motion.div
                        className="about-values"
                        variants={scrollStagger}
                        initial={reduceMotion ? false : "hidden"}
                        whileInView="visible"
                        viewport={{ once: true, amount: 0.18 }}
                    >
                        {highlights.map((item) => (
                            <motion.article
                                className="about-value-card"
                                key={item.number}
                                variants={scrollReveal}
                            >
                                <span className="value-number">
                                    {item.number}
                                </span>

                                <div className="value-card-content">
                                    <span className="value-decoration">✳</span>
                                    <h3>{item.title}</h3>
                                    <p>{item.description}</p>
                                </div>

                                <span className="value-bottom-line" />
                            </motion.article>
                        ))}
                    </motion.div>
                </div>
            </section>

            {/* FINAL CTA */}
            <section className="about-final">
                <div className="about-final-image">
                    <img
                        src={image2}
                        alt="A refined and welcoming hotel interior"
                        loading="lazy"
                    />
                </div>

                <div className="about-final-overlay" />

                <motion.div
                    className="about-final-content"
                    variants={scrollStagger}
                    initial={reduceMotion ? false : "hidden"}
                    whileInView="visible"
                    viewport={{ once: true, amount: 0.35 }}
                >
                    <motion.span
                        className="about-final-eyebrow"
                        variants={scrollReveal}
                    >
                        YOUR NEXT CHAPTER BEGINS HERE
                    </motion.span>

                    <motion.h2 variants={scrollReveal}>
                        Make room for
                        <br />
                        <em>something exceptional.</em>
                    </motion.h2>

                    <motion.p variants={scrollReveal}>
                        Discover a stay shaped around comfort, elegance and the
                        moments that matter.
                    </motion.p>

                    <motion.div variants={scrollReveal}>
                        <NavLink to="/rooms" className="about-final-button">
                            <span>FIND YOUR ROOM</span>
                            <span>↗</span>
                        </NavLink>
                    </motion.div>
                </motion.div>

                <span className="about-final-number">L / H</span>
            </section>
        </main>
    );
};

export default About;
