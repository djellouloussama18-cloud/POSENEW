import { create } from 'zustand';
import {
  getPromotionsApi, createPromotionApi, updatePromotionApi, deletePromotionApi
} from '../api/promotions.api';

const STALE_MS = 60 * 1000;

const usePromotionsStore = create((set, get) => ({
  promotions: [],
  lastFetchedAt: null,
  isLoading: false,
  error: null,

  fetchPromotions: async ({ force = false } = {}) => {
    const { promotions, lastFetchedAt } = get();
    if (!force && promotions.length > 0 && lastFetchedAt && Date.now() - lastFetchedAt < STALE_MS) {
      return;
    }
    set({ isLoading: true });
    try {
      const data = await getPromotionsApi();
      set({ promotions: data || [], lastFetchedAt: Date.now(), isLoading: false });
    } catch (err) {
      set({ error: 'فشل تحميل العروض', isLoading: false });
    }
  },

  addPromotion: async (data) => {
    try {
      const result = await createPromotionApi(data);
      const promo = result.data || result;
      set({ promotions: [promo, ...get().promotions] });
      return promo;
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء إضافة العرض');
    }
  },

  updatePromotion: async (id, data) => {
    try {
      const result = await updatePromotionApi(id, data);
      const updated = result.data || result;
      set({
        promotions: get().promotions.map(p => p.id === parseInt(id, 10) ? updated : p)
      });
      return updated;
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء تعديل العرض');
    }
  },

  deletePromotion: async (id) => {
    try {
      await deletePromotionApi(id);
      set({ promotions: get().promotions.filter(p => p.id !== parseInt(id, 10)) });
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء حذف العرض');
    }
  },
}));

export default usePromotionsStore;
