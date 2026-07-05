import { create } from 'zustand';
import { getCustomersApi, createCustomerApi, updateCustomerApi, deleteCustomerApi } from '../api/customers.api';

const STALE_MS = 60 * 1000;

const useCustomersStore = create((set, get) => ({
  customers: [],
  lastFetchedAt: null,
  pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
  isLoading: false,
  error: null,

  fetchCustomers: async ({ force = false, page = 1, limit = 50, search = '' } = {}) => {
    const { customers, lastFetchedAt } = get();
    if (!force && customers.length > 0 && !search && lastFetchedAt && Date.now() - lastFetchedAt < STALE_MS) {
      return;
    }
    set({ isLoading: true, error: null });
    try {
      const result = await getCustomersApi({ page, limit, search });
      set({
        customers: result.data || [],
        pagination: { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages },
        lastFetchedAt: Date.now(),
        isLoading: false
      });
      return result.data;
    } catch (err) {
      set({ error: 'فشل تحميل العملاء', isLoading: false });
      throw err;
    }
  },

  searchCustomers: async (search) => {
    set({ isLoading: true });
    try {
      const result = await getCustomersApi({ page: 1, limit: 200, search });
      set({ customers: result.data || [], pagination: { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages }, isLoading: false });
    } catch (err) {
      set({ error: 'فشل البحث عن العملاء', isLoading: false });
    }
  },

  addCustomer: async (customerData) => {
    try {
      const result = await createCustomerApi(customerData);
      const customer = result.data || result;
      set({ customers: [customer, ...get().customers] });
      return customer;
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء إضافة العميل');
    }
  },

  updateCustomer: async (id, customerData) => {
    try {
      const result = await updateCustomerApi(id, customerData);
      const updated = result.data || result;
      set({
        customers: get().customers.map(c => c.id === parseInt(id, 10) ? updated : c)
      });
      return updated;
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء تعديل العميل');
    }
  },

  deleteCustomer: async (id) => {
    try {
      await deleteCustomerApi(id);
      set({
        customers: get().customers.filter(c => c.id !== parseInt(id, 10))
      });
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء حذف العميل');
    }
  }
}));

export default useCustomersStore;
