<img src="assets/icon.svg" width="64" height="64" alt="">

# Splash Mission Planner

A TypeScript + React web app for planning field missions on a Mapbox GL JS map, built with Vite, Radix Primitives, CSS Modules, and Redux Toolkit.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure your Mapbox public token:
   ```bash
   cp .env.example .env.local
   ```
   Set `VITE_MAPBOX_ACCESS_TOKEN` in `.env.local` to your Mapbox public access token (`pk....`). Without a token, the map renders a dark fallback state.

3. Start the dev server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run typecheck` — Run TypeScript type checking (`tsc -b --noEmit`)
- `npm run build` — Type check and build production bundle
- `npm run preview` — Preview the production build locally

## Initial Structure

- `src/components/Header` — App title, save status pill & save action, and Radix Popover settings trigger
- `src/components/Map` — Direct `mapbox-gl` map wrapper with navigation and scale controls + missing-token fallback
- `src/components/MissionPlanner` — Collapsible floating planner card (desktop left rail, mobile bottom panel)
- `src/store` — Redux Toolkit store (`missions` and `ui` slices) and typed hooks
- `src/styles` — Radix custom dark theme tokens (`#52CBFF` accent) and global/Mapbox control styling
