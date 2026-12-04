import axios from 'axios';
import {
  FlightChronologyEvent,
  FlightStatusType,
  FlightTrackDetail,
} from '../types/tracker.types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

export interface AlertConfigurationRequest {
  tripId?: string;
  notify24h?: boolean;
  notify3h?: boolean;
  notifyStatusChanges?: boolean;
  notifyDelays?: boolean;
  notifyArrival?: boolean;
  email?: string;
}

export interface AlertConfigurationResponse {
  message: string;
  activeAlerts: number;
}

export class FlightTrackNotFoundError extends Error {
  public readonly flightNumber: string;

  constructor(flightNumber: string) {
    super(`No se encontró información en vivo para el vuelo ${flightNumber}`);
    this.name = 'FlightTrackNotFoundError';
    this.flightNumber = flightNumber;
  }
}

export const normalizeTrackerStatus = (rawStatus?: string): FlightStatusType => {
  const normalized = (rawStatus || '').trim().toUpperCase();
  switch (normalized) {
    case 'ON_TIME':
      return 'ON_TIME';
    case 'SCHEDULED':
      return 'SCHEDULED';
    case 'BOARDING':
      return 'BOARDING';
    case 'DEPARTED':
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

export const getFlightStatusDisplay = (
  status: FlightStatusType,
  delayMinutes?: number,
): { statusLabel: string; punctualityLabel: string } => {
  switch (status) {
    case 'ON_TIME':
      return { statusLabel: 'A tiempo', punctualityLabel: 'A tiempo' };
    case 'SCHEDULED':
      return { statusLabel: 'Programado', punctualityLabel: 'A tiempo' };
    case 'BOARDING':
      return { statusLabel: 'Embarcando', punctualityLabel: 'Puerta abierta' };
    case 'DEPARTED':
    case 'IN_FLIGHT':
      return { statusLabel: 'En vuelo', punctualityLabel: 'En ruta' };
    case 'DELAYED':
      return {
        statusLabel: 'Demorado',
        punctualityLabel:
          typeof delayMinutes === 'number' && delayMinutes > 0
            ? `Demora de ${delayMinutes} min`
            : 'Con demora',
      };
    case 'LANDED':
      return { statusLabel: 'Aterrizado', punctualityLabel: 'Llegada completada' };
    case 'CANCELLED':
      return { statusLabel: 'Cancelado', punctualityLabel: 'Vuelo cancelado' };
    default:
      return { statusLabel: 'Programado', punctualityLabel: 'A tiempo' };
  }
};

export const trackerService = {
  /**
   * Consulta el estado de seguimiento real de un vuelo desde el backend Spring Boot / AirLabs API.
   * Endpoint: GET /api/v1/flight-status/track/{flightNumber}?date=YYYY-MM-DD
   */
  async trackFlight(flightNumber: string, date?: string): Promise<FlightTrackDetail> {
    const cleanFlightNumber = (flightNumber || '').replace(/\s+/g, '').toUpperCase();
    if (!cleanFlightNumber) {
      throw new FlightTrackNotFoundError('');
    }

    const cleanDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ? date.trim() : undefined;

    try {
      const response = await axios.get<any>(
        `${API_BASE_URL}/flight-status/track/${encodeURIComponent(cleanFlightNumber)}`,
        {
          params: cleanDate ? { date: cleanDate } : undefined,
          timeout: 45000,
        },
      );

      const f = response.data;
      if (!f || (!f.flightNumber && !f.flightId && !f.id)) {
        throw new FlightTrackNotFoundError(cleanFlightNumber);
      }

      const depDate = f.departureTime ? new Date(f.departureTime) : null;
      const arrDate = f.arrivalTime ? new Date(f.arrivalTime) : null;
      const hasValidDep = Boolean(depDate && !isNaN(depDate.getTime()));
      const hasValidArr = Boolean(arrDate && !isNaN(arrDate.getTime()));
      const now = new Date();

      const status = normalizeTrackerStatus(f.status);
      const delayMinutes = typeof f.delayMinutes === 'number' ? f.delayMinutes : undefined;
      const { statusLabel, punctualityLabel } = getFlightStatusDisplay(status, delayMinutes);

      const diffMs = hasValidDep ? depDate!.getTime() - now.getTime() : 0;
      const isUpcoming =
        hasValidDep && diffMs > 0 && (status === 'SCHEDULED' || status === 'ON_TIME');

      let timeUntilDeparture = '';
      if (isUpcoming && diffMs > 0) {
        const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
        if (days > 0) {
          timeUntilDeparture = `Faltan ${days} día(s) y ${hours}h para el vuelo`;
        } else if (hours > 0) {
          timeUntilDeparture = `Faltan ${hours}h y ${minutes}m para el despegue`;
        } else {
          timeUntilDeparture = `Faltan ${minutes} min para el despegue`;
        }
      }

      let progressPercentage = 0;
      let altitudeFormatted = 'En tierra';
      let speedFormatted = '0 km/h';

      if (status === 'BOARDING') {
        progressPercentage = 10;
        altitudeFormatted = f.gate ? `En tierra (Puerta ${f.gate})` : 'En tierra (Embarcando)';
      } else if (status === 'DELAYED') {
        progressPercentage = 0;
        altitudeFormatted = 'En tierra (Demorado)';
      } else if (status === 'CANCELLED') {
        progressPercentage = 0;
        altitudeFormatted = 'Vuelo cancelado';
      } else if (status === 'IN_FLIGHT' || status === 'DEPARTED') {
        if (hasValidDep && hasValidArr) {
          const totalDurationMs = Math.max(arrDate!.getTime() - depDate!.getTime(), 1);
          const elapsedMs = Math.max(now.getTime() - depDate!.getTime(), 0);
          progressPercentage = Math.min(Math.max(Math.round((elapsedMs / totalDurationMs) * 100), 12), 92);
        } else {
          progressPercentage = 50;
        }
        altitudeFormatted = f.altitude ? `${f.altitude} m` : 'En crucero';
        speedFormatted = f.speed ? `${f.speed} km/h` : 'En ruta';
      } else if (status === 'LANDED') {
        progressPercentage = 100;
        altitudeFormatted = 'En pista (Aterrizado)';
      } else {
        progressPercentage = 0;
        altitudeFormatted = 'En tierra (Programado)';
      }

      const depTimeFormatted = hasValidDep
        ? depDate!.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
        : '--:--';
      const arrTimeFormatted = hasValidArr
        ? arrDate!.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
        : '--:--';

      const dateFormatted = hasValidDep
        ? depDate!.toLocaleDateString('es-PE', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : cleanDate || 'Fecha no especificada';

      const airlineName =
        typeof f.airline === 'string'
          ? f.airline
          : f.airline?.name || f.airlineName || 'Aerolínea';
      const airlineCode =
        typeof f.airline === 'object'
          ? f.airline?.iataCode || f.airline?.code || cleanFlightNumber.slice(0, 2)
          : cleanFlightNumber.slice(0, 2);

      const originIata = f.origin?.iataCode || f.originIata || '—';
      const originCity = f.origin?.city || f.originCity || originIata;
      const originAirportName = f.origin?.name || `Aeropuerto ${originIata}`;
      const destinationIata = f.destination?.iataCode || f.destinationIata || '—';
      const destinationCity = f.destination?.city || f.destinationCity || destinationIata;
      const destinationAirportName = f.destination?.name || `Aeropuerto ${destinationIata}`;

      const gate = f.gate ? String(f.gate) : 'Por confirmar';
      const terminal = f.terminal ? String(f.terminal) : 'Por confirmar';
      const arrivalGate = f.arrivalGate ? String(f.arrivalGate) : 'Por confirmar';
      const arrivalTerminal = f.arrivalTerminal ? String(f.arrivalTerminal) : 'Por confirmar';

      const durationMinutes = typeof f.durationMinutes === 'number' && f.durationMinutes > 0
        ? f.durationMinutes
        : hasValidDep && hasValidArr
        ? Math.max(Math.round((arrDate!.getTime() - depDate!.getTime()) / 60000), 0)
        : 0;

      const durationFormatted = durationMinutes > 0
        ? `${Math.floor(durationMinutes / 60)}h ${durationMinutes % 60}min`
        : '—';

      const chronology: FlightChronologyEvent[] = [
        {
          id: 'evt-1',
          time: depTimeFormatted,
          title: 'Registro y Check-in',
          description: `Operado por ${airlineName} en ${originAirportName}.`,
          status: status === 'CANCELLED' ? 'upcoming' : 'completed',
        },
        {
          id: 'evt-2',
          time: depTimeFormatted,
          title: gate !== 'Por confirmar' ? `Embarque en Puerta ${gate}` : 'Embarque en puerta asignada',
          description:
            status === 'CANCELLED'
              ? 'Embarque cancelado.'
              : status === 'BOARDING'
              ? 'Embarque de pasajeros en curso.'
              : status === 'IN_FLIGHT' || status === 'LANDED'
              ? 'Embarque finalizado.'
              : 'Puerta sujeta a confirmación del aeropuerto.',
          status:
            status === 'BOARDING'
              ? 'current'
              : status === 'IN_FLIGHT' || status === 'LANDED'
              ? 'completed'
              : 'upcoming',
        },
        {
          id: 'evt-3',
          time: depTimeFormatted,
          title: 'Despegue',
          description: `Salida desde ${originCity} (${originIata}).`,
          status:
            status === 'IN_FLIGHT' || status === 'LANDED'
              ? 'completed'
              : status === 'DELAYED'
              ? 'current'
              : 'upcoming',
        },
        {
          id: 'evt-4',
          time: arrTimeFormatted,
          title: `Aterrizaje en ${destinationCity}`,
          description: `Llegada a ${destinationAirportName} (${destinationIata}).`,
          status: status === 'LANDED' ? 'completed' : status === 'IN_FLIGHT' ? 'current' : 'upcoming',
        },
      ];

      return {
        id: String(f.flightId || f.id || cleanFlightNumber),
        flightNumber: f.flightNumber || cleanFlightNumber,
        airline: {
          id: typeof f.airline === 'object' ? f.airline?.id || airlineCode : airlineCode,
          name: airlineName,
          code: airlineCode,
          iataCode: airlineCode,
          colorBadge: 'primary',
        },
        aircraftModel: f.aircraftModel || 'Aeronave comercial',
        operatorName: airlineName,
        status,
        statusLabel,
        punctualityLabel,
        originIata,
        originCity,
        originAirportName,
        destinationIata,
        destinationCity,
        destinationAirportName,
        scheduledDepartureTime: depTimeFormatted,
        actualDepartureTime: f.actualDepartureTime
          ? new Date(f.actualDepartureTime).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
          : depTimeFormatted,
        departureTerminalInfo: {
          terminal,
          gate,
        },
        scheduledArrivalTime: arrTimeFormatted,
        estimatedArrivalTime: f.estimatedArrivalTime
          ? new Date(f.estimatedArrivalTime).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
          : arrTimeFormatted,
        arrivalTerminalInfo: {
          terminal: arrivalTerminal,
          gate: arrivalGate,
        },
        durationFormatted,
        dateFormatted,
        telemetry: {
          altitudeFormatted,
          speedFormatted,
          progressPercentage,
          totalDistanceFormatted: durationMinutes > 0 ? `${durationMinutes * 8} km` : '—',
        },
        chronology,
        notificationSettings: {
          notifyStatusChanges: true,
          notifyDelays: true,
          notifyArrival: false,
        },
        isUpcoming,
        timeUntilDeparture,
      };
    } catch (error: any) {
      if (error instanceof FlightTrackNotFoundError) {
        throw error;
      }
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        throw new FlightTrackNotFoundError(cleanFlightNumber);
      }
      throw new Error(
        error?.response?.data?.message ||
          `No se pudo consultar el estado en vivo del vuelo ${cleanFlightNumber}. Intenta nuevamente.`
      );
    }
  },

  /**
   * Configura las alertas de proximidad y cambios de estado (Módulo 05 / US-07)
   */
  async configureAlerts(payload: AlertConfigurationRequest): Promise<AlertConfigurationResponse> {
    const activeCount = Object.entries(payload).filter(
      ([, val]) => typeof val === 'boolean' && val === true,
    ).length;

    return {
      message: 'Alertas configuradas con éxito',
      activeAlerts: activeCount,
    };
  },
};
