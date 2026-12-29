import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface BagItem {
  productId: string;
  variantSku: string;
  typeLabel: string;
  name: string;
  colorLabel: string;
  kitSize?: number;
  unitPrice: number;
  quantity: number;
  maxStock: number;
  isUnique: boolean;
  imageUrl?: string;
}

export interface BagState {
  items: BagItem[];
  isOpen: boolean;
  hydrated: boolean;
}

const initialState: BagState = {
  items: [],
  isOpen: false,
  hydrated: false,
};

const bagSlice = createSlice({
  name: 'bag',
  initialState,
  reducers: {
    hydrateBag(state, action: PayloadAction<BagItem[]>) {
      state.items = action.payload;
      state.hydrated = true;
    },
    setBagOpen(state, action: PayloadAction<boolean>) {
      state.isOpen = action.payload;
    },
    addToBag(state, action: PayloadAction<Omit<BagItem, 'quantity'>>) {
      const incoming = action.payload;
      const existing = state.items.find(
        (item) => item.variantSku === incoming.variantSku,
      );
      if (existing) {
        if (!existing.isUnique && existing.quantity < existing.maxStock) {
          existing.quantity += 1;
        }
      } else {
        state.items.push({ ...incoming, quantity: 1 });
      }
      state.isOpen = true;
    },
    updateBagQuantity(
      state,
      action: PayloadAction<{ variantSku: string; delta: number }>,
    ) {
      const existing = state.items.find(
        (item) => item.variantSku === action.payload.variantSku,
      );
      if (!existing) return;

      const nextQty = existing.quantity + action.payload.delta;
      if (nextQty <= 0) {
        state.items = state.items.filter(
          (item) => item.variantSku !== action.payload.variantSku,
        );
      } else if (nextQty <= existing.maxStock) {
        existing.quantity = nextQty;
      }
    },
    removeFromBag(state, action: PayloadAction<string>) {
      state.items = state.items.filter(
        (item) => item.variantSku !== action.payload,
      );
    },
    clearBag(state) {
      state.items = [];
    },
  },
});

export const {
  hydrateBag,
  setBagOpen,
  addToBag,
  updateBagQuantity,
  removeFromBag,
  clearBag,
} = bagSlice.actions;

export const bagReducer = bagSlice.reducer;
