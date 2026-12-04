import axios from 'axios';
import {
  CheckoutRequest,
  CheckoutResponseData,
  ConfirmPaymentRequest,
  ConfirmPaymentResponseData,
} from '../types/payment.types';
import { API_BASE_URL, extractApiErrorMessage, getAuthHeaders, unwrapApiData } from './apiHelpers';

const PENDING_STRIPE_SESSION_KEY = 'chasquifly_pending_stripe_payment';

export interface PendingStripeSession {
  paymentId: string;
  stripeSessionId: string;
  tripId?: string;
}

export const paymentService = {
  /**
   * Inicia el checkout de seguimiento personalizado ($5.00 USD) en Stripe (SIMULATED o LIVE).
   * Endpoint: POST /api/v1/payments/personalized-tracking/checkout
   */
  async initiateCheckout(payload: CheckoutRequest): Promise<CheckoutResponseData> {
    const body: CheckoutRequest = {};
    if (payload.tripId) body.tripId = payload.tripId;
    if (payload.flightId) body.flightId = payload.flightId;
    if (payload.phone && payload.phone.trim()) body.phone = payload.phone.trim();

    try {
      const response = await axios.post(
        `${API_BASE_URL}/payments/personalized-tracking/checkout`,
        body,
        {
          headers: getAuthHeaders(),
          timeout: 45000,
        }
      );
      return unwrapApiData<CheckoutResponseData>(response.data);
    } catch (error) {
      throw new Error(
        extractApiErrorMessage(error, 'No se pudo iniciar el proceso de pago con Stripe.')
      );
    }
  },

  /**
   * Confirma el pago y activa el seguimiento personalizado en tiempo real.
   * Endpoint: POST /api/v1/payments/personalized-tracking/confirm
   */
  async confirmPayment(payload: ConfirmPaymentRequest): Promise<ConfirmPaymentResponseData> {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/payments/personalized-tracking/confirm`,
        payload,
        {
          headers: getAuthHeaders(),
          timeout: 45000,
        }
      );
      const data = unwrapApiData<ConfirmPaymentResponseData>(response.data);
      if (data?.personalizedTrackingActive) {
        this.clearPendingSession();
        window.dispatchEvent(new CustomEvent('chasquifly:trips-change'));
        window.dispatchEvent(new CustomEvent('chasquifly:alerts-change'));
      }
      return data;
    } catch (error) {
      throw new Error(
        extractApiErrorMessage(error, 'No se pudo confirmar el pago. Verifica e intenta nuevamente.')
      );
    }
  },

  savePendingSession(session: PendingStripeSession): void {
    sessionStorage.setItem(PENDING_STRIPE_SESSION_KEY, JSON.stringify(session));
  },

  getPendingSession(sessionId?: string | null): PendingStripeSession | null {
    const raw = sessionStorage.getItem(PENDING_STRIPE_SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as PendingStripeSession;
      if (sessionId && parsed.stripeSessionId && parsed.stripeSessionId !== sessionId) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },

  clearPendingSession(): void {
    sessionStorage.removeItem(PENDING_STRIPE_SESSION_KEY);
  },
};
