import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type FulfillmentPreference =
  | 'pickup_lafaiete'
  | 'pickup_congonhas'
  | 'shipping';

export interface PreferencesState {
  fulfillment: FulfillmentPreference;
  hydrated: boolean;
}

const initialState: PreferencesState = {
  fulfillment: 'pickup_lafaiete',
  hydrated: false,
};

const preferencesSlice = createSlice({
  name: 'preferences',
  initialState,
  reducers: {
    hydratePreferences(
      state,
      action: PayloadAction<{ fulfillment: FulfillmentPreference }>,
    ) {
      state.fulfillment = action.payload.fulfillment;
      state.hydrated = true;
    },
    setFulfillmentPreference(
      state,
      action: PayloadAction<FulfillmentPreference>,
    ) {
      state.fulfillment = action.payload;
    },
  },
});

export const { hydratePreferences, setFulfillmentPreference } =
  preferencesSlice.actions;

export const preferencesReducer = preferencesSlice.reducer;
