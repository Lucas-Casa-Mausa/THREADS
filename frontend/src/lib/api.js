import axios from 'axios'
import { useUserStore } from '../store/userStore'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
})

// Request interceptor - Add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token')
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// A 401 ends the session only when it answers a request made with the current
// credentials: a rejected login is not an expired session, and a late response
// must not log out whoever logged in after it.
const isSessionExpired = ({ config, response }) => {
  if (response?.status !== 401 || config.url === '/api/auth/login') return false
  const token = localStorage.getItem('access_token')
  return config.headers.Authorization === (token ? `Bearer ${token}` : undefined)
}

// Response interceptor - Handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (isSessionExpired(error)) {
      useUserStore.getState().expireSession()
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  register: (data) => api.post('/api/auth/register', data),
  login: (data) => api.post('/api/auth/login', data),
  // Pass a token to check it before it becomes the stored session.
  me: (token) =>
    api.get('/api/auth/me', token && { headers: { Authorization: `Bearer ${token}` } }),
}

// Progress API
export const progressAPI = {
  getProgress: (userId) => api.get(`/api/progress/${userId}`),
  updateProgress: (data) => api.post('/api/progress/', data),
}

// Quiz API
export const quizAPI = {
  getQuestions: () => api.get('/api/quiz/questions'),
  submitAnswer: (data) => api.post('/api/quiz/submit', data),
  getResults: (userId) => api.get(`/api/quiz/results/${userId}`),
  getSummary: (userId) => api.get(`/api/quiz/summary/${userId}`),
}

export default api
