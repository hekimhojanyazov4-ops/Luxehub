
import "../css/About.css";

import image1 from "../assets/hotel/5.jpg";
import image2 from "../assets/hotel/2.jpg";

import { NavLink } from "react-router-dom";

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
                    <div className="about-statistics-inner">
                        <div className="statistics-heading">
                            <span>THE EXPERIENCE</span>
                            <p>
                                Defined by details.
                                <br />
                                Remembered for moments.
                            </p>
                        </div>

                        {statistics.map((item) => (
                            <div className="about-stat-item" key={item.label}>
                                <span className="about-stat-value">
                                    {item.value}
                                </span>
                                <span className="about-stat-label">
                                    {item.label}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* PHILOSOPHY */}
            <section className="about-philosophy">
                <div className="about-container">
                    <div className="philosophy-heading">
                        <div>
                            <div className="about-eyebrow">
                                <span className="about-eyebrow-line" />
                                <span>WHAT DEFINES US</span>
                            </div>

                            <h2>
                                Luxury is not just
                                <br />
                                what you <em>see.</em>
                            </h2>
                        </div>

                        <p className="philosophy-intro">
                            It is what you feel. The atmosphere, the attention,
                            and the little things that make a stay truly
                            exceptional.
                        </p>
                    </div>

                    <div className="about-values">
                        {highlights.map((item) => (
                            <article
                                className="about-value-card"
                                key={item.number}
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
                            </article>
                        ))}
                    </div>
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

                <div className="about-final-content">
                    <span className="about-final-eyebrow">
                        YOUR NEXT CHAPTER BEGINS HERE
                    </span>

                    <h2>
                        Make room for
                        <br />
                        <em>something exceptional.</em>
                    </h2>

                    <p>
                        Discover a stay shaped around comfort, elegance and the
                        moments that matter.
                    </p>

                    <NavLink to="/rooms" className="about-final-button">
                        <span>FIND YOUR ROOM</span>
                        <span>↗</span>
                    </NavLink>
                </div>

                <span className="about-final-number">L / H</span>
            </section>
        </main>
    );
};

export default About;
