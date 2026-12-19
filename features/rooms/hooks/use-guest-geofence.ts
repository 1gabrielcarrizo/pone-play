"use client";

import { useCallback, useEffect, useState } from "react";
import type { Room } from "@/features/rooms/types";
import { calculateDistanceMeters } from "@/shared/lib/geo";

export type GeofenceStatus =
  | "disabled"
  | "checking"
  | "allowed"
  | "out_of_range"
  | "denied";

export const useGuestGeofence = (room: Room) => {
  const isRequired =
    room.geofenceEnabled &&
    room.geofenceLat !== null &&
    room.geofenceLng !== null;

  const [status, setStatus] = useState<GeofenceStatus>(
    isRequired ? "checking" : "disabled"
  );
  const [distanceMeters, setDistanceMeters] = useState<number | null>(null);

  const checkLocation = useCallback(() => {
    if (
      !room.geofenceEnabled ||
      room.geofenceLat === null ||
      room.geofenceLng === null
    ) {
      setStatus("disabled");
      setDistanceMeters(null);
      return;
    }

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("denied");
      return;
    }

    setStatus("checking");
    const targetLat = room.geofenceLat;
    const targetLng = room.geofenceLng;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const dist = calculateDistanceMeters(
          position.coords.latitude,
          position.coords.longitude,
          targetLat,
          targetLng
        );
        setDistanceMeters(dist);
        setStatus(dist <= room.geofenceRadiusMeters ? "allowed" : "out_of_range");
      },
      () => {
        setDistanceMeters(null);
        setStatus("denied");
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  }, [
    room.geofenceEnabled,
    room.geofenceLat,
    room.geofenceLng,
    room.geofenceRadiusMeters,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      checkLocation();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [checkLocation]);

  return {
    status,
    distanceMeters,
    isBlockedByDistance:
      isRequired && status !== "allowed" && status !== "disabled",
    recheckLocation: checkLocation,
  };
};
