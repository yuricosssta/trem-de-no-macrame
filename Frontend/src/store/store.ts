import { configureStore } from '@reduxjs/toolkit';
import { bagReducer } from '@/store/slices/bag.slice';
import { preferencesReducer } from '@/store/slices/preferences.slice';

export function makeStore() {
  return configureStore({
    reducer: {
      bag: bagReducer,
      preferences: preferencesReducer,
    },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
