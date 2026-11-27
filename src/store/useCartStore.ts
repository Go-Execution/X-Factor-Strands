import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  id: string;
  cartItemId: string;
  name: string;
  price: number;
  size: string;
  quantity: number;
}

interface CartStore {
  items: CartItem[];
  promoCode: string | null;
  addItem: (item: Omit<CartItem, 'quantity'>) => void;
  removeItem: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  setPromoCode: (code: string | null) => void;
  clearCart: () => void;
  getTotalItems: () => number;
  getTotalPrice: () => number;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      promoCode: null,
      
      addItem: (newItem) => {
        set((state) => {
          const existingItem = state.items.find((i) => i.cartItemId === newItem.cartItemId);
          if (existingItem) {
            return {
              items: state.items.map((i) =>
                i.cartItemId === newItem.cartItemId ? { ...i, quantity: i.quantity + 1 } : i
              ),
            };
          }
          return { items: [...state.items, { ...newItem, quantity: 1 }] };
        });
      },
      
      removeItem: (cartItemId) => {
        set((state) => ({
          items: state.items.filter((i) => i.cartItemId !== cartItemId),
        }));
      },
      
      updateQuantity: (cartItemId, quantity) => {
        set((state) => ({
          items: state.items.map((i) =>
            i.cartItemId === cartItemId ? { ...i, quantity: Math.max(1, quantity) } : i
          ),
        }));
      },

      setPromoCode: (code) => {
        set({ promoCode: code ? code.trim().toUpperCase() : null });
      },
      
      clearCart: () => {
        set({ items: [], promoCode: null });
      },
      
      getTotalItems: () => {
        const { items } = get();
        return items.reduce((total, item) => total + item.quantity, 0);
      },
      
      getTotalPrice: () => {
        const { items } = get();
        return items.reduce((total, item) => total + item.price * item.quantity, 0);
      },
    }),
    {
      name: 'xfactor-cart-storage',
    }
  )
);
