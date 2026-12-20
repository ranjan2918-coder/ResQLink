import type { Incident } from '../../types/resqnet';

export interface ResponseLocation {
  id: string;
  name: string;
  city: string;
  type: 'Simulated Trauma Center' | 'Simulated Highway Patrol Post';
  coordinates: { lat: number; lng: number };
}

export const SIMULATED_RESPONSE_LOCATIONS: ResponseLocation[] = [
  {
    id: 'RESP-BLR-01',
    name: 'Bengaluru East Command Post (Demo)',
    city: 'Bengaluru',
    type: 'Simulated Highway Patrol Post',
    coordinates: { lat: 12.968, lng: 77.65 },
  },
  {
    id: 'RESP-MUM-01',
    name: 'Western Express Response Hub (Demo)',
    city: 'Mumbai',
    type: 'Simulated Trauma Center',
    coordinates: { lat: 19.095, lng: 72.855 },
  },
  {
    id: 'RESP-DEL-01',
    name: 'DND Corridor Response Unit (Demo)',
    city: 'Delhi NCR',
    type: 'Simulated Highway Patrol Post',
    coordinates: { lat: 28.58, lng: 77.25 },
  },
  {
    id: 'RESP-HYD-01',
    name: 'ORR Gachibowli Response Post (Demo)',
    city: 'Hyderabad',
    type: 'Simulated Trauma Center',
    coordinates: { lat: 17.42, lng: 78.38 },
  },
];

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

export function getIncidentMarkerColor(inc: Incident): string {
  if (inc.status === 'RESOLVED') return '#16A34A'; // Green
  if (inc.severity === 'critical') return '#DC2626'; // Red
  if (
    inc.status === 'AWAITING_VERIFICATION' ||
    inc.status === 'DETECTED' ||
    inc.status === 'UNDER_REVIEW'
  ) {
    return '#CA8A04'; // Yellow
  }
  return '#EA580C'; // Orange (potential / other)
}

export interface IncidentCluster {
  id: string;
  lat: number;
  lng: number;
  incidents: Incident[];
}

export function clusterIncidents(incidents: Incident[], zoom: number): IncidentCluster[] {
  // When zoomed in (>= 10), do not cluster
  if (zoom >= 10) {
    return incidents.map((inc) => ({
      id: inc.id,
      lat: inc.coordinates.lat,
      lng: inc.coordinates.lng,
      incidents: [inc],
    }));
  }

  const thresholdDeg = zoom <= 5 ? 2.5 : zoom <= 7 ? 0.8 : 0.25;
  const clusters: IncidentCluster[] = [];

  incidents.forEach((inc) => {
    const existing = clusters.find(
      (c) =>
        Math.abs(c.lat - inc.coordinates.lat) < thresholdDeg &&
        Math.abs(c.lng - inc.coordinates.lng) < thresholdDeg
    );
    if (existing) {
      existing.incidents.push(inc);
      existing.lat =
        existing.incidents.reduce((s, i) => s + i.coordinates.lat, 0) /
        existing.incidents.length;
      existing.lng =
        existing.incidents.reduce((s, i) => s + i.coordinates.lng, 0) /
        existing.incidents.length;
    } else {
      clusters.push({
        id: `cluster-${inc.id}`,
        lat: inc.coordinates.lat,
        lng: inc.coordinates.lng,
        incidents: [inc],
      });
    }
  });

  return clusters;
}
