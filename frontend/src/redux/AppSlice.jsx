import { createSlice } from "@reduxjs/toolkit";

const appSlice = createSlice({
    name: "app",
    initialState: { loading: false },
    reducers: {},
});

export default appSlice.reducer;