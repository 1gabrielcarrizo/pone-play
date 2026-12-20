"use client";

import { useCallback, useSyncExternalStore } from "react";

const PREFERENCE_CHANGE_EVENT = "poneplay:preference-change";

const subscribe = (onStoreChange: () => void) => {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(PREFERENCE_CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(PREFERENCE_CHANGE_EVENT, handler);
  };
};

export const readStoredNumber = (
  key: string,
  fallback: number,
  min: number,
  max: number
): number => {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  } catch {
    return fallback;
  }
};

export const writeStoredPreference = (key: string, value: string): void => {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(key, value);
    window.dispatchEvent(new Event(PREFERENCE_CHANGE_EVENT));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
};

export const useLocalPreference = <T extends string>(
  key: string,
  fallback: T,
  allowedValues?: readonly T[]
): [T, (nextValue: T) => void] => {
  const getSnapshot = useCallback((): T => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      if (allowedValues && !allowedValues.includes(raw as T)) {
        return fallback;
      }
      return raw as T;
    } catch {
      return fallback;
    }
  }, [key, fallback, allowedValues]);

  const getServerSnapshot = useCallback((): T => fallback, [fallback]);

  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (nextValue: T) => {
      writeStoredPreference(key, nextValue);
    },
    [key]
  );

  return [value, setValue];
};
