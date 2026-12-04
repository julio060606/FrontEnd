import { FlightAlert } from './alert.types';

export type StripeCheckoutMode = 'SIMULATED' | 'LIVE';

export interface CheckoutRequest {
  tripId?: string;
  flightId?: string;
  phone?: string;
}

export interface CheckoutResponseData {
  paymentId: string;
  tripId: string;
  mode: StripeCheckoutMode | string;
  stripeSessionId: string;
  checkoutUrl: string;
  amount: number;
  currency: string;
  registeredEmail?: string | null;
  registeredPhone?: string | null;
  benefitSummary?: string | null;
}

export interface ConfirmPaymentRequest {
  paymentId?: string;
  stripeSessionId: string;
  simulateSuccess: boolean;
}

export interface ConfirmPaymentResponseData {
  personalizedTrackingActive: boolean;
  tripId?: string;
  status?: string;
  notificationMessage: string;
  initialAlerts: FlightAlert[];
}
