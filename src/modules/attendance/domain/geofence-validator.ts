import { getDistance } from "geolib";

export type GeofencePolicy = "SOFT_FLAG" | "STRICT_BLOCK";
export type LocationStatus = "VALID" | "OUT_OF_RANGE_FLAGGED" | "NO_GPS";

export interface GeofenceConfig {
  schoolLat: number;
  schoolLng: number;
  radiusMeters: number;
  policy: GeofencePolicy;
}

export interface GpsReading {
  lat: number;
  lng: number;
  accuracyMeters?: number;
}

export interface GeofenceEvaluation {
  distanceMeters: number | null;
  locationStatus: LocationStatus;
  allowed: boolean;
}

const MAX_ACCURACY_BUFFER_METERS = 50;

export const validateGeofence = (
  config: GeofenceConfig,
  reading: GpsReading | null,
): GeofenceEvaluation => {
  if (!reading) {
    return {
      distanceMeters: null,
      locationStatus: "NO_GPS",
      allowed: config.policy === "SOFT_FLAG",
    };
  }

  const distanceMeters = getDistance(
    { latitude: config.schoolLat, longitude: config.schoolLng },
    { latitude: reading.lat, longitude: reading.lng },
  );

  // Indoor GPS accuracy tolerance capped at 50m to prevent abuse
  const accuracyBuffer = Math.min(
    Math.max(reading.accuracyMeters ?? 0, 0),
    MAX_ACCURACY_BUFFER_METERS,
  );
  const withinRadius = distanceMeters <= config.radiusMeters + accuracyBuffer;

  if (withinRadius) {
    return { distanceMeters, locationStatus: "VALID", allowed: true };
  }

  return {
    distanceMeters,
    locationStatus: "OUT_OF_RANGE_FLAGGED",
    allowed: config.policy === "SOFT_FLAG",
  };
};
