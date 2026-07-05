import fetchWithTimeout from '../utils/fetchWithTimeout';
import { API_BASE } from './config';

function getAuthHeaders() {
  return {};
}

function getAuthHeadersJson() {
  return { 'Content-Type': 'application/json' };
}

export const getPromotionsApi = async () => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/promotions`, { headers: getAuthHeaders() });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error('getPromotions error:', error);
    throw error;
  }
};

export const getActivePromotionsApi = async () => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/promotions/active`, { headers: getAuthHeaders() });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error('getActivePromotions error:', error);
    throw error;
  }
};

export const getPromotionByIdApi = async (id) => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/promotions/${id}`, { headers: getAuthHeaders() });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error('getPromotionById error:', error);
    throw error;
  }
};

export const createPromotionApi = async (data) => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/promotions`, {
      method: 'POST', headers: getAuthHeadersJson(), body: JSON.stringify(data),
    });
    if (!response.ok) { const t = await response.text(); throw new Error(`HTTP ${response.status}: ${t}`); }
    const result = await response.json();
    if (!result.success) throw new Error(result.error || 'فشلت العملية');
    return result;
  } catch (error) {
    console.error('createPromotion error:', error);
    throw error;
  }
};

export const updatePromotionApi = async (id, data) => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/promotions/${id}`, {
      method: 'PUT', headers: getAuthHeadersJson(), body: JSON.stringify(data),
    });
    if (!response.ok) { const t = await response.text(); throw new Error(`HTTP ${response.status}: ${t}`); }
    const result = await response.json();
    if (!result.success) throw new Error(result.error || 'فشلت العملية');
    return result;
  } catch (error) {
    console.error('updatePromotion error:', error);
    throw error;
  }
};

export const deletePromotionApi = async (id) => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/promotions/${id}`, {
      method: 'DELETE', headers: getAuthHeaders(),
    });
    if (!response.ok) { const t = await response.text(); throw new Error(`HTTP ${response.status}: ${t}`); }
    const result = await response.json();
    if (!result.success) throw new Error(result.error || 'فشلت العملية');
    return result;
  } catch (error) {
    console.error('deletePromotion error:', error);
    throw error;
  }
};
