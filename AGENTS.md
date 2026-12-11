# Splash Mission Planner — Project Plan & Agent Guide

This file captures the product requirements, UX vision, visual design decisions, and implementation plan from the initial Excalidraw design board and challenge brief.

## Goal & Scope

Build a focused TypeScript web app for planning field missions on a Mapbox GL JS map. Users can create and manage missions, place and edit waypoints on a map, inspect the connected mission path, and persist mission state locally with clear unsaved-change visibility.

**Scope principle:** Keep the implementation clean, focused, and readable. Prioritize UX clarity, map interaction quality, visual polish, responsiveness, clean TypeScript/Redux architecture, and thoughtful save-state handling over production-scale bloat.

---

## Tech Stack & Conventions

- **Framework:** Vite + React + TypeScript
- **State Management:** Redux Toolkit (`@reduxjs/toolkit` + `react-redux`) in `src/store/`
- **UI Primitives:** Radix Primitives (`radix-ui`) styled with plain CSS / CSS Modules
- **Icons:** `lucide-react`
- **Map:** `mapbox-gl` directly, reading `VITE_MAPBOX_ACCESS_TOKEN` from `.env.local` (with fallback UI when unset)
- **Theme:** Radix custom dark color scale (`#52CBFF` accent, `#8B8D98` gray, `#111111` background) in `src/styles/theme.css`
- **Geometry Alignment:**
  - `--radius-default: 4px` matches Mapbox GL JS `.mapboxgl-ctrl-group` corner radius
  - `--map-padding: 10px` matches Mapbox GL JS control margins (zoom, scale bar) so the floating planner card aligns with map controls

### Verification Commands

- `npm run dev` — Run local Vite dev server
- `npm run typecheck` — Run `tsc -b --noEmit`
- `npm run build` — Run `tsc -b && vite build`

---

## Core Architecture (3 Main Components)

### 1. Header (`src/components/Header`)
- **Title:** `Splash Mission Planner`
- **Save Controls & Status:**
  - Clear save action persisting missions to `localStorage`
  - Save status pill with dot indicating `Saved` vs `Unsaved changes` (keep styling refined and restrained)
- **Settings Subcomponent (Stretch Goal):**
  - Radix `Popover` containing:
    - Distance units toggle (`mi` / `km`)
    - Autosave toggle
    - Light / Dark theme toggle (compatible with Radix CSS variable tokens)

### 2. Map (`src/components/Map`)
- **Standard Controls:** Zoom/navigation controls, scale bar, attribution
- **Potential Additions:** Map search (geocoder), basemap style switcher
- **Mission & Route Visualization:**
  - Connect waypoints visually with a route/path
  - Preferred directional indicator: animated directional line / glowing beam between waypoints (alternative considered: auto-applied start-to-finish color ramp)
  - **Overview mode (no mission selected):** Render all saved missions at reduced opacity; clicking a mission on the map selects it
  - **Focus behavior:** Selecting a mission pans/fits the map to that mission's bounding extent
  - **Cross-highlight:** Hovering a waypoint in the planner widget highlights it on the map
  - **Direct manipulation:** Add waypoints by clicking the map; drag/move existing waypoints on the map
  - **Unsaved feedback idea:** Optional subtle dark red glow on unsaved points on the map and/or in the waypoint row

### 3. Mission Planner Widget (`src/components/MissionPlanner`)
- **Desktop Layout:**
  - Full-height floating card on the left side of the map, inset by `--map-padding` (`10px`)
  - Collapses horizontally to a full-height icon-only rail
- **Mobile Layout:**
  - Docks to the bottom of the viewport as a responsive sheet with **3 heights**:
    1. Collapsed
    2. Half open
    3. Fully open
- **Widget Header Bar:**
  - Context-aware title (`Missions` vs active mission name)
  - Add Mission / Add Waypoint button
  - Back button (when inside a mission)
  - Collapse / expand button
- **Navigation Transitions:**
  - Top level displays the mission list
  - Clicking a mission slides the waypoint list in from the right; clicking Back slides left
