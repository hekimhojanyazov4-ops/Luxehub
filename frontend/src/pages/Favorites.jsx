import { Link } from "react-router-dom";
import { FiHeart } from "react-icons/fi";

import Room from "../components/Room";
import useFavorites from "../hooks/useFavorites";
import "../css/Rooms.css";
import "../css/Favorites.css";

export default function Favorites() {
    const { favorites, error } = useFavorites();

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
                    <div className="room-grid">
                        {favorites.map((room) => (
                            <Room key={room.id} room={room} />
                        ))}
                    </div>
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
