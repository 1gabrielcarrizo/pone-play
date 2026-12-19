"use client";

import { useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";

const AUTH_MESSAGES: Record<string, string> = {
  required: "Inicia sesión con tu cuenta de Spotify para acceder al panel de anfitrión.",
  missing_code: "No recibimos la autorización de Spotify. Inténtalo de nuevo.",
  callback_error:
    "Ocurrió un problema al completar el inicio de sesión con Spotify. Revisa la Redirect URI y vuelve a intentar.",
};

export const AuthStatusBanner = () => {
  const searchParams = useSearchParams();
  const authStatus = searchParams.get("auth");

  if (!authStatus) {
    return null;
  }

  const message = AUTH_MESSAGES[authStatus];
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className="flex items-start gap-gutter-sm rounded-md bg-error-container px-gutter-md py-gutter-sm text-xs text-on-error-container"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
};
