import { createSlice } from '@reduxjs/toolkit';

const rocketsSlice = createSlice({
  name: 'rockets',
  initialState: { options: [], status: 'idle', error: null }, // idle | loading | ready | error
  reducers: {
    rocketsRequested(state) {
      if (!state.options.length) state.status = 'loading';
    },
    rocketsReceived(state, { payload }) {
      state.options = payload;
      state.status = 'ready';
      state.error = null;
    },
    rocketsFailed(state, { payload }) {
      if (state.options.length) return; // cached options are still usable
      state.status = 'error';
      state.error = payload;
    },
  },
});

export const { rocketsRequested, rocketsReceived, rocketsFailed } = rocketsSlice.actions;
export default rocketsSlice.reducer;
