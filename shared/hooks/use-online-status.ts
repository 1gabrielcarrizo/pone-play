"use client";

import { useSyncExternalStore } from "react";

const subscribeOnlineStatus = (callback: () => void): (() => void) => {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
};

const getClientSnapshot = (): boolean => navigator.onLine;
const getServerSnapshot = (): boolean => true;

export const useOnlineStatus = (): boolean =>
  useSyncExternalStore(
    subscribeOnlineStatus,
    getClientSnapshot,
    getServerSnapshot
  );
