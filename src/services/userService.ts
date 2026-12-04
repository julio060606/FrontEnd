import axios from 'axios';
import { UserMeProfile } from '../types/user.types';
import { API_BASE_URL, extractApiErrorMessage, getAuthHeaders, unwrapApiData } from './apiHelpers';
import { authService } from './authService';

const syncStoredUserPhone = (phone?: string | null): void => {
  const updateStorage = (storage: Storage) => {
    const raw = storage.getItem('auth_user');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      parsed.phone = phone ?? undefined;
      storage.setItem('auth_user', JSON.stringify(parsed));
    } catch {
      // ignore malformed json
    }
  };
  updateStorage(localStorage);
  updateStorage(sessionStorage);
};

export const userService = {
  /**
   * Obtiene el perfil del usuario actual junto con contadores de viajes y alertas.
   * Endpoint: GET /api/v1/users/me
   */
  async getMe(): Promise<UserMeProfile> {
    try {
      const response = await axios.get(`${API_BASE_URL}/users/me`, {
        headers: getAuthHeaders(),
        timeout: 30000,
      });
      const profile = unwrapApiData<UserMeProfile>(response.data);
      if (profile && authService.getCurrentUser()) {
        syncStoredUserPhone(profile.phone);
      }
      return profile;
    } catch (error) {
      throw new Error(extractApiErrorMessage(error, 'No se pudo obtener el perfil de usuario.'));
    }
  },

  /**
   * Actualiza el número celular del usuario para alertas SMS simuladas.
   * Endpoint: PATCH /api/v1/users/me
   */
  async updatePhone(phone: string): Promise<UserMeProfile> {
    try {
      const response = await axios.patch(
        `${API_BASE_URL}/users/me`,
        { phone: phone.trim() },
        {
          headers: getAuthHeaders(),
          timeout: 30000,
        }
      );
      const updated = unwrapApiData<UserMeProfile>(response.data);
      syncStoredUserPhone(updated?.phone ?? phone.trim());
      window.dispatchEvent(new Event('chasquifly:auth-change'));
      window.dispatchEvent(new CustomEvent('chasquifly:trips-change'));
      return updated;
    } catch (error) {
      throw new Error(extractApiErrorMessage(error, 'No se pudo actualizar el número de celular.'));
    }
  },
};
