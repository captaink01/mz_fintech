import axios from 'axios';
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 65000,
});
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('token');
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (
      err.response?.status === 401 &&
      err.config?.headers?.Authorization === 'Bearer ' + sessionStorage.getItem('token')
    ) {
      sessionStorage.removeItem('token');
      if (location.pathname !== '/login') location.replace('/login');
    }
    return Promise.reject(err);
  },
);
export default api;
