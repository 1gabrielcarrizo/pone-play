import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { searchSpotifyTracks } from "@/features/player/adapters/spotify-search";

const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Escribe al menos 2 caracteres para buscar.")
    .max(100, "La búsqueda es demasiado larga."),
  limit: z.coerce.number().int().min(1).max(10).default(10),
});

export async function GET(request: NextRequest) {
  const parsed = searchQuerySchema.safeParse({
    q: request.nextUrl.searchParams.get("q") ?? "",
    limit: request.nextUrl.searchParams.get("limit") ?? 10,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        tracks: [],
        error: parsed.error.issues[0]?.message ?? "Parámetros inválidos.",
      },
      { status: 400 }
    );
  }

  try {
    const tracks = await searchSpotifyTracks(parsed.data.q, parsed.data.limit);
    return NextResponse.json({ tracks });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No pudimos buscar canciones en este momento.";
    return NextResponse.json({ tracks: [], error: message }, { status: 502 });
  }
}
