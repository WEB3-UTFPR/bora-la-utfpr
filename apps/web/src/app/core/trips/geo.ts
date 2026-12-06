/** Rotas que passam a até esta distância do local recebem "Passa perto de você" (RN26). */
export const NEARBY_LIMIT_METERS = 100;

/** Raio médio da Terra, em metros. */
const EARTH_RADIUS_METERS = 6_371_000;

export interface GeoPoint {
  lat: number;
  lng: number;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Distância em linha reta (haversine) entre dois pontos, em metros. */
function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Ponto do segmento [start, end] mais próximo de `point`. Em distâncias de cidade,
 * a projeção plana local (longitude encolhida pelo cosseno da latitude) basta.
 */
function closestPointOnSegment(point: GeoPoint, start: GeoPoint, end: GeoPoint): GeoPoint {
  const scale = Math.cos(toRadians(point.lat));
  const dx = (end.lng - start.lng) * scale;
  const dy = end.lat - start.lat;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return start;
  }
  const px = (point.lng - start.lng) * scale;
  const py = point.lat - start.lat;
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared));
  return {
    lat: start.lat + t * (end.lat - start.lat),
    lng: start.lng + t * (end.lng - start.lng),
  };
}

/**
 * Distância em linha reta, em metros, de `point` até o ponto mais próximo da rota.
 * A rota é uma lista de `[lat, lng]`; sem pontos, a rota fica infinitamente longe.
 */
export function distanceToRouteMeters(point: GeoPoint, route: [number, number][]): number {
  const vertices = route.map(([lat, lng]) => ({ lat, lng }));
  if (vertices.length === 1) {
    return haversineMeters(point, vertices[0]);
  }
  let shortest = Infinity;
  for (let i = 1; i < vertices.length; i++) {
    const closest = closestPointOnSegment(point, vertices[i - 1], vertices[i]);
    shortest = Math.min(shortest, haversineMeters(point, closest));
  }
  return shortest;
}
