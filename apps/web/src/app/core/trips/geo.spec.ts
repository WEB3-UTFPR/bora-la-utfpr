import { distanceToRouteMeters, NEARBY_LIMIT_METERS } from './geo';

/** Um grau de latitude mede cerca de 111,2 km; 0,0009° fica perto de 100 m. */
const ABOUT_100_M_IN_DEGREES = 0.0009;

const ROUTE: [number, number][] = [
  [-25.39, -51.48],
  [-25.39, -51.46],
  [-25.38, -51.45],
];

describe('distanceToRouteMeters', () => {
  it('should be close to 0 m when the point is a vertex of the route', () => {
    expect(distanceToRouteMeters({ lat: -25.39, lng: -51.46 }, ROUTE)).toBeLessThan(0.01);
  });

  it('should be close to 0 m when the point lies between two vertices of the route', () => {
    expect(distanceToRouteMeters({ lat: -25.39, lng: -51.47 }, ROUTE)).toBeLessThan(0.5);
  });

  it('should measure about 100 m to the closest point of the route', () => {
    const distance = distanceToRouteMeters(
      { lat: -25.39 + ABOUT_100_M_IN_DEGREES, lng: -51.47 },
      ROUTE,
    );

    expect(Math.abs(distance - 100)).toBeLessThan(1);
  });

  it('should measure a few kilometers when the point is far from the route', () => {
    const distance = distanceToRouteMeters({ lat: -25.37, lng: -51.464 }, ROUTE);

    expect(distance).toBeGreaterThan(1000);
    expect(distance).toBeLessThan(3000);
  });

  it('should work with a route of a single point', () => {
    const distance = distanceToRouteMeters({ lat: -25.39 + ABOUT_100_M_IN_DEGREES, lng: -51.48 }, [
      [-25.39, -51.48],
    ]);

    expect(Math.abs(distance - 100)).toBeLessThan(1);
  });

  it('should treat a route without points as infinitely far', () => {
    expect(distanceToRouteMeters({ lat: -25.39, lng: -51.47 }, [])).toBe(Infinity);
  });

  it('should set the nearby limit at 100 m (RN26)', () => {
    expect(NEARBY_LIMIT_METERS).toBe(100);
  });
});
