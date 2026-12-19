import { NextResponse, type NextRequest } from "next/server";
import { sanitizeNextPath } from "@/features/auth/constants";
import { createSupabaseServerClient } from "@/shared/lib/supabase/server";

const SPOTIFY_ACCESS_TOKEN_TTL_MS = 55 * 60 * 1000;

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const providerError =
    searchParams.get("error_description") ?? searchParams.get("error");
  const nextPath = sanitizeNextPath(searchParams.get("next"));

  if (providerError) {
    const errorUrl = new URL("/", origin);
    errorUrl.searchParams.set("auth", "provider_error");
    errorUrl.searchParams.set("reason", providerError.slice(0, 180));
    errorUrl.hash = "acceso-duenos";
    return NextResponse.redirect(errorUrl);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/?auth=missing_code#acceso-duenos`);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session?.user) {
    return NextResponse.redirect(`${origin}/?auth=callback_error#acceso-duenos`);
  }

  const { session } = data;
  const providerToken = session.provider_token;
  const providerRefreshToken = session.provider_refresh_token;

  if (providerToken) {
    const expiresAt = new Date(
      Date.now() + SPOTIFY_ACCESS_TOKEN_TTL_MS
    ).toISOString();

    const payload: {
      user_id: string;
      provider: "spotify";
      access_token: string;
      expires_at: string;
      refresh_token?: string;
    } = {
      user_id: session.user.id,
      provider: "spotify",
      access_token: providerToken,
      expires_at: expiresAt,
    };

    if (providerRefreshToken) {
      payload.refresh_token = providerRefreshToken;
    }

    await supabase
      .from("host_music_credentials")
      .upsert(payload, { onConflict: "user_id" });
  }

  return NextResponse.redirect(`${origin}${nextPath}`);
}
