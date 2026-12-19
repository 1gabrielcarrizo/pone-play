import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";
import {
  DEFAULT_HOST_REDIRECT,
  SPOTIFY_OAUTH_SCOPES,
  sanitizeNextPath,
} from "@/features/auth/constants";

export const signInWithSpotify = async (
  nextPath = DEFAULT_HOST_REDIRECT
): Promise<{ error: string | null }> => {
  const supabase = createSupabaseBrowserClient();
  const safeNext = sanitizeNextPath(nextPath);
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "spotify",
    options: {
      scopes: SPOTIFY_OAUTH_SCOPES,
      redirectTo,
      queryParams: {
        show_dialog: "false",
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  return { error: null };
};

export const signOutHost = async (): Promise<{ error: string | null }> => {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    return { error: error.message };
  }

  return { error: null };
};
