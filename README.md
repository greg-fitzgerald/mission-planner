<img src="assets/icon.svg" width="64" height="64" alt="">

# Splash Mission Planner

A TypeScript + React web app for planning field missions on a Mapbox GL JS map, built with Vite, Radix Primitives, CSS Modules, and Redux Toolkit.

## Features

- **Mission & Waypoint Management**
  - Create, inline-rename (hover/focus pencil trigger or detail header), reorder (drag-and-drop and accessible up/down buttons), and delete missions and waypoints with a 5-second **Undo** toast.
  - Sliding master-detail navigation between the mission list and active mission waypoints, with route distance (`mi`/`km`) and per-mission last-saved timestamps.
  - Customize each mission's route color (route line, animated directional beam, waypoints, and overview display) via an inline Radix Popover color picker, with vertical dashed connectors linking consecutive waypoints in the list.
- **Interactive Mapbox GL JS Authoring**
  - **Overview mode**: when no mission is selected, all missions render at reduced opacity and can be clicked directly on the map to select them.
  - **Auto-fit framing**: selecting a mission smoothly pans/fits the map to the mission's extent while accounting for desktop left-rail and mobile bottom-sheet safe areas.
  - **Placement mode**: click to drop waypoints with a live dashed distance leader line from the previous point to the cursor, double-click to finish, or press `Esc` to cancel.
  - **Direct manipulation & sync**: drag waypoints directly on the map (mouse & touch), hover-highlight synchronization between the planner list and map markers, animated directional route flow, and a `Dark` / `Light` / `Satellite` basemap switcher.
- **Local Persistence & Save State**
  - Missions and preferences hydrate from and persist to `localStorage` via Redux Toolkit listener middleware.
  - Snapshot-based dirty tracking accurately reflects `Saved` / `Autosaved` vs `Unsaved changes`, with `Ctrl/Cmd+S` save shortcut, `Discard unsaved changes`, and a `beforeunload` warning when leaving with unsaved edits.
  - Settings popover for switching distance units (`mi` / `km`, synced with the Mapbox scale bar) and toggling **Autosave**.
- **Responsive Layout**
  - Desktop floating left card that collapses to an icon-only rail.
  - Mobile 3-height bottom sheet (`collapsed`, `half`, `full`) with pointer drag snapping and keyboard-accessible cycle controls.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure your Mapbox public token:
   ```bash
   cp .env.example .env.local
   ```
   Set `VITE_MAPBOX_ACCESS_TOKEN` in `.env.local` to your Mapbox public access token (`pk....`). Without a token, the map renders a styled dark fallback card while the planner UI remains functional.

3. Start the dev server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run typecheck` — Run TypeScript type checking (`tsc -b --noEmit`)
- `npm run build` — Type check and build production bundle
- `npm run preview` — Preview the production build locally

## Project Structure

- `src/components/Header` — App bar, save status pill with tooltip, Save button, and Settings popover (distance units, autosave, discard unsaved changes)
- `src/components/Map` — Direct `mapbox-gl` map wrapper, basemap selector, overview & active mission layers, directional route animation, live placement leader line, drag interactions, and missing-token fallback
- `src/components/MissionPlanner` — Floating desktop rail / 3-height mobile sheet, slide navigation, and shared `PlannerList` (inline rename, drag/button reorder, waypoint connectors, color picker)
- `src/components/Toast` — Safe-area-aware `UndoToast` for delete recovery and save/revert feedback
- `src/store` — Redux Toolkit store (`missions` and `ui` slices), typed hooks, and `localStorage` persistence/autosave listener middleware
- `src/utils` — Great-circle distance (`geo.ts`), coordinate normalization, bounds helpers, relative time formatting, and defensive `localStorage` serialization (`storage.ts`)
- `src/styles` — Radix custom dark theme tokens (`#52CBFF` accent), Mapbox control alignment (`4px` radius, `10px` padding), and global styles

## Assumptions & Tradeoffs

- **Local-only storage**: Missions and settings are persisted in browser `localStorage` (`splash-mission-planner:*:v1`) with defensive schema validation so corrupt data fails safely to an empty state.
- **Great-circle distances**: Route and segment lengths use haversine great-circle calculations rather than terrain/road routing, appropriate for general field/aerial mission planning without external routing API dependencies.
- **Dirty detection by content**: Unsaved-change detection compares mission/waypoint structure (order, names, coordinates, colors) against the last saved snapshot rather than timestamps, so reverting or undoing an edit accurately returns the status to `Saved`.

## Future Improvements

- Light/dark UI theme tokens synced with the basemap preference
- Mission JSON / GeoJSON import and export
- Map search / geocoder control for jumping to field sites
- Optional per-waypoint notes, altitude/speed parameters, and unsaved-point map indicators
