import { CreateSlice } from 'react-redux'



const initialState = [
    rooms = [],
    selectedRoom: {},
    loading: false,
]

export const roomSlice = createSlice(
    name: 'room',
    initialState,
    reducers: {},
    extraReducers: (builder) => (

    )
)

export const { } = roomSlice.actions;
export default roomSlice.reducer