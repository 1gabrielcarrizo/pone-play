# PonePlay — Guías de Diseño y Código

## 1. Paleta de colores oficial (extraída de Google Stitch)

El sistema visual es **dark-first**, inspirado en consolas de audio profesional: superficies oscuras con jerarquía por pasos tonales y bordes sutiles en lugar de sombras pesadas.

### Superficies, texto y bordes
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `canvas-bg` | `#080B0E` | Fondo principal obsidiana de toda la app |
| `surface` | `#12171E` | Tarjetas principales (reproductor, cola, modales, customizer) |
| `surface-container-low` (`neutral-10`) | `#171C23` | Filas internas, inputs, contenedores secundarios |
| `surface-container` | `#1E242D` | Estados hover y controles elevados |
| `surface-container-high` (`neutral-20`) | `#2C3138` | Pistas de sliders, divisores y contenedores altos |
| `on-surface` (`neutral-95`) | `#EDF1FB` | Texto principal e iconos de alto contraste |
| `on-surface-variant` (`neutral-70`) | `#A7ABB5` | Texto secundario, artistas, metadatos |
| `outline` (`neutral-30`) | `#42474F` | Bordes de foco o elementos activos |
| `outline-variant` | `#2C3138` | Bordes sutiles de tarjetas y separadores |

### Acento por defecto y presets temáticos por sala
| Tema / Token | Hex principal | Hex secundario / Contenedor | Texto sobre acento |
| :--- | :--- | :--- | :--- |
| **Verde Eléctrico** *(default)* | `#10B981` (`verde-electrico`) | `#003824` (`verde-container`) / `#6FFBBE` (`on-verde-container`) | `#002113` (`on-verde-electrico`) |
| **Fuego Crossfit** | `#EF4444` (`fuego-red`) | `#F97316` (`fuego-orange`) | `#FFFFFF` |
| **Cyberpunk Club** | `#EC4899` (`cyber-pink`) | `#8B5CF6` (`cyber-violet`) | `#FFFFFF` |
| **Modo Solar** | `#EAB308` (`solar-yellow`) | `#EAB308` | `#251A00` (`on-solar-yellow`) |

### Estados semánticos de error
| Token | Hex |
| :--- | :--- |
| `error` | `#FF5449` |
| `on-error` | `#410002` |
| `error-container` | `#690005` |
| `on-error-container` | `#FFDAD6` |

### Variables CSS dinámicas por sala (`--room-accent`)
Para habilitar la personalización de cada sala (presets o color picker libre) sin recompilar estilos ni duplicar clases, **todos los acentos dinámicos deben consumir variables CSS** inyectadas en el contenedor de la sala (o `:root` de la vista activa):

```css
:root {
  --room-accent: #10B981;
  --room-accent-secondary: #10B981;
  --room-on-accent: #002113;
  --room-accent-soft: rgba(16, 185, 129, 0.16);
}
```
- Al elegir un color personalizado, calcular automáticamente `--room-on-accent` con contraste accesible (WCAG AA) y `--room-accent-soft` al ~16% de opacidad.
- Mantener los tokens base (`#080B0E`, `#12171E`, `#EDF1FB`, etc.) fijos para garantizar legibilidad en entornos muy iluminados (gimnasios) o muy oscuros (fiestas/boliches).

---

## 2. Tipografía y sistema visual (extraídos de Google Stitch)

### Familias tipográficas (Google Fonts vía `next/font/google`)
1. **Display / Headlines — `Wix Madefor Display`** (`500`, `600`, `700`): Títulos de sala, nombres de canciones y encabezados de sección.
2. **Body / UI / Labels — `Radio Canada Big`** (`400`, `500`, `600`, `700`): Artistas, etiquetas de estado, botones, formularios y navegación.
3. **Mono / Telemetría — `Spline Sans Mono`** (`400`, `500`, `600`): **Siempre con `tabular-nums`** para BPM (`128 BPM`), tiempos (`02:14 / 03:45`), PIN (`4829`) y votos (`+14`).

