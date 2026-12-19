import { Headphones, Music2, Sparkles } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { ROOM_THEME_PRESETS } from "@/shared/lib/room-theme";

export default function HomePage() {
  return (
    <main className="min-h-screen w-full max-w-[1200px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl flex flex-col justify-center gap-section">
      <section className="max-w-2xl mx-auto text-center flex flex-col items-center gap-gutter-md">
        <Badge variant="accent" withDot>
          Fase 0 lista — Sistema visual PonePlay
        </Badge>
        <h1 className="font-headline text-3xl sm:text-4xl font-bold tracking-tight text-on-surface text-balance">
          Música colaborativa en tiempo real para fiestas y gimnasios
        </h1>
        <p className="text-on-surface-variant text-base text-pretty">
          Base visual dark-first, tipografías oficiales, variables dinámicas por
          sala y arquitectura feature-based inicializadas.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg max-w-4xl w-full mx-auto">
        <Card className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-room-accent">
              Para Invitados (sin login)
            </span>
            <Headphones className="w-5 h-5 text-room-accent" aria-hidden="true" />
          </div>
          <h2 className="font-headline text-xl font-semibold text-on-surface">
            Entra por QR o código PIN
          </h2>
          <p className="text-sm text-on-surface-variant">
            Próximo paso (Fase 1): formulario PIN y conexión con salas activas en
            Supabase.
          </p>
        </Card>

        <Card className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-solar-yellow">
              Para Anfitriones (Spotify)
            </span>
            <Music2 className="w-5 h-5 text-solar-yellow" aria-hidden="true" />
          </div>
          <h2 className="font-headline text-xl font-semibold text-on-surface">
            Crea y personaliza tu sala
          </h2>
          <p className="text-sm text-on-surface-variant">
            Próximo paso (Fase 1): login único con Spotify OAuth y esquema SQL
            con RLS estricto.
          </p>
        </Card>
      </section>

      <section className="max-w-4xl w-full mx-auto">
        <Card tone="low" className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <Sparkles className="w-4 h-4 text-room-accent" aria-hidden="true" />
            <span className="text-sm font-semibold text-on-surface">
              Presets de sala configurados
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {ROOM_THEME_PRESETS.map((preset) => (
              <Badge key={preset.id} variant="mono">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: preset.accent }}
                />
                {preset.name}
              </Badge>
            ))}
          </div>
        </Card>
      </section>
    </main>
  );
}
