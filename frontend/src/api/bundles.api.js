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

export const getBundlesApi = async () => {
  if (!navigator.onLine) {
    return await offlineDB.getAll('bundles');
  }
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/bundles`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Failed to fetch bundles'}`);
    }
    const data = await response.json();
    for (const bundle of data) {
      await offlineDB.put('bundles', bundle);
    }
    return data;
  } catch (error) {
    console.error('getBundles error:', error);
    throw error;
  }
};

export const getBundleByIdApi = async (id) => {
  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/bundles/${id}`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Failed to fetch bundle'}`);
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('getBundleById error:', error);
    throw error;
  }
};

export const createBundleApi = async (bundleData) => {
  if (bundleData.id !== undefined) {
    console.error('[createBundleApi] Refusing to POST with id — use updateBundleApi instead', bundleData.id);
    throw new Error('Cannot create a bundle that already has an id. Use updateBundleApi.');
  }

  if (!navigator.onLine) {
    const tempId = Date.now();
    const data = { ...bundleData, id: tempId, created_at: new Date().toISOString() };
    await addToQueue({ type: 'createBundle', payload: data });
    await offlineDB.put('bundles', data);
    return data;
  }

  try {
    let body;
    let headers;

    if (bundleData.image instanceof File) {
      const formData = new FormData();
      Object.keys(bundleData).forEach(key => {
        if (key !== 'image' && bundleData[key] !== undefined) {
          if (key === 'items' && Array.isArray(bundleData[key])) {
            formData.append('items', JSON.stringify(bundleData[key]));
          } else if (key === 'image_url' && typeof bundleData[key] === 'string' && bundleData[key].startsWith('data:')) {
            return;
          } else {
            formData.append(key, bundleData[key]);
          }
        }
      });
      formData.append('image', bundleData.image);
      body = formData;
      headers = getAuthHeaders();
    } else {
      const jsonData = { ...bundleData };
      delete jsonData.id;
      if (Array.isArray(jsonData.items)) {
        jsonData.items = JSON.stringify(jsonData.items);
      }
      if (typeof jsonData.image_url === 'string' && jsonData.image_url.startsWith('data:')) {
        delete jsonData.image_url;
      }
      body = JSON.stringify(jsonData);
      headers = getAuthHeadersJson();
    }

    const response = await fetchWithTimeout(`${API_BASE}/api/bundles`, {
      method: 'POST',
      headers,
      body,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Server error'}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'فشلت العملية');
    }

    await offlineDB.put('bundles', result.data);
    return result;
  } catch (error) {
    console.error('createBundle error:', error);
    throw error;
  }
};

export const updateBundleApi = async (id, bundleData) => {
  if (!navigator.onLine) {
    const data = { ...bundleData, id: parseInt(id, 10) };
    await addToQueue({ type: 'updateBundle', payload: data });
    await offlineDB.put('bundles', data);
    return data;
  }

  try {
    let body;
    let headers;

    if (bundleData.image instanceof File) {
      const formData = new FormData();
      Object.keys(bundleData).forEach(key => {
        if (key !== 'image' && bundleData[key] !== undefined) {
          if (key === 'items' && Array.isArray(bundleData[key])) {
            formData.append('items', JSON.stringify(bundleData[key]));
          } else if (key === 'image_url' && typeof bundleData[key] === 'string' && bundleData[key].startsWith('data:')) {
            return;
          } else {
            formData.append(key, bundleData[key]);
          }
        }
      });
      formData.append('image', bundleData.image);
      body = formData;
      headers = getAuthHeaders();
    } else {
      const jsonData = { ...bundleData };
      delete jsonData.id;
      if (Array.isArray(jsonData.items)) {
        jsonData.items = JSON.stringify(jsonData.items);
      }
      if (typeof jsonData.image_url === 'string' && jsonData.image_url.startsWith('data:')) {
        delete jsonData.image_url;
      }
      body = JSON.stringify(jsonData);
      headers = getAuthHeadersJson();
    }

    const response = await fetchWithTimeout(`${API_BASE}/api/bundles/${id}`, {
      method: 'PUT',
      headers,
      body,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Server error'}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'فشلت العملية');
    }

    await offlineDB.put('bundles', result.data);
    return result;
  } catch (error) {
    console.error('updateBundle error:', error);
    throw error;
  }
};

export const deleteBundleApi = async (id) => {
  if (!navigator.onLine) {
    await addToQueue({ type: 'deleteBundle', payload: { id } });
    await offlineDB.remove('bundles', parseInt(id, 10));
    return { success: true };
  }

  try {
    const response = await fetchWithTimeout(`${API_BASE}/api/bundles/${id}`, {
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

    await offlineDB.remove('bundles', parseInt(id, 10));
    return result;
  } catch (error) {
    console.error('deleteBundle error:', error);
    throw error;
  }
};
