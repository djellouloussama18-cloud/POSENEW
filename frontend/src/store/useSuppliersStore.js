import { create } from 'zustand';
import {
  getSuppliersApi, createSupplierApi, updateSupplierApi, deleteSupplierApi
} from '../api/suppliers.api';

const useSuppliersStore = create((set, get) => ({
  suppliers: [],
  isLoading: false,
  error: null,

  fetchSuppliers: async (search = '') => {
    set({ isLoading: true });
    try {
      const data = await getSuppliersApi(search);
      set({ suppliers: data || [], isLoading: false });
    } catch (err) {
      set({ error: 'فشل تحميل الموردين', isLoading: false });
    }
  },

  addSupplier: async (supplierData) => {
    try {
      const result = await createSupplierApi(supplierData);
      const supplier = result.data || result;
      set({ suppliers: [supplier, ...get().suppliers] });
      return supplier;
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء إضافة المورد');
    }
  },

  updateSupplier: async (id, supplierData) => {
    try {
      const result = await updateSupplierApi(id, supplierData);
      const updated = result.data || result;
      set({
        suppliers: get().suppliers.map(s => s.id === parseInt(id, 10) ? updated : s)
      });
      return updated;
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء تعديل المورد');
    }
  },

  deleteSupplier: async (id) => {
    try {
      await deleteSupplierApi(id);
      set({
        suppliers: get().suppliers.filter(s => s.id !== parseInt(id, 10))
      });
    } catch (err) {
      throw new Error(err.message || 'حدث خطأ أثناء حذف المورد');
    }
  },
}));

export default useSuppliersStore;
