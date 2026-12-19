"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { roomPinSchema } from "@/features/rooms/schemas/pin-schema";
import { Button } from "@/shared/components/ui/button";
import { normalizePinCode } from "@/shared/lib/format";
import { createSupabaseBrowserClient } from "@/shared/lib/supabase/browser";

interface PinLookupRow {
  id: string;
  slug: string;
  name: string;
}

export const PinJoinForm = () => {
  const router = useRouter();
  const [pinCode, setPinCode] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const parsed = roomPinSchema.safeParse({ pinCode });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "PIN inválido.");
      return;
    }

    setIsSubmitting(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.rpc("lookup_live_room_by_pin", {
        p_pin_code: parsed.data.pinCode,
      });

      if (error) {
        setErrorMessage(
          "No pudimos verificar el PIN. Asegúrate de haber ejecutado la migración SQL en Supabase."
        );
        return;
      }

      const rows = (Array.isArray(data) ? data : []) as PinLookupRow[];
      const room = rows[0];

      if (!room?.slug) {
        setErrorMessage(
          "No encontramos una sala activa con ese PIN. Revisa el código en pantalla."
        );
        return;
      }

      router.push(`/r/${room.slug}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
      <div className="flex flex-col gap-gutter-xs">
        <label
          htmlFor="room-pin-input"
          className="text-xs font-semibold text-on-surface"
        >
          Ingresar código PIN de la sala
        </label>
        <input
          id="room-pin-input"
          name="pinCode"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="Ej: 4829"
          maxLength={6}
          value={pinCode}
          onChange={(event) => {
            setPinCode(normalizePinCode(event.target.value));
            if (errorMessage) {
              setErrorMessage(null);
            }
          }}
          className="w-full min-h-12 rounded-md bg-surface-container-low border border-outline-variant px-4 py-3 font-mono text-lg font-semibold tracking-[0.25em] text-center text-on-surface placeholder:text-on-surface-variant/60 placeholder:tracking-normal tabular-nums focus:outline-none focus:border-room-accent focus:ring-2 focus:ring-room-accent/30 transition-colors"
        />
        {errorMessage ? (
          <p role="alert" className="text-xs text-error">
            {errorMessage}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={isSubmitting || pinCode.length < 4}
        className="w-full"
      >
        {isSubmitting ? (
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
        ) : (
          <ArrowRight className="w-5 h-5" aria-hidden="true" />
        )}
        <span>{isSubmitting ? "Buscando sala..." : "Entrar a la sala"}</span>
      </Button>
    </form>
  );
};
