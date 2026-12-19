import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z
    .string()
    .url("NEXT_PUBLIC_SUPABASE_URL debe ser una URL válida"),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY es obligatoria"),
});

const spotifyServerEnvSchema = z.object({
  SPOTIFY_CLIENT_ID: z.string().min(1, "SPOTIFY_CLIENT_ID es obligatoria"),
  SPOTIFY_CLIENT_SECRET: z
    .string()
    .min(1, "SPOTIFY_CLIENT_SECRET es obligatoria"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type SpotifyServerEnv = z.infer<typeof spotifyServerEnvSchema>;

let cachedPublicEnv: PublicEnv | null = null;

export const getPublicEnv = (): PublicEnv => {
  if (cachedPublicEnv) {
    return cachedPublicEnv;
  }

  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Variables de entorno públicas inválidas: ${details}`);
  }

  cachedPublicEnv = parsed.data;
  return cachedPublicEnv;
};

export const getSpotifyServerEnv = (): SpotifyServerEnv => {
  if (typeof window !== "undefined") {
    throw new Error(
      "getSpotifyServerEnv solo puede ejecutarse en el servidor."
    );
  }

  const parsed = spotifyServerEnvSchema.safeParse({
    SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID,
    SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Variables de entorno de Spotify inválidas: ${details}`);
  }

  return parsed.data;
};
