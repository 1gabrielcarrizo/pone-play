import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AudioLines, CheckCircle2, Plus, Radio, ShieldAlert } from "lucide-react";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { SpotifyLoginButton } from "@/features/auth/components/spotify-login-button";
import { getCurrentHostProfile } from "@/features/auth/services/auth-server";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";

const HostDashboardSkeleton = () => (
  <div className="w-full max-w-[1440px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
    <Skeleton className="h-20 w-full rounded-lg" />
    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
      <Skeleton className="h-48 w-full rounded-lg" />
      <Skeleton className="h-48 w-full rounded-lg" />
    </div>
  </div>
);

const HostDashboardContent = async () => {
  await connection();
  const host = await getCurrentHostProfile();

  if (!host) {
    redirect("/?auth=required#acceso-duenos");
  }

  return (
    <div className="w-full max-w-[1440px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
      <header className="bg-surface border border-outline-variant rounded-lg px-gutter-lg py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md min-w-0">
          <div className="w-11 h-11 rounded-md bg-room-accent-soft border border-outline-variant flex items-center justify-center shrink-0">
            <AudioLines className="w-6 h-6 text-room-accent" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-gutter-sm flex-wrap">
              <h1 className="font-headline text-xl font-semibold text-on-surface truncate">
                Panel de Anfitrión — PonePlay
              </h1>
              <Badge variant={host.spotifyConnected ? "accent" : "error"} withDot>
                {host.spotifyConnected
                  ? "Spotify Conectado"
                  : "Falta vincular token Spotify"}
              </Badge>
            </div>
            <p className="text-sm text-on-surface-variant truncate">
              {host.displayName} {host.email ? `• ${host.email}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <Link
            href="/"
            className="inline-flex items-center justify-center min-h-9 px-3 py-1.5 text-xs font-semibold rounded-sm bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors"
          >
            Inicio
          </Link>
          <SignOutButton />
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
        <Card className="flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-room-accent">
                Estado de cuenta musical
              </span>
              {host.spotifyConnected ? (
                <CheckCircle2 className="w-5 h-5 text-room-accent" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-error" aria-hidden="true" />
              )}
            </div>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              {host.spotifyConnected
                ? "Tu cuenta de Spotify está lista"
                : "Reconecta tu cuenta de Spotify"}
            </h2>
            <p className="text-sm text-on-surface-variant">
              {host.spotifyConnected
                ? "Guardamos tus credenciales de reproducción solo en el servidor (RLS estricto). En la Fase 2 podrás crear salas personalizadas y en la Fase 4 controlar Spotify Connect con transición de 5 segundos."
                : "Iniciaste sesión pero aún no recibimos el token de Spotify. Si acabas de ejecutar la migración SQL, vuelve a conectar Spotify."}
            </p>
          </div>

          {!host.spotifyConnected ? (
            <SpotifyLoginButton label="Reconectar Spotify" nextPath="/host" />
          ) : null}
        </Card>

        <Card tone="low" className="flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-solar-yellow">
                Siguiente paso — Fase 2
              </span>
              <Radio className="w-5 h-5 text-solar-yellow" aria-hidden="true" />
            </div>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Mis Salas (Fiesta / Gym)
            </h2>
            <p className="text-sm text-on-surface-variant">
              Aquí crearás tus salas con nombre, logo, color de acento, modo
              Fiesta o Gym, reglas anti-spam y código QR + PIN para proyectar.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 text-xs text-on-surface-variant font-mono">
            <Plus className="w-4 h-4 text-room-accent" aria-hidden="true" />
            <span>Disponible en Fase 2</span>
          </div>
        </Card>
      </section>
    </div>
  );
};

export default function HostPage() {
  return (
    <main className="min-h-screen bg-canvas-bg">
      <Suspense fallback={<HostDashboardSkeleton />}>
        <HostDashboardContent />
      </Suspense>
    </main>
  );
}
