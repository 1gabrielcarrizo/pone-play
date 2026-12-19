"use client";

import { useState } from "react";
import { AudioLines, Loader2 } from "lucide-react";
import { signInWithSpotify } from "@/features/auth/services/auth-client";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/cn";

interface SpotifyLoginButtonProps {
  label?: string;
  nextPath?: string;
  className?: string;
}

export const SpotifyLoginButton = ({
  label = "Continuar con Spotify",
  nextPath = "/host",
  className,
}: SpotifyLoginButtonProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLogin = async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const { error } = await signInWithSpotify(nextPath);
    if (error) {
      setErrorMessage(
        "No pudimos conectar con Spotify. Verifica que el proveedor esté activo en Supabase."
      );
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xs w-full">
      <Button
        variant="primary"
        size="lg"
        onClick={handleLogin}
        disabled={isLoading}
        className={cn("w-full", className)}
      >
        {isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
        ) : (
          <AudioLines className="w-5 h-5" aria-hidden="true" />
        )}
        <span>{isLoading ? "Redirigiendo a Spotify..." : label}</span>
      </Button>

      {errorMessage ? (
        <p role="alert" className="text-xs text-error text-center">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
};
