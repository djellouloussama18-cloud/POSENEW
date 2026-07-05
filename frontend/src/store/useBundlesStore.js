import { create } from 'zustand';
import {
  getBundlesApi, createBundleApi, updateBundleApi, deleteBundleApi
} from '../api/bundles.api';

const STALE_MS = 60 * 1000;

const useBundlesStore = create((set, get) => ({
  bundles: [],
  lastFetchedAt: null,
  isLoading: false,
  error: null,

  fetchBundles: async ({ force = false } = {}) => {
    const { bundles, lastFetchedAt } = get();
    if (!force && bundles.length > 0 && lastFetchedAt && Date.now() - lastFetchedAt < STALE_MS) {
      return;
    }
    set({ isLoading: true });
    try {
      const data = await getBundlesApi();
      set({ bundles: data || [], lastFetchedAt: Date.now(), isLoading: false });
    } catch (err) {
      set({ error: 'فشل تحميل الحزم', isLoading: false });
    }
  },

  addBundle: async (bundleData) => {
    try {
      const result = await createBundleApi(bundleData);
      const bundle = result.data || result;
      set({ bundles: [bundle, ...get().bundles] });
      return bundle;
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء إضافة الحزمة');
    }
  },

  updateBundle: async (id, bundleData) => {
    try {
      const result = await updateBundleApi(id, bundleData);
      const updated = result.data || result;
      set({
        bundles: get().bundles.map(b => b.id === parseInt(id, 10) ? updated : b)
      });
      return updated;
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء تعديل الحزمة');
    }
  },

  deleteBundle: async (id) => {
    try {
      await deleteBundleApi(id);
      set({
        bundles: get().bundles.filter(b => b.id !== parseInt(id, 10))
      });
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء حذف الحزمة');
    }
  },
}));

export default useBundlesStore;
