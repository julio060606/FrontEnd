import axios from 'axios';
import { LiveBoardQuery, LiveFlight, LiveFlightStatus } from '../types/liveBoard.types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

const normalizeLiveStatus = (rawStatus?: string): LiveFlightStatus => {
  const status = (rawStatus || '').trim().toUpperCase();
  switch (status) {
    case 'ON_TIME':
      return 'ON_TIME';
    case 'SCHEDULED':
      return 'SCHEDULED';
    case 'BOARDING':
      return 'BOARDING';
    case 'DEPARTED':
      return 'DEPARTED';
    case 'IN_FLIGHT':
    case 'ACTIVE':
    case 'EN_ROUTE':
      return 'IN_FLIGHT';
    case 'DELAYED':
      return 'DELAYED';
    case 'LANDED':
      return 'LANDED';
    case 'CANCELLED':
    case 'CANCELED':
      return 'CANCELLED';
    default:
      return 'SCHEDULED';
  }
};

const formatBoardTime = (rawTime?: string): string => {
  if (!rawTime) return '--:--';
  if (/^\d{2}:\d{2}$/.test(rawTime.trim())) {
    return rawTime.trim();
  }
  const parsed = new Date(rawTime);
  if (!isNaN(parsed.getTime())) {
    return parsed.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  }
  return '--:--';
};

const mapDtoToLiveFlight = (dto: any, queryType: LiveBoardQuery['type'], index: number): LiveFlight => {
  const flightNumber = String(dto.flightNumber || dto.flight_iata || dto.code || '').trim().toUpperCase();
  const airlineName =
    typeof dto.airline === 'string'
      ? dto.airline
      : dto.airline?.name || dto.airlineName || 'Aerolínea';
  const airlineCode =
    typeof dto.airline === 'object' ? dto.airline?.iataCode || dto.airline?.code : dto.airlineCode;

  const originIata = dto.origin?.iataCode || dto.originIata || '';
  const originCity = dto.origin?.city || dto.originCity || '';
  const destinationIata = dto.destination?.iataCode || dto.destinationIata || '';
  const destinationCity = dto.destination?.city || dto.destinationCity || '';

  const locationLabel =
    dto.locationLabel ||
    (queryType === 'ARRIVALS'
      ? originCity
        ? `${originCity}${originIata ? ` (${originIata})` : ''}`
        : originIata || 'Origen'
      : destinationCity
      ? `${destinationCity}${destinationIata ? ` (${destinationIata})` : ''}`
      : destinationIata || 'Destino');

  const rawTime =
    queryType === 'ARRIVALS'
      ? dto.scheduledTime || dto.arrivalTime || dto.departureTime
      : dto.scheduledTime || dto.departureTime || dto.arrivalTime;
  const rawEstimated =
    dto.estimatedTime ||
    (queryType === 'ARRIVALS' ? dto.estimatedArrivalTime || rawTime : dto.estimatedDepartureTime || rawTime);

  return {
    id: String(dto.flightId || dto.id || flightNumber || `live-${index}`),
    flightNumber,
    airline: airlineName,
    airlineCode,
    originIata,
    destinationIata,
    locationLabel,
    scheduledTime: formatBoardTime(rawTime),
    estimatedTime: formatBoardTime(rawEstimated),
    gate: dto.gate ? String(dto.gate) : '—',
    terminal: dto.terminal ? String(dto.terminal) : '—',
    status: normalizeLiveStatus(dto.status),
    delayMinutes: typeof dto.delayMinutes === 'number' && dto.delayMinutes > 0 ? dto.delayMinutes : undefined,
  };
};

export const liveBoardService = {
  /**
   * Obtiene los vuelos en vivo reales desde Spring Boot / AirLabs API para un aeropuerto y operación.
   * Sin mocks ni auto-polling: solo se ejecuta bajo demanda.
   */
  async getLiveFlights(query: LiveBoardQuery): Promise<LiveFlight[]> {
    const airport = query.airport.trim().toUpperCase();
    const response = await axios.get<any[]>(`${API_BASE_URL}/flight-status/live`, {
      params: {
        airport,
        type: query.type,
      },
      timeout: 45000,
    });

    if (!Array.isArray(response.data)) {
      return [];
    }

    return response.data
      .map((item, idx) => mapDtoToLiveFlight(item, query.type, idx))
      .filter((item) => Boolean(item.flightNumber));
  },
};
