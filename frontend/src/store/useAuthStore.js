import { create } from 'zustand';
import { getMeApi, loginApi, logoutApi } from '../api/auth.api';

const FALLBACK_USER = { id: 'default', full_name: 'Merchant Owner', email: 'merchant@local', role: 'admin' };

const useAuthStore = create((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  initAuth: async () => {
    set({ isLoading: true });
    try {
      const data = await getMeApi();
      if (data.user) {
        set({ user: data.user, isAuthenticated: true, isLoading: false });
      } else {
        set({ user: FALLBACK_USER, isAuthenticated: true, isLoading: false });
      }
    } catch (e) {
      set({ user: FALLBACK_USER, isAuthenticated: true, isLoading: false });
    }
  },

  login: async (email, password) => {
    const data = await loginApi(email, password);
    set({ user: data.user, isAuthenticated: true });
    return data;
  },

  logout: async () => {
    await logoutApi();
    set({ user: FALLBACK_USER, isAuthenticated: true });
  },
}));

export default useAuthStore;
