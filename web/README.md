# Food Truck Finder web app

A small Node server plus a plain-JS front end (Leaflet map). API keys stay on the server; the browser only calls `/api`.

## Run it

```bash
cd web
npm install
npm start
```

Then open http://localhost:3000. The server reads `TAVILY_API_KEY` and `ANTHROPIC_API_KEY` from the repo's `.env`. Without the Anthropic key the app still runs, but menus and schedules written as text or images aren't parsed.

## Where the data comes from

1. **Tavily search** finds truck websites (For truck owners, then "Search with Tavily", or `npm run seed -- --discover`).
2. **Tavily extract** reads each site and its menu page.
3. **Schedules**, in this order:
   - a public Google Calendar embedded on the page (read from its `.ics` feed),
   - "Add to Google Calendar" links in an event list (Squarespace and similar),
   - dated stops written in the page text (Claude),
   - a schedule image (Claude reads it).
4. **Claude** pulls out name, cuisine, dietary tags, contact and menu items.
5. **Tavily search** finds review and social pages (Yelp, Instagram, Facebook...). Only links and snippets are used.
6. Addresses are placed on the map with OpenStreetMap Nominatim (cached in `data/geocache.json`).

Stops are only ever added, never removed, so each truck's route history keeps growing.

## Seed from the command line

```bash
npm run seed                                 # Tat's Truck
npm run seed -- https://some-truck.com/      # any truck site
npm run seed -- --discover                   # Tavily search, then ingest what it finds
```

## Files

- `server.js`: API routes
- `lib/ingest.js`: the pipeline above
- `lib/tavily.js`, `lib/calendar.js`, `lib/claude.js`, `lib/geocode.js`, `lib/store.js`
- Trucks, stops, menus, photos, sources and the geocode cache live in Neon Postgres (`DATABASE_URL` in `.env`, schema in `db/schema.sql`). `data/trucks.json` is the pre-Neon snapshot; `node scripts/migrate-to-neon.js` creates the tables and copies it in again. `node scripts/refresh-schedules.js` re-reads calendar feeds (free); GitHub Actions runs it every 5 days.
- `public/`: the site

## Google ratings (demo snapshot)

Ratings shown on the site are a **static snapshot taken Dec 13, 2026** with `scripts/snapshot-google-ratings.js`, for the portfolio demo only.
Google's terms don't allow storing ratings long-term, so before real use, replace them with live lookups:
set `GOOGLE_LIVE=1` (enables `/api/google/:id`) and uncomment the `googleExtras` call in `public/app.js`.
Only Google place IDs (`find-google-places.js`) may be stored permanently.
