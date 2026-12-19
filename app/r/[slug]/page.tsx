import { Suspense } from "react";
import Link from "next/link";
import { Headphones } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface RoomPlaceholderPageProps {
  params: Promise<{ slug: string }>;
}

const RoomPlaceholderContent = async ({ params }: RoomPlaceholderPageProps) => {
  const { slug } = await params;

  return (
    <Card className="w-full flex flex-col items-center text-center gap-gutter-md">
      <div className="w-12 h-12 rounded-md bg-room-accent-soft border border-outline-variant flex items-center justify-center">
        <Headphones className="w-6 h-6 text-room-accent" aria-hidden="true" />
      </div>
      <Badge variant="mono">Sala: {slug}</Badge>
      <h1 className="font-headline text-xl font-semibold text-on-surface">
        Vista de Invitado (Fase 3)
      </h1>
      <p className="text-sm text-on-surface-variant">
        El ingreso por PIN ya redirige correctamente a esta sala. En la Fase 3
        conectaremos aquí la búsqueda en vivo y la fila de votación en tiempo
        real.
      </p>
      <Link
        href="/"
        className="inline-flex items-center justify-center min-h-11 px-4 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container transition-colors"
      >
        Volver al inicio
      </Link>
    </Card>
  );
};

export default function RoomPlaceholderPage({
  params,
}: RoomPlaceholderPageProps) {
  return (
    <main className="min-h-screen w-full max-w-md mx-auto px-gutter-md py-gutter-xl flex items-center justify-center">
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-lg" />}>
        <RoomPlaceholderContent params={params} />
      </Suspense>
    </main>
  );
}
