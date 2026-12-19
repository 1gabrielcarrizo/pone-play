"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface GuestState {
  guestId: string | null;
  guestName: string;
  ensureGuestId: () => string;
  setGuestName: (name: string) => void;
}

const generateUuidV4 = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
};

export const useGuestStore = create<GuestState>()(
  persist(
    (set, get) => ({
      guestId: null,
      guestName: "",
      ensureGuestId: () => {
        const existing = get().guestId;
        if (existing) {
          return existing;
        }
        const nextId = generateUuidV4();
        set({ guestId: nextId });
        return nextId;
      },
      setGuestName: (name) => set({ guestName: name.trim().slice(0, 32) }),
    }),
    {
      name: "poneplay-guest-identity",
      partialize: (state) => ({
        guestId: state.guestId,
        guestName: state.guestName,
      }),
    }
  )
);
