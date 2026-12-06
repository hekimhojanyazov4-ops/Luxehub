import { useCallback, useEffect, useState } from "react";

const FAVORITES_KEY = "luxehub-favorite-rooms";
export const FAVORITES_CHANGE_EVENT = "luxehub:favorites-change";

function readFavoriteRooms() {
    const stored = localStorage.getItem(FAVORITES_KEY);
    if (!stored) return [];

    const rooms = JSON.parse(stored);

    if (!Array.isArray(rooms)) {
        throw new TypeError("Saved favorites must be a list of rooms.");
    }

    const hasInvalidRoom = rooms.some(
        (room) =>
            !room ||
            (typeof room.id !== "number" && typeof room.id !== "string") ||
            typeof room.room_type !== "string" ||
            !Number.isFinite(Number(room.capacity)) ||
            Number(room.capacity) < 1,
    );

    if (hasInvalidRoom) {
        throw new TypeError("Saved favorites contain an invalid room.");
    }

    return rooms;
}

function loadFavoritesState() {
    try {
        return { favorites: readFavoriteRooms(), error: "" };
    } catch (readError) {
        console.error("Unable to load saved room favorites.", readError);
        return {
            favorites: [],
            error: "Saved favorites could not be loaded from this browser.",
        };
    }
}

export default function useFavorites() {
    const [state, setState] = useState(loadFavoritesState);

    const refresh = useCallback(() => {
        setState(loadFavoritesState());
    }, []);

    useEffect(() => {
        window.addEventListener(FAVORITES_CHANGE_EVENT, refresh);
        window.addEventListener("storage", refresh);

        return () => {
            window.removeEventListener(FAVORITES_CHANGE_EVENT, refresh);
            window.removeEventListener("storage", refresh);
        };
    }, [refresh]);

    const toggleFavorite = useCallback((room) => {
        const current = readFavoriteRooms();
        const alreadySaved = current.some(
            (favorite) => String(favorite.id) === String(room.id),
        );
        const updated = alreadySaved
            ? current.filter(
                  (favorite) => String(favorite.id) !== String(room.id),
              )
            : [...current, room];

        localStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
        window.dispatchEvent(new Event(FAVORITES_CHANGE_EVENT));

        return !alreadySaved;
    }, []);

    return {
        favorites: state.favorites,
        error: state.error,
        toggleFavorite,
    };
}
