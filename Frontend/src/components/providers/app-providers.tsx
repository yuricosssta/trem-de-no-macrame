'use client';

import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { getQueryClient } from '@/lib/query/get-query-client';
import { readStorage, writeStorage } from '@/lib/storage/web-storage';
import { type BagItem, hydrateBag } from '@/store/slices/bag.slice';
import {
  type FulfillmentPreference,
  hydratePreferences,
} from '@/store/slices/preferences.slice';
import { type AppStore, makeStore } from '@/store/store';

const BAG_STORAGE_KEY = 'tremdeno.bag.v1';
const PREFS_STORAGE_KEY = 'tremdeno.prefs.v1';

function StorageSync({ store }: { store: AppStore }) {
  useEffect(() => {
    const savedBag = readStorage<BagItem[]>(BAG_STORAGE_KEY, []);
    const savedPrefs = readStorage<{ fulfillment: FulfillmentPreference }>(
      PREFS_STORAGE_KEY,
      { fulfillment: 'pickup_lafaiete' },
    );

    store.dispatch(hydrateBag(Array.isArray(savedBag) ? savedBag : []));
    store.dispatch(hydratePreferences(savedPrefs));

    const unsubscribe = store.subscribe(() => {
      const state = store.getState();
      if (state.bag.hydrated) {
        writeStorage(BAG_STORAGE_KEY, state.bag.items);
      }
      if (state.preferences.hydrated) {
        writeStorage(PREFS_STORAGE_KEY, {
          fulfillment: state.preferences.fulfillment,
        });
      }
    });

    return unsubscribe;
  }, [store]);

  return null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  const [store] = useState<AppStore>(() => makeStore());

  return (
    <Provider store={store}>
      <StorageSync store={store} />
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </Provider>
  );
}
