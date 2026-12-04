export type AlertChannel = 'EMAIL' | 'SMS';

export type SimulationEventType =
  | 'GATE_CHANGE'
  | 'BOARDING'
  | 'DELAYED'
  | 'CANCELLED'
  | 'REMINDER_3H';

export interface FlightAlert {
  alertId?: string;
  id?: string;
  tripId?: string;
  channel: AlertChannel | string;
  recipientEmail?: string | null;
  recipientPhone?: string | null;
  subject?: string | null;
  messagePayload: string;
  isRead: boolean;
  sentAt: string;
  eventType?: string;
}

export interface TripTrackingStatus {
  tripId: string;
  personalizedTracking: boolean;
  trackingStatus: string;
  trackingActivatedAt?: string | null;
  notifyEmail?: string | null;
  notifyPhone?: string | null;
  trackingInfoMessage?: string | null;
  unreadAlertsCount?: number;
}

export interface SimulateEventRequest {
  eventType: SimulationEventType;
  newGate?: string;
  newTerminal?: string;
}

export interface SimulateEventResponse {
  message?: string;
  alerts?: FlightAlert[];
  generatedAlerts?: FlightAlert[];
  eventType?: string;
  [key: string]: unknown;
}
