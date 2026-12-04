import { describe, expect, it } from 'vitest';
import { exterior, farewell, initialJourney, journeyReducer, stops } from './journey';

describe('recorrido de compra', () => {
  it('espera a llegar antes de permitir otro avance o retroceso', () => {
    const boarding = journeyReducer(initialJourney,{ type: 'next' });
    expect(boarding).toEqual({ position: exterior, destination: 0 });
    expect(journeyReducer(boarding,{ type: 'next' })).toBe(boarding);
    expect(journeyReducer(boarding,{ type: 'back' })).toBe(boarding);
    expect(journeyReducer(boarding,{ type: 'arrive', at: 1 })).toBe(boarding);
    expect(journeyReducer(boarding,{ type: 'arrive', at: 0 })).toEqual({ position: 0, destination: 0 });
  });
  it('recorre las diez pautas en orden y permite volver a embarcar', () => {
    let state = initialJourney;
    expect(stops).toHaveLength(10);
    expect(journeyReducer(state,{ type: 'back' })).toBe(state);
    for (let i = 0; i <= farewell; i++) {
      state = journeyReducer(state,{ type: 'next' });
      state = journeyReducer(state,{ type: 'arrive', at: i });
      expect(state.position).toBe(i);
    }
    expect(journeyReducer(state,{ type: 'next' })).toBe(state);
    expect(journeyReducer(state,{ type: 'replay' })).toEqual(initialJourney);
    expect(journeyReducer(state,{ type: 'back' }).destination).toBe(farewell - 1);
  });
});
