# PonePlay — Instrucciones y Contexto del Proyecto

## 1. Objetivo del proyecto
**PonePlay** es una aplicación web moderna de **música colaborativa en tiempo real**, versátil y altamente personalizable, diseñada para funcionar tanto en **fiestas y eventos sociales** como en **gimnasios y clubes deportivos**.

En la etapa final del desarrollo, la aplicación se convertirá en una **PWA (Progressive Web App)** instalable en móviles y tablets.

---

## 2. Stack tecnológico
- **Framework:** Next.js (App Router) + React
- **Lenguaje:** TypeScript en modo estricto (`strict: true`)
- **Estilos:** Tailwind CSS (sistema *dark-first* con variables CSS dinámicas por sala)
- **Backend / Datos / Realtime:** Supabase (PostgreSQL + Auth + Realtime + Storage)
- **Estado de cliente:** Zustand (reproductor global persistente e identidad anónima del invitado)
- **Estado de servidor:** TanStack Query (caché, sincronización y mutaciones optimistas)
- **Validación de esquemas:** Zod *(consultar antes de instalar)*

> **Regla operativa:** No instalar paquetes nuevos ni agregar configuraciones externas sin consultar y obtener aprobación previa.

---

## 3. Roles y flujos principales

### Anfitrión (Host)
- Inicia sesión con cuenta autenticada (Supabase Auth / OAuth del proveedor musical).
- Crea, administra y personaliza una o más salas.
- Conecta su fuente de música (**Spotify Premium**, **YouTube** u otro proveedor mediante una arquitectura desacoplada por adaptadores).
- Controla la reproducción principal (play/pause, anterior/siguiente, progreso, volumen) y la moderación de la cola (reproducir de inmediato, aprobar/eliminar temas, pausar pedidos, reanudar temas pendientes de sesiones anteriores).
- Comparte el acceso a la sala mediante **enlace directo**, **código PIN** o **código QR**.

### Invitado (Guest) — Sin registro ni login
- **No necesita crear cuenta ni iniciar sesión.**
- Ingresa escaneando el **QR**, abriendo el **link compartido** o ingresando el **PIN de la sala** desde su celular.
- Recibe un identificador anónimo persistente (`guest_id` en `localStorage`) para gestionar sus votos y cupo de pedidos.
- Ve la canción que está sonando en tiempo real, busca temas, sugiere canciones según las reglas de la sala, cancela sus propios pedidos para recuperar cupo y vota temas en la cola comunitaria.

### Vista Pantalla / TV (Opcional para locales y eventos)
- Vista limpia, de alto contraste y solo lectura pensada para televisores, proyectores o monitores de salón.
- Muestra la portada y datos de la canción actual, los próximos temas más votados en la cola y un **código QR grande + PIN** legibles y escaneables a distancia.

---

## 4. Modos de sala y personalización

Cada sala se configura de forma independiente para adaptarse al contexto del lugar:

| Característica | Modo Fiesta / Eventos | Modo Gym |
| :--- | :--- | :--- |
| **Enfoque** | Social, participativo y dinámico (cumpleaños, bares, previas, eventos). | Energía sostenida y ritmo de entrenamiento (musculación, cardio, crossfit). |
| **Chips / Filtros rápidos** | Géneros festivos y climas (ej. *Cachengue*, *Electrónica*, *Clásicos*, *Reggaetón*). | Energía y ritmo (ej. *Alto BPM / Cardio*, *Heavy Metal / Récord*, *Hip Hop*, *Techno*). |
| **Telemetría destacada** | Solicitante, ranking de votos y próximos temas. | Indicador de **BPM**, zona/solicitante, ranking de votos y energía. |
| **Reglas sugeridas** | Cooldown moderado, moderación opcional o libre según evento. | Límite estricto de pedidos por alumno, cooldown configurado y filtro de moderación. |

### Personalización por sala
- **Identidad visual:** Nombre de la sala, carga de logo propio, preset de tema con 1 clic (*Verde Eléctrico*, *Fuego Crossfit*, *Cyberpunk Club*, *Modo Solar*) o color de acento libre aplicado mediante `--room-accent`.
- **Reglas de votación y moderación:** Límite de pedidos simultáneos por invitado, tiempo de espera (cooldown), aprobación manual o automática, y bloqueo/eliminación de temas.
- **Fuente de audio:** Configurable sobre una interfaz adaptadora (Spotify Premium, YouTube y futuras fuentes) sin acoplar la UI ni la cola a un único proveedor.

---

## 5. Referencia a diseños de Google Stitch (`antigravity/resources/`)

Los archivos exportados desde Google Stitch sirven como **fuente de verdad visual** (layout, paleta, tipografía y componentes). Aunque los prototipos usan el nombre provisional *GymVibe* y textos enfocados en gimnasio, en **PonePlay** se respeta exactamente su sistema visual adaptando la marca y el copy para soportar tanto **Modo Fiesta** como **Modo Gym**.

| Recurso en `antigravity/resources/` | Pantalla / Rol | Contenido clave extraído |
| :--- | :--- | :--- |
| `gymvibe_host_design_system.md` | Sistema de Diseño | Paleta dark-first exacta, presets de acento, 3 familias tipográficas, grilla 12 cols, espaciado, radios, elevación tonal y motion. |
| `gymvibe_landing_page/code.html` | Landing Page | Header con logo y *"Acceso Dueños"*, Hero principal, tarjeta de ingreso por PIN para Invitados, tarjeta para Anfitriones y bloque de login del Host. |
| `gymvibe_guest_vista_de_alumno/code.html` | Vista Invitado (Mobile) | Header sticky con logo de sala + cupo de pedidos, tarjeta *"Sonando en los altavoces"* con ecualizador animado, buscador en vivo con dropdown instantáneo, chips de filtro y *Fila de Votación Comunitaria* con voto y cancelación de pedido propio. |
| `gymvibe_host_panel_del_anfitri_n/code.html` | Panel Anfitrión (Desktop) | Layout 12 columnas (`max-w-[1440px]`): header con estado *"En Vivo"*, modal QR + PIN y ajustes; selector de marca/temas + color picker + logo; columna izquierda (`5/12`) con *Reproductor Principal* (BPM, portada, solicitante, progreso, controles, volumen) e *Historial / Reanudar cola*; columna derecha (`7/12`) con *Búsqueda Rápida* y *Cola por Votos* con acciones de moderación. |
| `gymvibe_host_admin_mobile/code.html` | Panel Anfitrión (Mobile) | Header con menú hamburguesa, *Reproductor Compacto*, *Cola por Votos* y *Drawer lateral* con selector de *Mis Salas*, *Proyectar QR y PIN*, *Ajustes de Sala* (límites y cooldown), *Personalización de Marca*, *Historial* y *Cuenta conectada / Cerrar sesión*. |
| *(Nueva vista basada en el mismo DS)* | Vista Pantalla / TV | Diseño fullscreen dark-first heredando exactamente la paleta, `--room-accent`, tipografía y `tabular-nums` para canción actual, próximos temas y QR + PIN a distancia. |
