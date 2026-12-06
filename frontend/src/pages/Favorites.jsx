import { Link } from "react-router-dom";
import { useState } from "react";
import { FiChevronLeft, FiChevronRight, FiHeart } from "react-icons/fi";

import Room from "../components/Room";
import useFavorites from "../hooks/useFavorites";
import "../css/Rooms.css";
import "../css/Favorites.css";

const FAVORITES_PAGE_SIZE = 12;

export default function Favorites() {
    const { favorites, error } = useFavorites();
    const [page, setPage] = useState(1);
    const totalPages = Math.max(
        1,
        Math.ceil(favorites.length / FAVORITES_PAGE_SIZE),
    );
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * FAVORITES_PAGE_SIZE;
    const visibleFavorites = favorites.slice(
        startIndex,
        startIndex + FAVORITES_PAGE_SIZE,
    );

    return (
        <main className="rooms-page favorites-page">
            <section className="rooms-hero favorites-hero">
                <div className="rooms-hero-content">
                    <span className="rooms-eyebrow">YOUR LUXEHUB COLLECTION</span>
                    <h1>
                        Favorite <em>Suites</em>
                    </h1>
                    <p>
                        Keep the rooms you love close at hand for your next
                        memorable stay.
                    </p>
                    <div className="rooms-hero-line" />
                </div>
            </section>

            <section className="rooms-main favorites-main">
                <div className="results-heading">
                    <div>
                        <span className="rooms-eyebrow">SAVED FOR LATER</span>
                        <h2>Your favorites</h2>
                    </div>
                    <span className="results-count">
                        {favorites.length}{" "}
                        {favorites.length === 1 ? "suite" : "suites"}
                    </span>
                </div>

                {error ? (
                    <div className="rooms-state rooms-error" role="alert">
                        <FiHeart />
                        <h3>Favorites are unavailable</h3>
                        <p>{error}</p>
                    </div>
                ) : favorites.length ? (
                    <>
                        <div className="room-grid">
                            {visibleFavorites.map((room) => (
                                <Room key={room.id} room={room} />
                            ))}
                        </div>

                        {favorites.length > FAVORITES_PAGE_SIZE && (
                            <nav
                                className="favorites-pagination"
                                aria-label="Favorite suites pages"
                            >
                                <span>
                                    Showing {startIndex + 1}–
                                    {Math.min(
                                        startIndex + FAVORITES_PAGE_SIZE,
                                        favorites.length,
                                    )}{" "}
                                    of {favorites.length} suites
                                </span>
                                <div>
                                    <button
                                        type="button"
                                        aria-label="Previous favorites page"
                                        disabled={currentPage === 1}
                                        onClick={() =>
                                            setPage(currentPage - 1)
                                        }
                                    >
                                        <FiChevronLeft />
                                        Previous
                                    </button>
                                    <span>
                                        {currentPage} / {totalPages}
                                    </span>
                                    <button
                                        type="button"
                                        aria-label="Next favorites page"
                                        disabled={currentPage === totalPages}
                                        onClick={() =>
                                            setPage(currentPage + 1)
                                        }
                                    >
                                        Next
                                        <FiChevronRight />
                                    </button>
                                </div>
                            </nav>
                        )}
                    </>
                ) : (
                    <div className="rooms-state favorites-empty">
                        <FiHeart />
                        <h3>No favorite suites yet</h3>
                        <p>
                            Save a room you love and it will be waiting here
                            whenever you return.
                        </p>
                        <Link to="/rooms" className="favorites-browse-link">
                            Explore suites
                        </Link>
                    </div>
                )}
            </section>
        </main>
    );
}
