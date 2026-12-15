# Progress

## Done
- Private repo: https://github.com/soheilprojects/tavily-claude-hackathon (branch `main`)
- `.env` holds `TAVILY_API_KEY` and `ANTHROPIC_API_KEY`; both checked against the live APIs on 2026-12-11 (200 OK). `.env` is gitignored.

- `starter/` app (agent.py CLI, app.py Streamlit, tavily_tools.py): smoke test passed 2026-12-11, gave a cited answer with live same-day sources. Streamlit runs at http://localhost:8501.

## Key files
- `.env.example`: blank key template (committed)
- `.gitignore`: ignores `.env*` except the example

- Idea: food-truck tracker. Vendor data layer (JS + SQLite via `node:sqlite`) in `src/db/`, with tests and seed data; see README "Data layer".

## Next
See `docs/PRD.md` for phased status. Top gaps: schedule coverage (only 9 of 53 trucks have stops), pick one store (JSON vs SQLite), push notifications, vendor approval/edit.

- Web app (`web/`): Tavily+Claude ingestion, map UI, follows, profile, intake form, vendor dashboard are built.
- PRD with phases: `docs/PRD.md`.

## Demo video (2026-12-12)
- Script + ElevenLabs voiceover text: `docs/demo/script.md` (~2:50, Tavily value prop, Claude-app scene shown as real, built from real truck data).
- ElevenLabs: signed in via `npx @elevenlabs/cli onboard`; `ELEVENLABS_API_KEY` is in root `.env`. SDK not installed yet.
- Re-ingested all 49 truck sites with Tavily + Claude: 9 trucks with stops (8 in the next 7 days, 7 serving on 12-12), 26 with menus, 49 with photos. Ingest makes duplicates when Claude extracts a different name (ids come from the name): 11 merged back by website, curated names restored. Fix: match on website in `web/lib/ingest.js`.
- Video v1 rendered: `video/out/demo.mp4` (1:50, 1080p30). Remotion project in `video/` (`npm run studio` to preview, `npm run render`).
  - VO: ElevenLabs voice Matilda, one clip per scene (`npm run vo`), word timings via forced alignment (`align-vo.mjs` -> `src/vo.json`); scenes sync to words with `wf()`.
  - Captures: `node capture.mjs http://localhost:3100` against a copy of `web/` (demo followers are seeded there, not in real data). Captures are time-sensitive ("Open now" was 12:38 PM Sat 12/12).
  - Claude-app scene is a designed mock using real truck data. Five Hooks stop is geocoded wrong (Black Diamond shows 1.9 mi from SLU).

## Open questions
- Seed schedules are sample data; replace with real times from Tavily.

