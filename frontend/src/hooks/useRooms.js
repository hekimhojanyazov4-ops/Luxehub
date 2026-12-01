import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchRooms } from "../redux/RoomSlice";

export function useRooms(filters = {}) {
    const dispatch = useDispatch();
    const roomState = useSelector((state) => state.room);
    const filtersKey = JSON.stringify(filters);

    useEffect(() => {
        dispatch(fetchRooms(JSON.parse(filtersKey)));
    }, [dispatch, filtersKey]);

    return roomState;
}
