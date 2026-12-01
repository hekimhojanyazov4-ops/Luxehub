import { configureStore } from '@reduxjs/toolkit'
import roomReducer from './redux/RoomSlice'
import appReducer from './redux/AppSlice'


export const store = configureStore({
    reducer: {
        room: roomReducer,
        app: appReducer,
    },
})

