import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tripService } from './tripService';
import { paymentService } from './paymentService';
import { alertService, PaymentRequiredError } from './alertService';
import { userService } from './userService';

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>();
  get length(): number {
    return this.values.size;
  }
  clear(): void {
    this.values.clear();
  }
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.values.delete(key);
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe('Servicios de Seguimiento Personalizado, Pagos Stripe, Alertas y Perfil', () => {
  let localStorageMock: MemoryStorage;
  let sessionStorageMock: MemoryStorage;
  let dispatchedEvents: string[];

  beforeEach(() => {
    localStorageMock = new MemoryStorage();
    sessionStorageMock = new MemoryStorage();
    dispatchedEvents = [];

    localStorageMock.setItem('auth_token', 'jwt-test-token');
    localStorageMock.setItem(
      'auth_user',
      JSON.stringify({ id: 'u1', email: 'usuario@correo.com', firstName: 'Ana', lastName: 'Pérez', role: 'ROLE_USER' })
    );

    vi.stubGlobal('localStorage', localStorageMock);
    vi.stubGlobal('sessionStorage', sessionStorageMock);
    vi.stubGlobal('CustomEvent', class MockCustomEvent {
      type: string;
      constructor(type: string) {
        this.type = type;
      }
    });
    vi.stubGlobal('Event', class MockEvent {
      type: string;
      constructor(type: string) {
        this.type = type;
      }
    });
    vi.stubGlobal('window', {
      dispatchEvent: vi.fn((evt: { type: string }) => {
        dispatchedEvents.push(evt.type);
        return true;
      }),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('tripService.getUserTrips retorna los nuevos campos de seguimiento personalizado', async () => {
    vi.spyOn(axios, 'get').mockResolvedValueOnce({
      data: [
        {
          tripId: 'trip-1',
          flight: {
            flightId: 'fl-1',
            flightNumber: 'LA2045',
            airline: { id: 1, iataCode: 'LA', name: 'LATAM' },
            origin: { id: 1, iataCode: 'LIM', city: 'Lima', name: 'Jorge Chávez' },
            destination: { id: 2, iataCode: 'CUZ', city: 'Cusco', name: 'Velasco Astete' },
            departureTime: '2026-12-10T10:00:00Z',
            arrivalTime: '2026-12-10T11:20:00Z',
            basePrice: 89,
            durationMinutes: 80,
            status: 'SCHEDULED',
          },
          personalizedTracking: true,
          trackingStatus: 'ACTIVE',
          trackingActivatedAt: '2026-12-04T12:00:00Z',
          notifyEmail: 'usuario@correo.com',
          notifyPhone: '+51987654321',
          trackingInfoMessage: 'Recibirás alertas en usuario@correo.com y +51987654321',
        },
      ],
    });

    const trips = await tripService.getUserTrips();
    expect(trips).toHaveLength(1);
    expect(trips[0].personalizedTracking).toBe(true);
    expect(trips[0].trackingStatus).toBe('ACTIVE');
    expect(trips[0].notifyPhone).toBe('+51987654321');
  });

  it('paymentService.initiateCheckout envía tripId y phone opcional y desenrolla response.data.data', async () => {
    const postSpy = vi.spyOn(axios, 'post').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          paymentId: 'pay-123',
          tripId: 'trip-1',
          mode: 'SIMULATED',
          stripeSessionId: 'cs_sim_abc',
          checkoutUrl: 'http://localhost:5173/mis-vuelos?payment=success&session_id=cs_sim_abc',
          amount: 5.0,
          currency: 'USD',
          registeredEmail: 'usuario@correo.com',
          registeredPhone: '+51987654321',
          benefitSummary: 'Activaremos el seguimiento personalizado...',
        },
      },
    });

    const checkout = await paymentService.initiateCheckout({
      tripId: 'trip-1',
      phone: '+51987654321',
    });

    expect(postSpy).toHaveBeenCalledWith(
      expect.stringContaining('/payments/personalized-tracking/checkout'),
      { tripId: 'trip-1', phone: '+51987654321' },
      expect.any(Object)
    );
    expect(checkout.mode).toBe('SIMULATED');
    expect(checkout.paymentId).toBe('pay-123');
    expect(checkout.amount).toBe(5);
  });

  it('paymentService.confirmPayment dispara eventos al activar seguimiento', async () => {
    vi.spyOn(axios, 'post').mockResolvedValueOnce({
      data: {
        personalizedTrackingActive: true,
        notificationMessage: 'Seguimiento activado para correo y celular.',
        initialAlerts: [
          { alertId: 'a1', channel: 'EMAIL', messagePayload: 'Tracking activo', isRead: false, sentAt: '2026-12-04T10:00:00Z' },
          { alertId: 'a2', channel: 'SMS', messagePayload: 'Tracking activo SMS', isRead: false, sentAt: '2026-12-04T10:00:00Z' },
        ],
      },
    });

    const result = await paymentService.confirmPayment({
      paymentId: 'pay-123',
      stripeSessionId: 'cs_sim_abc',
      simulateSuccess: true,
    });

    expect(result.personalizedTrackingActive).toBe(true);
    expect(result.initialAlerts).toHaveLength(2);
    expect(dispatchedEvents).toContain('chasquifly:trips-change');
    expect(dispatchedEvents).toContain('chasquifly:alerts-change');
  });

  it('alertService maneja unreadCount, filtros de alertas, read-all y error HTTP 402 en simulateEvent', async () => {
    vi.spyOn(axios, 'get').mockResolvedValueOnce({ data: { unreadCount: 3 } });
    expect(await alertService.getUnreadCount()).toBe(3);

    const getSpy = vi.spyOn(axios, 'get').mockResolvedValueOnce({
      data: [
        {
          alertId: 'al-1',
          channel: 'SMS',
          recipientPhone: '+51987654321',
          messagePayload: 'Cambio de puerta a B14',
          isRead: false,
          sentAt: '2026-12-04T10:15:00Z',
        },
      ],
    });
    const alerts = await alertService.getAlerts({ tripId: 'trip-1', unreadOnly: true });
    expect(getSpy).toHaveBeenCalledWith(
      expect.stringContaining('/alerts'),
      expect.objectContaining({ params: { tripId: 'trip-1', unreadOnly: true } })
    );
    expect(alerts).toHaveLength(1);

    const patchSpy = vi.spyOn(axios, 'patch').mockResolvedValueOnce({ data: {} });
    await alertService.markAsRead('al-1');
    expect(patchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/alerts/al-1/read'),
      {},
      expect.any(Object)
    );

    const err402 = Object.assign(new Error('Payment Required'), {
      isAxiosError: true,
      response: { status: 402, data: { message: 'Pago requerido' } },
    });
    vi.spyOn(axios, 'post').mockRejectedValueOnce(err402);
    vi.spyOn(axios, 'isAxiosError').mockReturnValueOnce(true);

    await expect(
      alertService.simulateEvent('trip-1', { eventType: 'GATE_CHANGE', newGate: 'B14', newTerminal: 'T2' })
    ).rejects.toThrow(PaymentRequiredError);
  });

  it('userService.getMe y updatePhone consultan y sincronizan el celular en auth_user', async () => {
    vi.spyOn(axios, 'get').mockResolvedValueOnce({
      data: {
        email: 'usuario@correo.com',
        phone: '+51911222333',
        savedTripsCount: 2,
        activeTrackedTripsCount: 1,
        unreadAlertsCount: 4,
      },
    });

    const me = await userService.getMe();
    expect(me.savedTripsCount).toBe(2);
    expect(JSON.parse(localStorageMock.getItem('auth_user') || '{}').phone).toBe('+51911222333');

    vi.spyOn(axios, 'patch').mockResolvedValueOnce({
      data: {
        email: 'usuario@correo.com',
        phone: '+51987654321',
        savedTripsCount: 2,
        activeTrackedTripsCount: 1,
        unreadAlertsCount: 4,
      },
    });

    const updated = await userService.updatePhone('+51987654321');
    expect(updated.phone).toBe('+51987654321');
    expect(JSON.parse(localStorageMock.getItem('auth_user') || '{}').phone).toBe('+51987654321');
    expect(dispatchedEvents).toContain('chasquifly:auth-change');
  });
});
