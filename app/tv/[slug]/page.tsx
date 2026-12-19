import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { TvDisplayView } from "@/features/player/components/tv-display-view";
import { getLiveRoomBySlugServer } from "@/features/rooms/services/rooms-server";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface TvRoomPageProps {
  params: Promise<{ slug: string }>;
}

const TvRoomContent = async ({ params }: TvRoomPageProps) => {
  await connection();
  const { slug } = await params;
  const room = await getLiveRoomBySlugServer(slug);

  if (!room) {
    return (
      <div className="min-h-screen flex items-center justify-center p-gutter-lg">
        <Card className="max-w-md w-full text-center flex flex-col items-center gap-gutter-md">
          <h1 className="font-headline text-2xl font-bold text-on-surface">
            Sala no disponible para TV
          </h1>
          <p className="text-sm text-on-surface-variant">
            Verifica que la sala esté activa (*En Vivo*) desde el panel del
            anfitrión.
          </p>
          <Link
            href="/"
            className="min-h-11 px-4 py-2 rounded-md bg-room-accent text-room-on-accent text-sm font-semibold inline-flex items-center justify-center"
          >
            Ir al inicio
          </Link>
        </Card>
      </div>
    );
  }

  return <TvDisplayView initialRoom={room} />;
};

export default function TvRoomPage({ params }: TvRoomPageProps) {
  return (
    <main className="min-h-screen bg-canvas-bg">
      <Suspense
        fallback={
          <div className="min-h-screen p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
            <Skeleton className="lg:col-span-8 h-full min-h-[420px] rounded-xl" />
            <Skeleton className="lg:col-span-4 h-full min-h-[420px] rounded-xl" />
          </div>
        }
      >
        <TvRoomContent params={params} />
      </Suspense>
    </main>
  );
}
