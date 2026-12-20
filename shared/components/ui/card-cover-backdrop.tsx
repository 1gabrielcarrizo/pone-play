interface CardCoverBackdropProps {
  coverUrl?: string | null;
}

/**
 * Fondo sutil con la portada difuminada contenido dentro de una tarjeta individual
 * (sin afectar el rendimiento del scroll en listas largas de celulares).
 */
export const CardCoverBackdrop = ({ coverUrl }: CardCoverBackdropProps) => {
  if (!coverUrl) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={coverUrl}
        alt=""
        className="w-full h-full object-cover scale-125 blur-xl opacity-35 transition-opacity duration-500"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(135deg, rgba(12,16,22,0.72) 0%, rgba(12,16,22,0.58) 55%, rgba(8,11,14,0.86) 100%)",
        }}
      />
    </div>
  );
};
