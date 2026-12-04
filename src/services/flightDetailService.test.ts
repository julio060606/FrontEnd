/**
 * Suite de pruebas unitarias para resolveAirlineBookingUrl en flightDetailService.
 * Verifica la redirección a aerolíneas locales, Duffel API (AA, BA, IB) y fallback a Google Flights.
 */
import { describe, expect, it } from 'vitest';
import { resolveAirlineBookingUrl } from './flightDetailService';

describe('resolveAirlineBookingUrl', () => {
  it('mapea aerolíneas internacionales de Duffel API (AA, BA, IB) por código IATA y nombre', () => {
    expect(resolveAirlineBookingUrl({ airlineCode: 'AA', airlineName: 'American Airlines' })).toBe(
      'https://www.aa.com/booking/find-flights',
    );
    expect(resolveAirlineBookingUrl({ airlineName: 'American Airlines' })).toBe(
      'https://www.aa.com/booking/find-flights',
    );

    expect(resolveAirlineBookingUrl({ airlineCode: 'BA', airlineName: 'British Airways' })).toBe(
      'https://www.britishairways.com/travel/home/public/es_pe/',
    );
    expect(resolveAirlineBookingUrl({ airlineName: 'British Airways' })).toBe(
      'https://www.britishairways.com/travel/home/public/es_pe/',
    );

    expect(resolveAirlineBookingUrl({ airlineCode: 'IB', airlineName: 'Iberia' })).toBe(
      'https://www.iberia.com/pe/',
    );
    expect(resolveAirlineBookingUrl({ airlineName: 'Iberia' })).toBe(
      'https://www.iberia.com/pe/',
    );
  });

  it('mapea aerolíneas locales (LA, H2/H8, JA) y prellena ruta y fecha en LATAM', () => {
    expect(
      resolveAirlineBookingUrl({
        airlineCode: 'LA',
        airlineName: 'LATAM Airlines',
        originIata: 'LIM',
        destinationIata: 'CUZ',
        departureDate: '2026-12-20',
      }),
    ).toBe(
      'https://www.latamairlines.com/pe/es/ofertas-vuelos?origin=LIM&destination=CUZ&outbound=2026-12-20&adt=1&trip=OW',
    );

    expect(resolveAirlineBookingUrl({ airlineCode: 'H2', airlineName: 'SKY Airline' })).toBe(
      'https://www.skyairline.com/peru',
    );
    expect(resolveAirlineBookingUrl({ airlineCode: 'H8' })).toBe(
      'https://www.skyairline.com/peru',
    );

    expect(resolveAirlineBookingUrl({ airlineCode: 'JA', airlineName: 'JetSMART' })).toBe(
      'https://jetsmart.com/pe/es/',
    );
  });

  it('redirige a Google Flights con ruta y fecha prellenadas para Duffel Airways (ZZ) o aerolíneas desconocidas', () => {
    expect(
      resolveAirlineBookingUrl({
        airlineCode: 'ZZ',
        airlineName: 'Duffel Airways',
        originIata: 'LIM',
        destinationIata: 'MAD',
        departureDate: '2026-12-25',
      }),
    ).toBe('https://www.google.com/travel/flights?q=Flights+from+LIM+to+MAD+on+2026-12-25');

    expect(
      resolveAirlineBookingUrl({
        airlineCode: 'XX',
        airlineName: 'Aerolínea Desconocida',
        originIata: 'CUZ',
        destinationIata: 'BOG',
        departureDate: '2026-12-30',
      }),
    ).toBe('https://www.google.com/travel/flights?q=Flights+from+CUZ+to+BOG+on+2026-12-30');
  });
});
