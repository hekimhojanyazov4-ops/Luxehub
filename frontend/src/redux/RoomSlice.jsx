    import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { getRooms } from "../api/rooms";

export const fetchRooms = createAsyncThunk(
    "room/fetchRooms",
    async (filters = {}, { rejectWithValue }) => {
        try {
            return await getRooms(filters);
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.detail || error.message || "Unable to load rooms.",
            );
        }
    },
);

const initialState = {
    rooms: [],
    selectedRoom: null,
    count: 0,
    loading: false,
    error: null,
};

const roomSlice = createSlice({
    name: "room",
    initialState,
    reducers: {
        setSelectedRoom(state, action) {
            state.selectedRoom = action.payload;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(fetchRooms.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchRooms.fulfilled, (state, action) => {
                const response = action.payload;
                state.rooms = Array.isArray(response) ? response : response.results || [];
                state.count = Array.isArray(response) ? response.length : response.count || 0;
                state.loading = false;
            })
            .addCase(fetchRooms.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload || action.error.message || "Unable to load rooms.";
            });
    },
});

export const { setSelectedRoom } = roomSlice.actions;
export default roomSlice.reducer;
