import { create } from 'zustand';
import apiClient from '../api/apiClient';

export const useProductsStore = create((set) => ({
  products: [],
  isLoading: false,
  error: null,
  currentProduct: null,

  fetchProducts: async (category = null) => {
    set({ isLoading: true, error: null });
    try {
      const url = category ? `/products?category=${category}` : '/products';
      const response = await apiClient.get(url);
      if (response.data.success) {
        set({ products: response.data.data, isLoading: false });
      }
    } catch (err) {
      set({ error: err.message, isLoading: false });
    }
  },

  fetchProductById: async (id) => {
    set({ isLoading: true, error: null, currentProduct: null });
    try {
      const response = await apiClient.get(`/products/${id}`);
      if (response.data.success) {
        set({ currentProduct: response.data.data, isLoading: false });
      }
    } catch (err) {
      set({ error: err.message, isLoading: false });
    }
  }
}));
