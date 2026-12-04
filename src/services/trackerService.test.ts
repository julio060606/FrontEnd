/**
 * Suite de pruebas unitarias para trackerService y liveBoardService (AirLabs API / FIDS).
 * Verifica el envío de ?date, manejo de 404 sin mocks, mapeo de todos los estados reales y FIDS.
 */
import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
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
});
