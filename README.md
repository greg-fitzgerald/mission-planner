# Mission Planner Take Home

A web map app for building and editing mission routes.

[Initial notes and planning](https://exceldrawing.toolyoulove.com/#json=dlKJk0Wvwvqgt3bB8HX93,TG1nB0EHq2-iGo0f5rMGcw)

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure your Mapbox public token:
   ```bash
   cp .env.example .env.local
   ```
   Set `VITE_MAPBOX_ACCESS_TOKEN` in `.env.local` to your Mapbox public access token (`pk....`)

3. Start the dev server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run typecheck` — Run TypeScript type checking (`tsc -b --noEmit`)
- `npm run build` — Type check and build production bundle
- `npm run preview` — Preview the production build locally

## Potential Improvements

- Light theme toggle, syncs with map and adjusts cartography for best contrast
- Mission JSON import and export
- Map search for jumping to specific locations
- Spent some time trying a design with no header and moving the save and settings components into the widget, but became too cramed on mobile and even desktop a bit. Header also feels like it would be necessary if app got built out further (other pages, sign in info, etc.)
- As time spent went on, I didn't review my PRs as closely and there is definitely "slop" to clean up. Prioritized UI/UX polish in this case
- Resizable points/lines. Right now its one size and looks good, but could see users wanting to increase the size
- Custom cartography basemap would be cool, itching to use MapBox Studio