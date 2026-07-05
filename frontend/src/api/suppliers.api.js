import { offlineDB } from '../services/db.service';
import { addToQueue } from '../services/offline-queue.service';
import fetchWithTimeout from '../utils/fetchWithTimeout';
import { API_BASE } from './config';

function getAuthHeaders() {
  return {};
}

function getAuthHeadersJson() {
  return { 'Content-Type': 'application/json' };
}

export const getSuppliersApi = async (search = '') => {
  if (!navigator.onLine) {
    const all = await offlineDB.getAll('suppliers');
    if (search.trim()) {
      const s = search.trim().toLowerCase();
      return all.filter(c => (c.name || '').toLowerCase().includes(s) || (c.phone || '').includes(s));
    }
    return all;
  }
  try {
    const url = search.trim() ? `${API_BASE}/api/suppliers?search=${encodeURIComponent(search.trim())}` : `${API_BASE}/api/suppliers`;
    const response = await fetchWithTimeout(url, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Failed to fetch suppliers'}`);
    }
    const data = await response.json();
    for (const supplier of data) {
      await offlineDB.put('suppliers', supplier);
    }
    return data;
  } catch (error) {
    console.error('getSuppliers error:', error);
    throw error;
  }
};

export const createSupplierApi = async (supplierData) => {
  if (!navigator.onLine) {
    const tempId = Date.now();
    const data = { ...supplierData, id: tempId, created_at: new Date().toISOString() };
    await addToQueue({ type: 'createSupplier', payload: data });
    await offlineDB.put('suppliers', data);
    return data;
  }

  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/suppliers`, {
      method: 'POST',
      headers: getAuthHeadersJson(),
      body: JSON.stringify(supplierData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Server error'}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'فشلت العملية');
    }

    await offlineDB.put('suppliers', result.data);
    return result;
  } catch (error) {
    console.error('createSupplier error:', error);
    throw error;
  }
};

export const updateSupplierApi = async (id, supplierData) => {
  if (!navigator.onLine) {
    const data = { ...supplierData, id: parseInt(id, 10) };
    await addToQueue({ type: 'updateSupplier', payload: data });
    await offlineDB.put('suppliers', data);
    return data;
  }

  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/suppliers/${id}`, {
      method: 'PUT',
      headers: getAuthHeadersJson(),
      body: JSON.stringify(supplierData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Server error'}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'فشلت العملية');
    }

    await offlineDB.put('suppliers', result.data);
    return result;
  } catch (error) {
    console.error('updateSupplier error:', error);
    throw error;
  }
};

export const deleteSupplierApi = async (id) => {
  if (!navigator.onLine) {
    await addToQueue({ type: 'deleteSupplier', payload: { id } });
    await offlineDB.remove('suppliers', parseInt(id, 10));
    return { success: true };
  }

  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/suppliers/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Server error'}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'فشلت العملية');
    }

    await offlineDB.remove('suppliers', parseInt(id, 10));
    return result;
  } catch (error) {
    console.error('deleteSupplier error:', error);
    throw error;
  }
};
