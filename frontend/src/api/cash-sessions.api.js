import { offlineDB } from '../services/db.service';
import fetchWithTimeout from '../utils/fetchWithTimeout';
import { API_BASE } from './config';

function getAuthHeaders() {
  return {};
}

function getAuthHeadersJson() {
  return { 'Content-Type': 'application/json' };
}

export const getCurrentCashSessionApi = async () => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/cash-sessions/current`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Failed to fetch current session'}`);
    }
    const result = await response.json();
    return result.data;
  } catch (error) {
    console.error('getCurrentCashSession error:', error);
    throw error;
  }
};

export const openCashSessionApi = async (openingAmount) => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/cash-sessions/open`, {
      method: 'POST',
      headers: getAuthHeadersJson(),
      body: JSON.stringify({ opening_amount: openingAmount }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      let msg = errorText;
      try { const j = JSON.parse(errorText); msg = j.error || j.message || errorText; } catch (e) {}
      throw new Error(msg);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Failed to open cash session');
    }
    return result;
  } catch (error) {
    console.error('openCashSession error:', error);
    throw error;
  }
};

export const closeCashSessionApi = async (sessionId, closingAmount, notes) => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/cash-sessions/${sessionId}/close`, {
      method: 'POST',
      headers: getAuthHeadersJson(),
      body: JSON.stringify({ closing_amount: closingAmount, notes: notes || '' }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      let msg = errorText;
      try { const j = JSON.parse(errorText); msg = j.error || j.message || errorText; } catch (e) {}
      throw new Error(msg);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Failed to close cash session');
    }
    return result;
  } catch (error) {
    console.error('closeCashSession error:', error);
    throw error;
  }
};

export const getCashSessionsHistoryApi = async (page = 1, limit = 25) => {
  try {
    const params = new URLSearchParams();
    params.set('page', page);
    params.set('limit', limit);
    const response = await fetchWithTimeout(`${API_BASE}/api/cash-sessions?${params}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Failed to fetch sessions'}`);
    }

    const result = await response.json();
    return result;
  } catch (error) {
    console.error('getCashSessionsHistory error:', error);
    throw error;
  }
};
