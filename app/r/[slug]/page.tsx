import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Headphones } from "lucide-react";
import { GuestRoomLiveShell } from "@/features/rooms/components/guest-room-live-shell";
import { getLiveRoomBySlugServer } from "@/features/rooms/services/rooms-server";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface RoomGuestPageProps {
  params: Promise<{ slug: string }>;
}

const GuestRoomContent = async ({ params }: RoomGuestPageProps) => {
  await connection();
  const { slug } = await params;
  const room = await getLiveRoomBySlugServer(slug);

  if (!room) {
    return (
      <div className="min-h-screen w-full max-w-md mx-auto px-gutter-md py-gutter-xl flex items-center justify-center">
        <Card className="w-full flex flex-col items-center text-center gap-gutter-md">
          <div className="w-12 h-12 rounded-md bg-error-container flex items-center justify-center">
            <Headphones className="w-6 h-6 text-on-error-container" aria-hidden="true" />
          </div>
          <h1 className="font-headline text-xl font-semibold text-on-surface">
            Sala no disponible
          </h1>
          <p className="text-sm text-on-surface-variant">
            Esta sala no existe o el anfitrión la pausó temporalmente.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center min-h-11 px-4 py-2 rounded-md bg-surface-container-low border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container transition-colors"
          >
            Ingresar otro PIN
          </Link>
        </Card>
      </div>
    );
  }

  return <GuestRoomLiveShell initialRoom={room} />;
};

export default function RoomGuestPage({ params }: RoomGuestPageProps) {
  return (
    <main className="min-h-screen bg-canvas-bg">
      <Suspense
        fallback={
          <div className="w-full max-w-md mx-auto px-gutter-md py-gutter-lg flex flex-col gap-gutter-md">
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-44 w-full rounded-lg" />
          </div>
        }
      >
        <GuestRoomContent params={params} />
      </Suspense>
    </main>
  );
}
