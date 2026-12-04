import axios from 'axios';
import {
  FlightAlert,
  SimulateEventRequest,
  SimulateEventResponse,
  TripTrackingStatus,
} from '../types/alert.types';
import { API_BASE_URL, extractApiErrorMessage, getAuthHeaders, unwrapApiData } from './apiHelpers';
import { authService } from './authService';

export class PaymentRequiredError extends Error {
  public readonly status = 402;

  constructor(message = 'Se requiere activar el seguimiento personalizado ($5.00 USD) para simular eventos.') {
    super(message);
    this.name = 'PaymentRequiredError';
  }
}

export const alertService = {
  /**
   * Obtiene el contador de alertas no leídas para el badge de la Navbar.
   * Endpoint: GET /api/v1/alerts/unread-count
   */
  async getUnreadCount(): Promise<number> {
    if (!authService.getToken()) return 0;

    try {
      const response = await axios.get(`${API_BASE_URL}/alerts/unread-count`, {
        headers: getAuthHeaders(),
        timeout: 20000,
      });
      const data = unwrapApiData<{ unreadCount?: number }>(response.data);
      return typeof data?.unreadCount === 'number' ? data.unreadCount : 0;
    } catch (error) {
      console.warn('Error al obtener unread-count:', error);
      return 0;
    }
  },

  /**
   * Lista alertas del usuario (Email y SMS), opcionalmente filtradas por tripId o unreadOnly.
   * Endpoint: GET /api/v1/alerts
   */
  async getAlerts(params?: { tripId?: string; unreadOnly?: boolean }): Promise<FlightAlert[]> {
    if (!authService.getToken()) return [];

    try {
      const queryParams: Record<string, string | boolean> = {};
      if (params?.tripId) queryParams.tripId = params.tripId;
      if (params?.unreadOnly) queryParams.unreadOnly = true;

      const response = await axios.get(`${API_BASE_URL}/alerts`, {
        headers: getAuthHeaders(),
        params: queryParams,
        timeout: 30000,
      });
      const data = unwrapApiData<FlightAlert[]>(response.data);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      throw new Error(extractApiErrorMessage(error, 'No se pudieron cargar las notificaciones.'));
    }
  },

  /**
   * Marca una alerta individual como leída.
   * Endpoint: PATCH /api/v1/alerts/{alertId}/read
   */
  async markAsRead(alertId: string): Promise<void> {
    try {
      await axios.patch(
        `${API_BASE_URL}/alerts/${encodeURIComponent(alertId)}/read`,
        {},
        {
          headers: getAuthHeaders(),
          timeout: 20000,
        }
      );
      window.dispatchEvent(new CustomEvent('chasquifly:alerts-change'));
    } catch (error) {
      throw new Error(extractApiErrorMessage(error, 'No se pudo marcar la alerta como leída.'));
    }
  },

  /**
   * Marca todas las alertas del usuario como leídas.
   * Endpoint: PATCH /api/v1/alerts/read-all
   */
  async markAllAsRead(): Promise<void> {
    try {
      await axios.patch(
        `${API_BASE_URL}/alerts/read-all`,
        {},
        {
          headers: getAuthHeaders(),
          timeout: 20000,
        }
      );
      window.dispatchEvent(new CustomEvent('chasquifly:alerts-change'));
    } catch (error) {
      throw new Error(extractApiErrorMessage(error, 'No se pudieron marcar todas las alertas como leídas.'));
    }
  },

  /**
   * Consulta el estado del seguimiento personalizado de un viaje.
   * Endpoint: GET /api/v1/alerts/trips/{tripId}/tracking-status
   */
  async getTripTrackingStatus(tripId: string): Promise<TripTrackingStatus> {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/alerts/trips/${encodeURIComponent(tripId)}/tracking-status`,
        {
          headers: getAuthHeaders(),
          timeout: 20000,
        }
      );
      return unwrapApiData<TripTrackingStatus>(response.data);
    } catch (error) {
      throw new Error(extractApiErrorMessage(error, 'No se pudo consultar el estado del seguimiento.'));
    }
  },

  /**
   * Simula un evento de vuelo en tiempo real para generar alertas Email/SMS.
   * Si el viaje no fue pagado, el backend responde HTTP 402 -> lanza PaymentRequiredError.
   * Endpoint: POST /api/v1/alerts/trips/{tripId}/simulate-event
   */
  async simulateEvent(tripId: string, payload: SimulateEventRequest): Promise<SimulateEventResponse> {
    const body: SimulateEventRequest = {
      eventType: payload.eventType,
    };
    if (payload.newGate && payload.newGate.trim()) body.newGate = payload.newGate.trim();
    if (payload.newTerminal && payload.newTerminal.trim()) body.newTerminal = payload.newTerminal.trim();

    try {
      const response = await axios.post(
        `${API_BASE_URL}/alerts/trips/${encodeURIComponent(tripId)}/simulate-event`,
        body,
        {
          headers: getAuthHeaders(),
          timeout: 30000,
        }
      );
      window.dispatchEvent(new CustomEvent('chasquifly:alerts-change'));
      window.dispatchEvent(new CustomEvent('chasquifly:trips-change'));
      return unwrapApiData<SimulateEventResponse>(response.data);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 402) {
        const msg = (error.response.data as { message?: string } | undefined)?.message;
        throw new PaymentRequiredError(msg);
      }
      throw new Error(extractApiErrorMessage(error, 'No se pudo simular el evento en tiempo real.'));
    }
  },
};
