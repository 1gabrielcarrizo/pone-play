import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentHostProfile } from "@/features/auth/services/auth-server";
import { HostRoomsWorkspace } from "@/features/rooms/components/host-rooms-workspace";
import { listHostRoomsServer } from "@/features/rooms/services/rooms-server";
import { Skeleton } from "@/shared/components/ui/skeleton";

const HostDashboardSkeleton = () => (
  <div className="w-full max-w-[1440px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
    <Skeleton className="h-20 w-full rounded-lg" />
    <Skeleton className="h-44 w-full rounded-lg" />
    <Skeleton className="h-64 w-full rounded-lg" />
  </div>
);

const HostDashboardContent = async () => {
  await connection();
  const host = await getCurrentHostProfile();

  if (!host) {
    redirect("/?auth=required#acceso-duenos");
  }

  const rooms = await listHostRoomsServer(host.id);

  return <HostRoomsWorkspace host={host} initialRooms={rooms} />;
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
