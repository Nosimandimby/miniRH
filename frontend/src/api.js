import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const session = localStorage.getItem('minirh_session');
  if (session) {
    const data = JSON.parse(session);
    config.headers.Authorization = `Bearer ${data.access_token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('minirh_session');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;