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

export const getHeldOrdersApi = async (type = 'hold') => {
  if (!navigator.onLine) {
    const all = await offlineDB.getAll('held_orders');
    return all.filter(o => o.type === type);
  }

  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/held-orders?type=${encodeURIComponent(type)}`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Failed to fetch held orders'}`);
    }
    const result = await response.json();
    const data = result.data || [];
    for (const order of data) {
      await offlineDB.put('held_orders', order);
    }
    return data;
  } catch (error) {
    console.error('getHeldOrders error:', error);
    throw error;
  }
};

export const createHeldOrderApi = async (payload) => {
  if (!navigator.onLine) {
    const tempId = Date.now();
    const record = {
      ...payload,
      id: tempId,
      cart_data: typeof payload.cart_data === 'string' ? payload.cart_data : JSON.stringify(payload.cart_data),
      created_at: new Date().toISOString(),
    };
    await addToQueue({ type: 'CREATE_HELD_ORDER', payload });
    await offlineDB.put('held_orders', record);
    return { success: true, data: record };
  }

  try {
    const body = {
      ...payload,
      cart_data: typeof payload.cart_data === 'string' ? payload.cart_data : JSON.stringify(payload.cart_data),
    };
    const response = await fetchWithTimeout(`${API_BASE}/api/held-orders`, {
      method: 'POST',
      headers: getAuthHeadersJson(),
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Server error'}`);
    }
    const result = await response.json();
    if (!result.success) throw new Error(result.error || 'فشلت العملية');
    await offlineDB.put('held_orders', result.data);
    return result;
  } catch (error) {
    console.error('createHeldOrder error:', error);
    throw error;
  }
};

export const getHeldOrderByIdApi = async (id) => {
  if (!navigator.onLine) {
    return await offlineDB.getById('held_orders', parseInt(id, 10));
  }

  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/held-orders/${id}`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Failed to fetch held order'}`);
    }
    const result = await response.json();
    if (!result.success) throw new Error(result.error || 'فشلت العملية');
    return result.data;
  } catch (error) {
    console.error('getHeldOrderById error:', error);
    throw error;
  }
};

export const deleteHeldOrderApi = async (id) => {
  if (!navigator.onLine) {
    const record = await offlineDB.getById('held_orders', parseInt(id, 10));
    await addToQueue({ type: 'DELETE_HELD_ORDER', payload: { id } });
    await offlineDB.remove('held_orders', parseInt(id, 10));
    let parsed = null;
    try { parsed = JSON.parse(record?.cart_data || '{}'); } catch (e) {}
    return { success: true, data: { id: parseInt(id, 10), cart_data: parsed, type: record?.type } };
  }

  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/held-orders/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Server error'}`);
    }
    const result = await response.json();
    if (!result.success) throw new Error(result.error || 'فشلت العملية');
    await offlineDB.remove('held_orders', parseInt(id, 10));
    return result;
  } catch (error) {
    console.error('deleteHeldOrder error:', error);
    throw error;
  }
};
