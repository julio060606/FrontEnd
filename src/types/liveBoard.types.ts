export type LiveBoardType = 'DEPARTURES' | 'ARRIVALS';

export type LiveFlightStatus =
  | 'ON_TIME'
  | 'SCHEDULED'
  | 'BOARDING'
  | 'DEPARTED'
  | 'IN_FLIGHT'
  | 'DELAYED'
  | 'LANDED'
  | 'CANCELLED';

export interface LiveFlight {
  id: string;
  flightNumber: string;
  airline: string;
  airlineCode?: string;
  originIata?: string;
  destinationIata?: string;
  locationLabel: string;
  scheduledTime: string;
  estimatedTime: string;
  gate: string;
  terminal: string;
  status: LiveFlightStatus;
  delayMinutes?: number;
}

export interface LiveBoardQuery {
  airport: string;
  type: LiveBoardType;
}