- **Shared List Row Component (Missions & Waypoints):**
  - Reusable borderless row design ("no border in the real thing")
  - **Leading circle icon:** Hollow colored ring; for waypoints, clicking customizes the marker on the map (e.g., color picker)
  - **Primary title:** Hovering reveals a pencil icon for inline renaming
  - **Monospace subheader:**
    - Waypoints: rounded coordinates (e.g., `44.000, -123.000`)
    - Missions: total route length and last saved time
  - **Trailing controls:** Up/down reorder arrows (for accessibility alongside drag-and-drop) + Delete (`X`) button (consider quick-undo toast or delete confirmation)
  - **Waypoint list detail:** Subtle vertical dashed connector line between consecutive waypoints
- **Interactive Waypoint Placement Flow:**
  - Clicking "Add Waypoint" enters map placement mode
  - Clicking the map places a waypoint; for any waypoint after the first, render a live leader line from the previous point to the cursor showing segment distance (`mi`/`km`)
  - Double-clicking places the point and finishes placement mode
  - Pressing `Esc` cancels placement mode
  - Show a subtle toast/pill hint while placing so users know about double-click and `Esc`

---

## Phased Implementation Plan

### Phase 0 — Minimal Init (Done)
- Vite + React + TypeScript scaffold with `mapbox-gl`, `radix-ui`, `lucide-react`, and Redux Toolkit
- Radix custom dark color scale (`#52CBFF`) + Mapbox-matched corner radius (`4px`) and padding (`10px`)
- Shell implementations for `Header`, `MapView` (with missing-token fallback), and collapsible `MissionPlanner` wired to `missions` and `ui` Redux slices

### Phase 1 — Mission CRUD & Local Storage Persistence
- Hydrate missions from `localStorage` on startup and persist on Save (plus clean dirty-state tracking comparing working state vs persisted snapshot)
- Reusable borderless list row component for Missions and Waypoints
- Inline rename (hover pencil icon), mission delete (with confirmation or undo toast), and mission metadata subheader (distance + last saved timestamp)
- Slide transition between Mission List (top level) and Mission Detail (waypoints)

### Phase 2 — Map Interaction & Waypoint Authoring
- Render active mission waypoints and connected route line on Mapbox GL JS
- Interactive waypoint placement mode: click-to-place, live distance leader line to cursor, double-click to finish, `Esc` to cancel, and placement mode helper toast/pill
- Drag waypoints directly on the map to update coordinates
- Show all missions at reduced opacity when none is selected, with click-on-map selection
- Pan/fit map bounds to mission extent when a mission is selected

### Phase 3 — Waypoint Editing, Reordering & Polish
- Waypoint list with vertical dashed connectors, rounded coordinate subheader, inline rename, delete (with undo toast), and hover-to-highlight sync with the map
- Reorder waypoints via drag-and-drop plus accessible up/down arrow buttons
- Clickable waypoint circle icon with color picker customization
- Directional route visualization (animated glowing beam or directional styling) and optional unsaved-point glow indicator

### Phase 4 — Responsive Mobile Sheet & Accessibility
- Upgrade mobile Mission Planner panel into a 3-height bottom sheet (collapsed, half open, fully open)
- Full keyboard accessibility across controls, modals/popovers, and list reordering
- Polished empty states and Mapbox error states

### Phase 5 — Settings & Bonus Features (Stretch)
- Settings popover: units (`mi`/`km`), autosave toggle, light/dark theme toggle
- Undo / reset unsaved changes
- Import / export mission JSON
- Basemap toggle and/or map search
- Final `README.md` polish (setup instructions, run steps, assumptions made, future improvements)

---

## Evaluation Criteria Reference

Keep these top of mind across all phases:
- UX clarity and ease of use
- Visual polish and layout quality
- Map interaction design
- TypeScript and component structure
- Responsiveness (desktop + mobile)
- Code readability
- Thoughtfulness around save state and mission editing
