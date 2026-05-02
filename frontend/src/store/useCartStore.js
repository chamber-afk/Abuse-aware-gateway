import { create } from 'zustand';
import apiClient from '../api/apiClient';

export const useCartStore = create((set, get) => ({
  items: [],
  total: 0,
  itemCount: 0,
  isLoading: false,
  error: null,

  fetchCart: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.get('/cart');
      if (response.data.success) {
        set({ 
          items: response.data.data.items,
          total: response.data.data.total,
          itemCount: response.data.data.itemCount,
          isLoading: false
        });
      }
    } catch (err) {
      set({ error: err.message, isLoading: false });
    }
  },

  addToCart: async (productId, quantity = 1) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.post('/cart', { productId, quantity });
      if (response.data.success) {
        await get().fetchCart();
      }
    } catch (err) {
      set({ error: err.message, isLoading: false });
    }
  },

  removeFromCart: async (productId) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.delete(`/cart/${productId}`);
      if (response.data.success) {
        await get().fetchCart();
      }
    } catch (err) {
      set({ error: err.message, isLoading: false });
    }
  }
}));
