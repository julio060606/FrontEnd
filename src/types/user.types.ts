export interface UserMeProfile {
  id?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string | null;
  savedTripsCount: number;
  activeTrackedTripsCount: number;
  unreadAlertsCount: number;
}

export interface UpdatePhoneRequest {
  phone: string;
}
