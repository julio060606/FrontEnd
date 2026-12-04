/**
 * Suite de pruebas unitarias para trackerService y liveBoardService (AirLabs API / FIDS).
 * Verifica el envío de ?date, manejo de 404 sin mocks, mapeo de todos los estados reales y FIDS.
 */
import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildFlightChronology,
  FlightTrackNotFoundError,
  getFlightStatusDisplay,
  normalizeTrackerStatus,
  trackerService,
} from './trackerService';
import { liveBoardService } from './liveBoardService';

describe('trackerService y liveBoardService (AirLabs en vivo)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('consulta GET /flight-status/track/{flightNumber} enviando ?date=YYYY-MM-DD', async () => {
    const getSpy = vi.spyOn(axios, 'get').mockResolvedValueOnce({
      data: {
        flightId: 'uuid-live-1',
        flightNumber: 'LP2127',
        status: 'IN_FLIGHT',
        airline: { id: 1, iataCode: 'LP', name: 'LATAM Perú' },
        origin: { iataCode: 'LIM', city: 'Lima', name: 'Aeropuerto Jorge Chávez' },
        destination: { iataCode: 'CUZ', city: 'Cusco', name: 'Aeropuerto Velasco Astete' },
        departureTime: '2026-12-04T14:00:00Z',
        arrivalTime: '2026-12-04T15:20:00Z',
        durationMinutes: 80,
        gate: '14',
        terminal: 'T1',
      },
    });

    const result = await trackerService.trackFlight('lp 2127', '2026-12-04');

    expect(getSpy).toHaveBeenCalledWith(
      expect.stringContaining('/flight-status/track/LP2127'),
      expect.objectContaining({
        params: { date: '2026-12-04' },
      }),
    );
    expect(result.flightNumber).toBe('LP2127');
    expect(result.status).toBe('IN_FLIGHT');
    expect(result.statusLabel).toBe('En vuelo');
    expect(result.departureTerminalInfo.gate).toBe('14');
  });

  it('lanza FlightTrackNotFoundError con mensaje amigable ante 404 sin devolver datos simulados', async () => {
    const error404 = Object.assign(new Error('Not Found'), {
      isAxiosError: true,
      response: { status: 404 },
    });
    vi.spyOn(axios, 'get').mockRejectedValueOnce(error404);
    vi.spyOn(axios, 'isAxiosError').mockReturnValueOnce(true);

    await expect(trackerService.trackFlight('XX9999', '2026-12-04')).rejects.toThrow(
      FlightTrackNotFoundError,
    );

    vi.spyOn(axios, 'get').mockRejectedValueOnce(error404);
    vi.spyOn(axios, 'isAxiosError').mockReturnValueOnce(true);

    await expect(trackerService.trackFlight('XX9999')).rejects.toThrow(
      'No se encontró información en vivo para el vuelo XX9999',
    );
  });

  it('mapea todos los estados reales de AirLabs a etiquetas limpias en español', () => {
    expect(getFlightStatusDisplay(normalizeTrackerStatus('ON_TIME')).statusLabel).toBe('A tiempo');
    expect(getFlightStatusDisplay(normalizeTrackerStatus('SCHEDULED')).statusLabel).toBe('Programado');
    expect(getFlightStatusDisplay(normalizeTrackerStatus('BOARDING')).statusLabel).toBe('Embarcando');
    expect(getFlightStatusDisplay(normalizeTrackerStatus('IN_FLIGHT')).statusLabel).toBe('En vuelo');
    expect(getFlightStatusDisplay(normalizeTrackerStatus('DELAYED'), 25)).toEqual({
      statusLabel: 'Demorado',
      punctualityLabel: 'Demora de 25 min',
    });
    expect(getFlightStatusDisplay(normalizeTrackerStatus('LANDED')).statusLabel).toBe('Aterrizado');
    expect(getFlightStatusDisplay(normalizeTrackerStatus('CANCELLED')).statusLabel).toBe('Cancelado');
  });

  it('liveBoardService consulta GET /flight-status/live con aeropuerto y tipo sin usar mocks', async () => {
    const getSpy = vi.spyOn(axios, 'get').mockResolvedValueOnce({
      data: [
        {
          flightId: 'fids-1',
          flightNumber: 'LP2127',
          airline: { iataCode: 'LP', name: 'LATAM Perú' },
          origin: { iataCode: 'LIM', city: 'Lima' },
          destination: { iataCode: 'CUZ', city: 'Cusco' },
          departureTime: '2026-12-04T15:30:00Z',
          gate: '18',
          terminal: 'T1',
          status: 'BOARDING',
        },
      ],
    });

    const flights = await liveBoardService.getLiveFlights({
      airport: 'lim',
      type: 'DEPARTURES',
    });

    expect(getSpy).toHaveBeenCalledWith(
      expect.stringContaining('/flight-status/live'),
      expect.objectContaining({
        params: { airport: 'LIM', type: 'DEPARTURES' },
      }),
    );
    expect(flights).toHaveLength(1);
    expect(flights[0]).toMatchObject({
      flightNumber: 'LP2127',
      airline: 'LATAM Perú',
      locationLabel: 'Cusco (CUZ)',
      gate: '18',
      status: 'BOARDING',
    });
  });

  it('construye dinámicamente los 5 hitos de cronología con horas (-2h, -40m, salida y llegada) y descripciones reales', () => {
    const depDate = new Date(2026, 11, 4, 14, 0, 0); // 14:00 local
    const arrDate = new Date(2026, 11, 4, 15, 25, 0); // 15:25 local

    const events = buildFlightChronology({
      flightNumber: 'LP2127',
      airlineName: 'LATAM Perú',
      originName: 'Aeropuerto Jorge Chávez',
      originIata: 'LIM',
      destinationName: 'Aeropuerto Alejandro Velasco Astete',
      destinationCity: 'Cusco',
      destinationIata: 'CUZ',
      departureDate: depDate,
      arrivalDate: arrDate,
      terminal: 'T2',
      gate: '18',
      status: 'IN_FLIGHT',
    });

    expect(events).toHaveLength(5);
    expect(events[0]).toMatchObject({
      title: 'Check-in abierto',
      time: '12:00',
      description: 'Mostrador y maletas en Aeropuerto Jorge Chávez (LIM) · Terminal T2.',
      status: 'completed',
    });
    expect(events[1]).toMatchObject({
      title: 'Embarque iniciado',
      time: '13:20',
      description: 'Llamado por grupos en puerta 18.',
      status: 'completed',
    });
    expect(events[2]).toMatchObject({
      title: 'Salida programada',
      time: '14:00',
      description: 'Cierre de compuertas del vuelo LP2127 (LATAM Perú).',
      status: 'completed',
    });
    expect(events[3]).toMatchObject({
      title: 'Despegue / Estado en ruta',
      time: '14:00',
      description: 'Vuelo LP2127 rumbo a Cusco (CUZ).',
      status: 'current',
    });
    expect(events[4]).toMatchObject({
      title: 'Llegada estimada',
      time: '15:25',
      description: 'Arribo programado a Aeropuerto Alejandro Velasco Astete (CUZ).',
      status: 'upcoming',
    });
  });

  it('calcula los estados visuales de la cronología para SCHEDULED, BOARDING, DELAYED, LANDED y CANCELLED', () => {
    const base = {
      flightNumber: 'AA918',
      airlineName: 'American Airlines',
      originName: 'Aeropuerto Jorge Chávez',
      originIata: 'LIM',
      destinationName: 'Miami International Airport',
      destinationCity: 'Miami',
      destinationIata: 'MIA',
      departureDate: new Date(2026, 11, 4, 23, 30, 0),
      arrivalDate: new Date(2026, 11, 5, 5, 15, 0),
    };

    const scheduled = buildFlightChronology({ ...base, status: 'SCHEDULED' });
    expect(scheduled.map((e) => e.status)).toEqual([
      'current',
      'upcoming',
      'upcoming',
      'upcoming',
      'upcoming',
    ]);
    expect(scheduled[0].description).toContain('Terminal T1.');
    expect(scheduled[1].description).toContain('puerta por asignar.');

    const boarding = buildFlightChronology({ ...base, status: 'BOARDING' });
    expect(boarding.map((e) => e.status)).toEqual([
      'completed',
      'current',
      'upcoming',
      'upcoming',
      'upcoming',
    ]);

    const delayed = buildFlightChronology({ ...base, status: 'DELAYED' });
    expect(delayed.map((e) => e.status)).toEqual([
      'completed',
      'completed',
      'completed',
      'delayed',
      'upcoming',
    ]);

    const landed = buildFlightChronology({ ...base, status: 'LANDED' });
    expect(landed.map((e) => e.status)).toEqual([
      'completed',
      'completed',
      'completed',
      'completed',
      'completed',
    ]);

    const cancelled = buildFlightChronology({ ...base, status: 'CANCELLED' });
    expect(cancelled.map((e) => e.status)).toEqual([
      'cancelled',
      'cancelled',
      'cancelled',
      'cancelled',
      'cancelled',
    ]);
  });
});
