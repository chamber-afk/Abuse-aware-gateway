import { create } from 'zustand';
import apiClient from '../api/apiClient';

export const useAuthStore = create((set) => ({
  user: null,
  token: null,
  isLoading: false,
  error: null,

  login: async (username, password) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.post('/auth/login', { username, password });
      if (response.data.success) {
        const { token, user } = response.data.data;
        apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        apiClient.defaults.headers.common['x-api-key'] = `user-${user.id}`;
        set({ user, token, isLoading: false });
      }
    } catch (err) {
      set({ error: err.response?.data?.error || 'Login failed', isLoading: false });
    }
  },

  logout: async () => {
    set({ isLoading: true, error: null });
    try {
      await apiClient.post('/auth/logout');
      delete apiClient.defaults.headers.common['Authorization'];
      delete apiClient.defaults.headers.common['x-api-key'];
      set({ user: null, token: null, isLoading: false });
    } catch (err) {
      set({ error: err.message, isLoading: false });
    }
  },
}));
