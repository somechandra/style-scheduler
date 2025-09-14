import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for handling auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      window.location.href = '/auth/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  requestOtp: (data: { email?: string; phone?: string }) =>
    api.post('/auth/otp/request', data),

  verifyOtp: (data: { email?: string; phone?: string; otp: string; name?: string }) =>
    api.post('/auth/otp/verify', data),

  refreshToken: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }),

  getProfile: () => api.get('/auth/me'),
};

// Salons API
export const salonsApi = {
  search: (params: any) => api.get('/salons', { params }),
  getById: (id: string) => api.get(`/salons/${id}`),
  create: (data: any) => api.post('/salons', data),
  update: (id: string, data: any) => api.patch(`/salons/${id}`, data),
  getMySalons: () => api.get('/salons/my-salons'),
};

// Services API
export const servicesApi = {
  getBysalon: (salonId: string, params?: any) =>
    api.get(`/salons/${salonId}/services`, { params }),
  create: (salonId: string, data: any) =>
    api.post(`/salons/${salonId}/services`, data),
  update: (salonId: string, serviceId: string, data: any) =>
    api.patch(`/salons/${salonId}/services/${serviceId}`, data),
  delete: (salonId: string, serviceId: string) =>
    api.delete(`/salons/${salonId}/services/${serviceId}`),
};

// Staff API
export const staffApi = {
  getBysalon: (salonId: string, params?: any) =>
    api.get(`/salons/${salonId}/staff`, { params }),
  create: (salonId: string, data: any) =>
    api.post(`/salons/${salonId}/staff`, data),
  update: (salonId: string, staffId: string, data: any) =>
    api.patch(`/salons/${salonId}/staff/${staffId}`, data),
  delete: (salonId: string, staffId: string) =>
    api.delete(`/salons/${salonId}/staff/${staffId}`),
};

// Availability API
export const availabilityApi = {
  getSlots: (salonId: string, params: any) =>
    api.get(`/salons/${salonId}/availability`, { params }),
  createManualAvailability: (salonId: string, data: any) =>
    api.post(`/salons/${salonId}/availability/manual`, data),
  updateManualAvailability: (id: string, data: any) =>
    api.patch(`/salons/${id}/availability/manual/${id}`, data),
};

// Bookings API
export const bookingsApi = {
  create: (salonId: string, data: any) =>
    api.post(`/bookings/salons/${salonId}`, data),
  getMyBookings: (params?: any) =>
    api.get('/bookings/me', { params }),
  getById: (id: string) =>
    api.get(`/bookings/${id}`),
  update: (id: string, data: any) =>
    api.patch(`/bookings/${id}`, data),
  cancel: (id: string) =>
    api.patch(`/bookings/${id}/cancel`),
};