import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentHostProfile } from "@/features/auth/services/auth-server";
import { HostLiveConsole } from "@/features/player/components/host-live-console";
import { getHostRoomByIdServer } from "@/features/rooms/services/rooms-server";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";

interface HostRoomConsolePageProps {
  params: Promise<{ id: string }>;
}

const HostConsoleSkeleton = () => (
  <div className="w-full max-w-[1440px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
    <Skeleton className="h-20 w-full rounded-lg" />
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
      <Skeleton className="h-96 lg:col-span-5 rounded-lg" />
      <Skeleton className="h-96 lg:col-span-7 rounded-lg" />
    </div>
  </div>
);

const HostConsoleContent = async ({ params }: HostRoomConsolePageProps) => {
  await connection();
  const host = await getCurrentHostProfile();

  if (!host) {
    redirect("/?auth=required#acceso-duenos");
  }

  const { id } = await params;
  const room = await getHostRoomByIdServer(host.id, id);

  if (!room) {
    return (
      <div className="min-h-screen flex items-center justify-center p-gutter-md">
        <Card className="max-w-md w-full text-center flex flex-col items-center gap-gutter-md">
          <h1 className="font-headline text-xl font-semibold text-on-surface">
            Sala no encontrada
          </h1>
          <p className="text-sm text-on-surface-variant">
            No encontramos esta sala en tu cuenta de anfitrión.
          </p>
          <Link
            href="/host"
            className="min-h-11 px-4 py-2 rounded-md bg-room-accent text-room-on-accent text-sm font-semibold inline-flex items-center justify-center"
          >
            Volver a Mis Salas
          </Link>
        </Card>
      </div>
    );
  }

  return <HostLiveConsole host={host} initialRoom={room} />;
};

export default function HostRoomConsolePage({
  params,
}: HostRoomConsolePageProps) {
  return (
    <main className="min-h-screen bg-canvas-bg">
      <Suspense fallback={<HostConsoleSkeleton />}>
        <HostConsoleContent params={params} />
      </Suspense>
    </main>
  );
}
