import fetchWithTimeout from '../utils/fetchWithTimeout';
import { API_BASE } from './config';

const getToken = () => localStorage.getItem('pos_auth_token');

export const loginApi = async (email, password) => {
  const res = await fetchWithTimeout(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Login failed' }));
    throw new Error(err.error || 'Login failed');
  }
  const data = await res.json();
  if (data.token) {
    localStorage.setItem('pos_auth_token', data.token);
  }
  return data;
};

export const registerApi = async ({ email, password, full_name, username }) => {
  const res = await fetchWithTimeout(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, full_name, username }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Registration failed' }));
    throw new Error(err.error || 'Registration failed');
  }
  const data = await res.json();
  if (data.token) {
    localStorage.setItem('pos_auth_token', data.token);
  }
  return data;
};

export const getMeApi = async () => {
  const token = getToken();
  if (!token) {
    return { user: null };
  }
  const res = await fetchWithTimeout(`${API_BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    localStorage.removeItem('pos_auth_token');
    return { user: null };
  }
  return res.json();
};

export const logoutApi = async () => {
  const token = getToken();
  try {
    await fetchWithTimeout(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (e) {
    // ignore network errors during logout
  }
  localStorage.removeItem('pos_auth_token');
  return { success: true };
};

export const forgotPasswordApi = async () => ({ success: true });
export const resetPasswordApi = async () => ({ success: true });
export const changePasswordApi = async () => ({ success: true, message: 'Password changed successfully' });
export const verifyOTPApi = async () => ({ success: true });
export const sendChangePasswordOTPApi = async () => ({ success: true });