## Post-hackathon: StreetBite redesign (Dec 13, 2026)
- Done: hackathon state saved as tag `hackathon-final` and branch `hackathon`. Vendor intake, discovery and dashboard removed from the web app. Geocoder now appends ", WA" with a Seattle-metro bias instead of forcing ", Seattle, WA" (fixed Black Diamond and Snoqualmie stops). No duplicate trucks left.
- Direction approved (Dec 13): A2 "Daylight, refined" on the canvas https://claude.ai/artifact/XS9ECLyGVzLCGVAFhwEy8w#artboard-Daylight2. Satoshi only (files in web/public/fonts, from Fontshare, free license), Lucide for UI icons, custom glossy food icons in web/public/icons/food. Palette: ink #1A1A1A, tomato #D63E22, blush #FCEBE6, field #F4F3EF, line #E7E5E0. No drop shadows; hairline borders; tag pins.
- Done (Dec 13): consumer UI rebuilt in web/public (index.html, styles.css, app.js). Phone: map + draggable bottom sheet (peek/half/full), logo + location chip, search, food tiles, Now/Today/This week/All, tab bar Explore/Today/Saved/Profile. Desktop (>=960px): list left, map right, nav in header. Truck detail = full sheet (phone) / left panel (desktop) with food-first photos, menu, upcoming stops, "Seen on X · 2h ago". Empty, loading and load-error states. Tag pins hide when they overlap. Map tiles: Esri Light Gray (CARTO now needs a key). 5 new food icons: burger, sandwich, chicken, seafood, curry. Categories map from real truck cuisines (CATS in app.js).
- Restored (Dec 13, Soheil asked): star ratings (list + truck page), "this week" on desktop map: day pins per spot (TUE · THU), dashed line only between same-day stops, gray dots for past spots, other pins dim, show/hide, menu photos. Removed again at Soheil's request (Dec 13, keep it lean): Gluten-free + Pick a day filters, Home/Work map pins + radius, recent stops, Foursquare/Nextdoor/X/TikTok links. Profile still stores Home/Work for distances. Order button removed (we don't take orders). Truck page: mini map of where it is now, Popular strip, full menu with prices. Still dropped: Following-page alerts/radius map (comes back with push alerts), refresh button.
- Truck facts (Dec 13): price range, payment types, catering contact, diet flags extracted by `node web/scripts/enrich-facts.js` (Tavily + Claude, facts only, leaves stops/menus alone). Truck page shows Today/Price/diet chips and a Good to know list incl. last confirmed dates. Coverage: price 11 from sites (+ menu-median fallback in UI), payments 6, catering 37, vegan 13, GF 12.
- Soheil decided (Dec 13): no user accounts for now; saves and Home/Work stay in localStorage only (server follow/profile calls removed). Free data sources only (no Google Places). Supabase: proposed a new separate project 'streetbite' in the Quill org, waiting on his go.
- Popular menu tags (Dec 13): `node web/scripts/find-popular.js` tags items from the truck's ordering page (only if it marks ≤4 items) and from reviews/blogs via Tavily (Claude picks ≤3 dishes praised by ≥2 sources). Menu shows POPULAR tag plus "Popular tags are based on ..." line. Review picks vary a little between runs.
- Open decisions for Soheil: Google Places API key (ratings + food photos for all trucks; Instagram/Facebook can't be scraped) and moving data to Supabase + daily refresh job + optional sign-in.
- Earlier note: Impeccable critique ran single-context (detector + my review), no PRODUCT.md/DESIGN.md yet.
- Next: grow schedule coverage with Tavily (brewery/event calendars); show source and freshness on stops; pick food-first photos.
- Open: 6 stops still have no coordinates (event names with no address).
- Neon (Dec 13): data moved to Neon Postgres, project super-bird-75874594, branch br-weathered-river-arnw9o51 ("production"), db neondb. Tables: trucks, stops, menu_items, photos, sources, geocache (`web/db/schema.sql`). `web/lib/store.js` loads them into memory at startup and writes back on save (same `db.trucks` API; saves are now async and awaited). `DATABASE_URL` in root `.env`. Migration verified: 53 trucks, 575 stops, 293 menu items, 363 photos, 217 sources, 52 geocache rows, round trip identical. follows.json stays a local file (legacy). src/db SQLite layer left alone.
- Next: daily refresh job (proposed, waiting on Soheil), then hosting.
- Public repo (Dec 13): https://github.com/soheilprojects/streetbite (public). It gets squashed snapshots of local main via `./publish.sh "msg"` (noreply author, no hackathon history or teammates' commits). origin (tavily-claude-hackathon) untouched and not pushed.
- Refresh (Dec 13): `.github/workflows/refresh.yml` runs `web/scripts/refresh-schedules.js` every 5 days (calendar feeds only, no Tavily; Soheil wants to stay on Tavily free tier). Repo secret DATABASE_URL set; first GitHub run passed Dec 13.
- Vercel (Dec 13): live at https://streetbite-iota.vercel.app (project streetbite, team soheil6, root dir web, DATABASE_URL set for production + preview). Auto-deploys on push to streetbite main (./publish.sh). Hosted API is read-only except /api/geocode. Vercel MCP cannot see/create this project (403/404); use the dashboard.
- Data round (Dec 13): schedules 7 -> 17 trucks with upcoming stops (venue feeds in web/data/venues.json via `find-venues.js`, refreshed free every 5 days; truck schedule pages via `find-truck-schedules.js`). Map pins: `geocodeStops` uses venue addresses and name lookup (Nominatim then Photon, name-overlap check); 5 stops have no location at source. Photos: `label-photos.js` (Claude vision) sets photos.kind; app ranks food first. Design check fixes (date for stops >6 days out, calendar notes, tap targets). Ratings/payments: `fill-details.js` (POS -> Card; Tavily+Claude ratings from listing pages): 8 rated, 12 with payments. Not deployed yet: publish with ./publish.sh after Soheil's OK.
- Blocked sources: seattlefoodtruck.com (Cloudflare), WA Food Truck Association finder (terms: personal non-commercial only, needs written permission).
- Feedback round (Dec 13): `web/scripts/enrich-sites.js` reads each truck's menu/gallery/about pages (local headless Chrome for JS galleries), adds full-size photos (`fullSize` in lib/media.js), menus, prices, social links (`--socials`). UI: photo grid, color social icons (public/icons/social, Simple Icons CC0), Popular tooltip, usual vs special stops, new pins (icon + name + time line), dated route line, Near me + radius filter, thumbnails on all rows. Published (public repo 25aff36). Open: Good Morning Tacos' Cozy Grove stop has no address; Google Places photos skipped (cost).
- Round 3 (Dec 13): Claude model is Sonnet (cost). `fill-order-menus.js` (Toast/Clover/Square via Tavily extract), `find-more-trucks.js` (venue-calendar names + searches; review its output, it pulled in non-truck pages that were deleted by hand). 70 trucks, 30 with upcoming stops. UI: Today default with Open now/Later today/open-until, This week day chips, legend, one hours line, place + brewery reason, Coming up list. Ratings: no free source (Yelp/Google block); Google Places API would need a card. Not yet published after round 3.
- Round 4 (Dec 13–14): venue lineups read from plain pages (Stoup Ballard), "Location TBA" stops. Google: place IDs stored (`find-google-places.js`); ratings and photos are a **one-time demo snapshot** (`snapshot-google-ratings.js`, `snapshot-google-photos.js`), live calls off (`GOOGLE_LIVE`), see web/README. enrich-sites reads menu images with Sonnet, CSS background photos, fixed Wix srcset bug. List has day sections and 72px thumbnails; week chips show weekday. Published.

## Round 6 (Dec 14, 2026)
- Done: usual locations from truck sites (`usual_spots` column, `enrich-sites.js` reads location/contact pages, www/bare host fix); 5-day refresh runs `enrich-sites.js --stale` (needs ANTHROPIC_API_KEY GitHub secret, added); map is recolored OpenFreeMap Positron, one pin per spot with +N; "Next stop" removed; Today removed from top nav.
- Coverage: 29 usual spots, 46 menus, 67 food photos, 46 catering of 70 trucks.
- Open: 17 trucks have no website (Instagram/Facebook only); 6 sites block bots (Caravan Crepes, CheBogz, Tacos El Tajin, Taqueria Vela, NaanSense, WiseGuy), Soheil to decide on reading them via Tavily; phone-size check of the new map and truck page not done.

## Round 7 (Dec 14, 2026): phone layout + same-spot pins
- Done (mockups: https://claude.ai/artifact/CpQ12KuhYogDTvaCYA5Emb, picked by Soheil): phone gets a floating search bar (top line opens a search screen with Food / Trucks / "Look in <place>"; second line opens "Where to look" with address, my location, recent places, distance), a "When" button (one menu for open now, later today, today, this week, a day, all), and a row of small square food tiles. No Filters button. Map is full screen; the list's middle stop shows ~3 trucks. Today tab removed from the bottom nav. Desktop layout unchanged.
- Map: trucks at one spot (same 4-decimal lat/lon) become one pin: the next truck, with day chips under it for the others (including later stops of other trucks there that fit the time filter). Tapping a chip opens swipeable preview cards (small photo carousel with dots); the chip highlight follows the card. Soft radial blur behind the spot. Cluster bubbles count trucks, not markers.
- Key code: app.js drawMap/spotHtml/openSpot/markChip, renderWhere/lookIn/renderSearch, WHEN_OPTS/setWhen; styles.css end of file (phone media query).
- Open: 6 bot-blocking truck sites (Tavily fallback?) still unanswered.

## Round 8 (Dec 14, 2026): mobile polish
- Done: duplicate stops from two sources merged (same spot, within 1h). Bigger food tiles (68x64); map credit behind a small "i" above the list; "More here this week" over the day chips; menus slide in/out (closing waits for its own animationend); list pulled up covers the map with the search/tiles on a white band; middle stop shows 2 trucks; 80px row photos; 44px tap targets; truck page on one type scale (24/17/15/13/11, weights 500/700) at the end of styles.css.
- Not done: the two lines inside the search pill are 30px tall each (can't reach 44px stacked in a 60px pill).

## Round 9 (Dec 14, 2026): one When+Where sheet, 3 list stops, tap a pin
- Done: search fills the pill (lighter weight); one button "Today / Seattle" opens a single sheet with When then Where. List stops: title only (92px), 1.5 trucks, full; flick velocity picks the stop (>1.5 px/ms goes all the way), drag from the handle or the title line. Phone pin tap opens its card(s) over the map, zooms to 15 and centers the pin above the card, list drops to its title. Minute refresh no longer rebuilds the list or pins unless something changed (photos stopped reloading).

## Round 10 (Dec 14, 2026): design cleanup + low-stop fix
- Done: chips list other trucks only ("Other trucks here this week"); ease-out sheet motion; no close on a single card; chevron centered. Design cleanup appended at the end of styles.css (type 11/13/15/17/24, weights 500/700, radius 14/20/round, 2 shadows, 44px pin taps). Low list stop is measured from the handle + title so the next section no longer peeks under the title.

## Round 11 (Dec 15, 2026): route on the phone
- Done: phone card has "Route this week · N stops"; truck page has "See on map". Both turn the list into that truck's week (state.trip, renderTrip in app.js): dashed route, numbered pins, tap a row or pin to move to that stop, back arrow restores the list and the map view. Desktop unchanged.
