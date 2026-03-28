import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  email: null,
  status: 'idle',
  error: null
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthEmail(state, action) {
      state.email = action.payload;
      state.error = null;
    },
    clearAuth(state) {
      state.email = null;
      state.status = 'idle';
      state.error = null;
    },
    setAuthStatus(state, action) {
      state.status = action.payload;
    },
    setAuthError(state, action) {
      state.error = action.payload;
    }
  }
});

export const { setAuthEmail, clearAuth, setAuthStatus, setAuthError } = authSlice.actions;
export default authSlice.reducer;