### Escala tipográfica de referencia
- `display-md`: `36px / 42px` (`700`, `-0.5px`) — mobile: `28px / 34px` (`-0.25px`)
- `headline-lg`: `24px / 30px` (`700`, `-0.25px`) | `headline-md`: `20px / 26px` (`600`, `-0.15px`)
- `title-lg`: `18px / 24px` (`600`) | `title-md`: `16px / 22px` (`600`)
- `body-md`: `14px / 20px` (`400`) | `body-sm`: `13px / 18px` (`400`)
- `label-lg`: `14px / 18px` (`600`, `0.1px`) | `label-md`: `12px / 16px` (`600`, `0.25px`) | `label-sm`: `11px / 14px` (`600`, `0.3px`)
- `mono-lg`: `18px / 24px` (`600`) | `mono-md`: `14px / 20px` (`500`) | `mono-sm`: `12px / 16px` (`500`, `0.2px`)

### Geometría, espaciado y movimiento
- **Ritmo de espaciado:** Base `4px` / `8px` (`gutter-xs: 4px`, `sm: 8px`, `md: 16px`, `lg: 24px`, `xl: 32px`, `section: 40px`).
- **Radios de borde:** `sm: 6px`, `DEFAULT: 10px`, `md: 12px`, `lg: 16px`, `xl: 20px`, `full: 9999px`.
- **Elevación:** Solo contraste tonal entre superficies + borde `1px solid #2C3138`; evitar `box-shadow` pesados.
- **Motion:** Cambios de estado en `120ms ease-out`; entrada de modales/drawers en `220ms cubic-bezier(0.2, 0, 0, 1)`; salida en `150ms cubic-bezier(0.3, 0, 1, 1)`.
- **Idioma del copy:** Español directo, enérgico y conciso.

---

## 3. Arquitectura de carpetas (Feature-based)

Organizar `src/` por dominio funcional y mantener `src/app/` delgado (solo rutas, layouts, loading/error boundaries y composición de features):

```text
src/
  app/                  # Next.js App Router (páginas, layouts, route handlers)
  features/
    auth/               # Login del anfitrión, sesión y conexión de cuentas
    rooms/              # Creación, configuración, modos (Fiesta/Gym), branding y QR/PIN
    queue/              # Cola colaborativa, búsqueda, pedidos, votos y moderación
    player/             # Reproductor, adaptadores de fuentes de audio y vista TV
  shared/
    components/         # UI atómica reutilizable (Button, Card, Badge, Modal, Skeleton)
    hooks/              # Hooks genéricos (useDebounce, useOnlineStatus, etc.)
    lib/                # Clientes base (Supabase server/browser, helpers de color/formato)
    types/              # Tipos compartidos de dominio
```

Cada feature puede contener internamente solo lo que realmente necesite: `components/`, `hooks/`, `services/`, `schemas/`, `stores/`, `types/`.

---

## 4. Prioridades y estándares de código

- **KISS y YAGNI:** Resolver exactamente el requerimiento actual con la solución más simple y legible. No introducir abstracciones especulativas ni código muerto.
- **Early Returns:** Validar precondiciones al inicio de cada función o componente y retornar temprano para evitar anidamientos profundos de `if/else`.
- **Programación defensiva:**
  - Preferir **funciones flecha puras, pequeñas y reutilizables** para lógica de negocio, transformaciones y formateo.
  - Usar siempre **parámetros por defecto**, *optional chaining* (`?.`) y *nullish coalescing* (`??`) en lugar de asumir datos completos.
  - Validar todas las fronteras externas (formularios, Route Handlers, Server Actions, variables de entorno y respuestas de APIs musicales) con **Zod**.
  - TypeScript estricto: prohibido `any` injustificado; tipar contratos, retornos y errores de forma explícita.
- **Tamaño y modularidad:**
  - Mantener los archivos por debajo de **~250 líneas**. Si un componente o módulo crece, dividirlo en subcomponentes o helpers con responsabilidad única.
  - Priorizar componentes reutilizables y desacoplados de la fuente de datos.
- **Control de dependencias y configuración:**
  - **No instalar librerías ni modificar configuraciones extra** (build, Tailwind, ESLint, PWA, SDKs) **sin consultar primero**.
