# PonePlay — Mejores Prácticas Técnicas

## 1. Next.js App Router y renderizado
- **Server Components por defecto:** Mantener layouts, páginas y cargas iniciales de sala en el servidor para reducir JavaScript en el cliente y proteger secretos.
- **Aislar `'use client'`:** Colocar la directiva únicamente en hojas interactivas (controles del reproductor, buscador, botones de voto, drawer móvil, color picker).
- **Carga progresiva:** Envolver bloques asíncronos con `Suspense` y **Skeletons** que respeten las dimensiones exactas de las tarjetas para evitar *layout shifts* (CLS).
- **Optimización de assets:** Cargar las 3 fuentes oficiales con `next/font/google` y usar `next/image` (o fallback controlado) para portadas de álbumes y logos de salas.

---

## 2. Manejo de estado moderno
Separar estrictamente el estado del cliente del estado del servidor:

- **Zustand (estado de cliente):**
  - Estado global persistente del **reproductor** (pista actual, estado play/pause, volumen, dispositivo/fuente activa).
  - Identidad anónima del invitado: generar y persistir un **`guest_id` (UUID v4)** en `localStorage` la primera vez que un invitado ingresa, reutilizándolo para votos y cupos sin exigir login.
  - Estado efímero de UI (drawer móvil abierto, modal QR).
- **TanStack Query (estado de servidor):**
  - Todas las lecturas y mutaciones contra Supabase y endpoints de búsqueda musical (`useQuery`, `useMutation`).
  - Integración directa con eventos de Supabase Realtime actualizando la caché (`queryClient.setQueryData` / `invalidateQueries`) en lugar de duplicar datos del servidor en Zustand.
- **Evitar `useEffect` innecesarios:** Derivar valores en render, usar manejadores de eventos para acciones del usuario y delegar el fetching a Server Components o TanStack Query. Reservar `useEffect` solo para sincronización con sistemas externos (suscripciones Realtime, SDK del reproductor, listeners de red).

---

## 3. Tiempo real, Optimistic UI y control anti-spam
- **Supabase Realtime acotado:** Suscribirse siempre filtrando por `room_id` (cambios en la cola, votos, configuración visual de la sala y estado de reproducción) y limpiar los canales al desmontar.
- **Optimistic UI al votar:**
  - Al pulsar votar/quitar voto, actualizar inmediatamente el contador y el estado visual del botón en la caché de TanStack Query.
  - Si el servidor rechaza la operación (por límite, duplicado o error de red), ejecutar **rollback automático** y mostrar feedback breve y claro.
- **Anti-spam para invitados sin login:**
  - **1 voto por canción por `guest_id`:** Restricción `UNIQUE (queue_item_id, guest_id)` en PostgreSQL para garantizar integridad más allá de la UI.
  - **Cupo y cooldown de pedidos:** Validar en el servidor (RPC / Route Handler) el máximo de temas activos por `guest_id` y el tiempo mínimo de espera entre pedidos configurado por el anfitrión.
  - **Recuperación de cupo:** Permitir al invitado cancelar un tema que él mismo pidió (si aún no está sonando) para liberar su cupo.
  - **Moderación del anfitrión:** El host puede eliminar temas de la cola, reproducir cualquiera al instante, pausar la recepción de nuevos pedidos o activar modo de aprobación previa.

---

## 4. Reproductor desacoplado y secretos en el servidor
- **Patrón adaptador (`MusicProviderAdapter`):**
  - Definir un contrato común (`searchTracks`, `play`, `pause`, `next`, `previous`, `seek`, `setVolume`, `getPlaybackState`) independiente del proveedor.
  - Implementar adaptadores intercambiables (ej. `SpotifyAdapter`, `YouTubeAdapter`, y futuras fuentes) para que la cola, los votos y las pantallas (Host, Guest, TV) trabajen siempre con un modelo `Track` normalizado.
- **Secretos y tokens siempre en el servidor:**
  - Nunca exponer `client_secret`, `refresh_token`, API keys privadas ni lógica privilegiada en el bundle del navegador.
  - Manejar el intercambio OAuth, refresco de tokens y llamadas autenticadas a APIs externas desde **Route Handlers / Server Actions** de Next.js, entregando al cliente únicamente tokens efímeros de reproducción cuando el SDK del navegador lo requiera.

---

## 5. UX Mobile-First para invitados y resiliencia de red
- **Búsqueda eficiente:** Aplicar **debounce de 300–400 ms** en el buscador, cancelar peticiones obsoletas (`AbortSignal`) y mostrar estados vacíos/cargando claros sin saltos visuales.
- **Uso con una mano:** Priorizar la zona alcanzable por el pulgar en móvil, objetivos táctiles mínimos de `44x44px`, botón de voto amplio a la derecha de cada fila y navegación sin gestos complejos.
- **Reconexión ante cortes de red:**
  - Detectar pérdida de conectividad (`online`/`offline` y estado del canal de Supabase Realtime).
  - Mostrar un indicador discreto de *"Reconectando..."* sin bloquear la vista.
  - Al recuperar conexión, re-suscribir el canal y refrescar automáticamente el estado actual de la sala y la cola para evitar vistas desfasadas.

---

## 6. Seguridad y base de datos en Supabase
- **UUIDs en todas las tablas:** Usar `uuid` (`gen_random_uuid()`) como clave primaria en todas las entidades (`rooms`, `queue_items`, `votes`, `room_sessions`, etc.) para evitar enumeración de IDs.
- **RLS (Row Level Security) estricto y obligatorio:**
  - Activar RLS en **todas** las tablas del esquema `public` desde la primera migración.
  - **Anfitrión (`authenticated`):** Solo puede crear, editar, moderar o eliminar salas y colas donde `auth.uid() = host_id`.
  - **Invitado (`anon`):** Acceso de lectura limitado a salas activas por código/slug; las escrituras sensibles (agregar canción, votar, cancelar pedido propio) se validan mediante políticas estrictas o funciones RPC con validación de `guest_id`, cupos, cooldown y estado de la sala.
  - Validar todos los payloads con **Zod** antes de tocar la base de datos.

---

## 7. Preparación para PWA (etapa final)
Aunque el `manifest.json`, los iconos instalables y el Service Worker se implementarán al final del proyecto, la arquitectura debe mantenerse **PWA-ready** desde el día uno:
- **Sin popups externos que rompan el modo standalone:** Preferir redirecciones limpias, modales/drawers internos y flujos OAuth compatibles con apps instaladas en iOS/Android.
- **Viewport y áreas seguras:** Respetar `env(safe-area-inset-*)` en headers fijos, drawers y barras inferiores.
- **Navegación fluida y tolerante a micro-cortes:** Transiciones rápidas entre vistas sin recargas completas y manejo elegante de estados offline.
