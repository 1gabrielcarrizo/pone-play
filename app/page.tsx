import { Suspense } from "react";
import Link from "next/link";
import {
  AudioLines,
  Dumbbell,
  Headphones,
  PartyPopper,
  Sliders,
  Zap,
} from "lucide-react";
import { AuthStatusBanner } from "@/features/auth/components/auth-status-banner";
import { SpotifyLoginButton } from "@/features/auth/components/spotify-login-button";
import { PinJoinForm } from "@/features/rooms/components/pin-join-form";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { SiteFooter } from "@/shared/components/ui/site-footer";

export default function LandingPage() {
  return (
    <div className="min-h-screen w-full max-w-[1200px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col justify-between gap-section">
      {/* 1. Barra de Navegación minimalista */}
      <header className="w-full flex items-center justify-between gap-gutter-md py-gutter-sm border-b border-outline-variant">
        <Link
          href="/"
          className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-room-accent rounded-md"
        >
          <div className="w-10 h-10 rounded-md bg-room-accent-soft border border-outline-variant flex items-center justify-center shrink-0">
            <AudioLines className="w-5 h-5 text-room-accent" aria-hidden="true" />
          </div>
          <span className="font-headline text-xl font-semibold text-on-surface tracking-tight">
            PonePlay
          </span>
        </Link>

        <Badge variant="accent" withDot>
          En vivo con Spotify
        </Badge>
      </header>

      {/* 2. Hero + Dos tarjetas de acceso directo (Invitados vs Anfitriones) */}
      <main className="flex flex-col items-center gap-section py-gutter-md">
        <section className="w-full max-w-3xl mx-auto text-center flex flex-col items-center gap-gutter-md">
          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-surface border border-outline-variant text-solar-yellow text-xs font-semibold">
            <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Música colaborativa en tiempo real para fiestas y gimnasios</span>
          </span>

          <h1 className="font-headline text-3xl sm:text-4xl lg:text-[42px] font-bold leading-tight tracking-tight text-on-surface text-balance">
            Controla la música de tu lugar en vivo
          </h1>

          <p className="text-base text-on-surface-variant max-w-prose text-pretty">
            Vota en directo por las próximas canciones sin registrarte o crea una
            sala personalizada conectada a tu cuenta de Spotify.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-1">
            <Badge variant="neutral">
              <PartyPopper className="w-3.5 h-3.5 text-cyber-pink" aria-hidden="true" />
              Modo Fiesta y Eventos
            </Badge>
            <Badge variant="neutral">
              <Dumbbell className="w-3.5 h-3.5 text-verde-electrico" aria-hidden="true" />
              Modo Gym y Entrenamiento
            </Badge>
          </div>
        </section>

        {/* Dos tarjetas destacadas con acción directa (sin scroll redundante) */}
        <section
          aria-label="Opciones de acceso"
          className="w-full max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch"
        >
          {/* Tarjeta 1: Invitados sin login */}
          <Card className="h-full p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-lg">
            <header className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="text-xs font-semibold text-room-accent">
                  Para Invitados • Sin registro
                </span>
                <Headphones className="w-5 h-5 text-room-accent" aria-hidden="true" />
              </div>
              <h2 className="font-headline text-xl font-semibold text-on-surface">
                Entra a una sala en vivo
              </h2>
              <p className="text-sm text-on-surface-variant">
                Introduce el código PIN que aparece en pantalla o escanea el QR
                para buscar temas y votar la cola en tiempo real.
              </p>
            </header>

            <PinJoinForm />
          </Card>

          {/* Tarjeta 2: Anfitriones con login directo a Spotify */}
          <Card className="h-full p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-lg">
            <header className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="text-xs font-semibold text-solar-yellow">
                  Para Anfitriones / Dueños / DJs
                </span>
                <Sliders className="w-5 h-5 text-solar-yellow" aria-hidden="true" />
              </div>
              <h2 className="font-headline text-xl font-semibold text-on-surface">
                Activa PonePlay en tu fiesta o gym
              </h2>
              <p className="text-sm text-on-surface-variant">
                Personaliza logo y colores, proyecta el código QR en TV, importa
                tus playlists y controla la reproducción en vivo con tu Spotify
                Premium.
              </p>
            </header>

            <div className="flex flex-col gap-gutter-sm">
              <Suspense fallback={null}>
                <AuthStatusBanner />
              </Suspense>

              <SpotifyLoginButton label="Crear sala con Spotify" />

              <p className="text-xs text-on-surface-variant text-center">
                Requiere <strong className="text-on-surface">Spotify Premium</strong>{" "}
                para reproducir sin anuncios. Tus invitados nunca necesitan cuenta.
              </p>
            </div>
          </Card>
        </section>
      </main>

      {/* 3. Footer con derechos reservados y año dinámico */}
      <SiteFooter />
    </div>
  );
}
