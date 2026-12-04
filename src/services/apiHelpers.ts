import axios from 'axios';
import { authService } from './authService';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

export const getAuthHeaders = (): Record<string, string> => {
  const token = authService.getToken();
  if (!token) {
    throw new Error('Debes iniciar sesión para continuar.');
  }
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
};

export const unwrapApiData = <T>(payload: unknown): T => {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    const record = payload as { data?: T };
    if (record.data !== undefined) {
      return record.data;
    }
  }
  return payload as T;
};

export const extractApiErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string } | undefined;
    if (data?.message) return data.message;
    if (data?.error) return data.error;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};
