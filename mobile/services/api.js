import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { router } from 'expo-router';

const API_URL =
  Constants.expoConfig?.extra?.API_URL || 'http://localhost:3000/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach Bearer token
api.interceptors.request.use(
  async (config) => {
    try {
      const tokensRaw = await AsyncStorage.getItem('tokens');
      if (tokensRaw) {
        const tokens = JSON.parse(tokensRaw);
        if (tokens?.accessToken) {
          config.headers.Authorization = `Bearer ${tokens.accessToken}`;
        }
      }
    } catch (err) {
      // If token read fails, proceed without auth header
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: on 401, clear tokens and navigate to login
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      try {
        await AsyncStorage.removeItem('tokens');
        await AsyncStorage.removeItem('user');
      } catch (_) {}
      router.replace('/(auth)/otp-login');
    }
    return Promise.reject(error);
  }
);

export default api;
