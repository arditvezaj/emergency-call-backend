import { centerTypesFor, hasLocation, haversineKm } from './dispatch';

describe('dispatch', () => {
  it.each([
    ['Medical', ['ambulance', 'medical']],
    [' Car Crash ', ['police']],
    ['rescue', ['fire', 'rescue']],
    ['something new', ['police', 'other']],
  ])('routes %s to %j', (type, expected) => {
    expect(centerTypesFor(type)).toEqual(expected);
  });

  it('treats 0,0 as an unknown location', () => {
    expect(hasLocation(0, 0)).toBe(false);
    expect(hasLocation(0, 21.16)).toBe(true);
  });

  it('measures distance in kilometers (Pristina to Prizren)', () => {
    expect(haversineKm(42.6629, 21.1655, 42.2139, 20.7397)).toBeCloseTo(61, 0);
  });
});
