import type { HostProfile } from "@/features/auth/types";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";

export const getCurrentHostProfile = async (): Promise<HostProfile | null> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const { data: credential } = await supabase
    .from("host_music_credentials")
    .select("user_id, refresh_token")
    .eq("user_id", user.id)
    .maybeSingle();

  const metadata = user.user_metadata as Record<string, unknown> | undefined;
  const rawName =
    (typeof metadata?.full_name === "string" && metadata.full_name) ||
    (typeof metadata?.name === "string" && metadata.name) ||
    user.email?.split("@")[0] ||
    "Anfitrión";
  const avatarUrl =
    typeof metadata?.avatar_url === "string" ? metadata.avatar_url : null;

  return {
    id: user.id,
    email: user.email ?? null,
    displayName: rawName,
    avatarUrl,
    spotifyConnected: Boolean(credential?.user_id),
  };
};
