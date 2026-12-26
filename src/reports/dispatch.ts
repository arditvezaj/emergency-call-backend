import { CenterType } from '../common/enums/center-type.enum';

/**
 * Center types that can handle each emergency, best first. A later type is only
 * used when no active center of an earlier type exists.
 */
const CENTER_TYPES: Record<string, CenterType[]> = {
  crash: [CenterType.Police],
  'car crash': [CenterType.Police],
  medical: [CenterType.Ambulance, CenterType.Medical],
  fire: [CenterType.Fire],
  violence: [CenterType.Police],
  rescue: [CenterType.Fire, CenterType.Rescue],
  other: [CenterType.Police, CenterType.Other],
  police: [CenterType.Police],
  ambulance: [CenterType.Ambulance, CenterType.Medical],
  firefighters: [CenterType.Fire],
  firefighter: [CenterType.Fire],
  'fire fighters': [CenterType.Fire],
};

export function centerTypesFor(emergencyType: string): CenterType[] {
  return CENTER_TYPES[emergencyType.trim().toLowerCase()] ?? CENTER_TYPES.other;
}

/** The app sends 0,0 when it could not get a GPS fix. */
export function hasLocation(lat: number, lon: number): boolean {
  return !(lat === 0 && lon === 0);
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
