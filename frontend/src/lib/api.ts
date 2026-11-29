import axios, { InternalAxiosRequestConfig } from 'axios';
import { supabase } from './supabase';
import { API_URL } from './config';

/**
 * Agrega el JWT de la sesión de Supabase como `Authorization: Bearer <token>`.
 * Si no hay sesión, la petición sale sin el header.
 */
export const attachAuthToken = async (
  config: InternalAxiosRequestConfig,
): Promise<InternalAxiosRequestConfig> => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
};

/** Cliente HTTP único para hablar con el backend de QuickMarket. */
export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use(attachAuthToken);
