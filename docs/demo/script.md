# Demo video script: Seattle Food Truck Finder

Target: 2:45 or less · 16:9, 1080p · Upbeat, neutral American voice (ElevenLabs) · ~390 words

Visual style: real screen captures of the app, framed in a browser window on a soft background, with motion-graphics overlays. All motion eases in and out (no linear moves). Cuts land on voiceover beats.

| # | Time | Scene / animation | Voiceover |
|---|---|---|---|
| 1 | 0:00–0:14 | Black, then phone screens slide in: an Instagram post, a Squarespace calendar, a photo of a chalkboard schedule, a Facebook event. They pile up and blur. | Seattle has dozens of great food trucks, and every one posts its location somewhere different. A website. Instagram. A calendar. A photo of a chalkboard. Finding lunch means checking five places. |
| 2 | 0:14–0:24 | The pile collapses into one map. Pins drop in a staggered cascade across Seattle. | So we built one map. Every truck, every stop, all in one place. |
| 3 | 0:24–0:52 | The "For truck owners" form. A URL types in, then the live ingest log streams line by line. Callout chips pop in beside each line: **Tavily Extract**, **Claude**, **Geocode**. The pin drops on the map. | Here's how it works. Paste any truck's website. Tavily reads the whole site, the menu page, even the images, no matter what it was built with. Claude turns that into cuisine, dietary tags and menu items. Moments later, the truck is on the map. |
| 4 | 0:52–1:12 | Split screen: a schedule image from a truck's site on the left, and structured stops (date, time, place) assembling on the right. Then a Tavily Search card fans out results: Yelp, Instagram, Facebook. | Schedules are the hard part. Tavily finds the calendars, event pages and even photographed schedules on each site, and Claude reads them. Then Tavily searches the wider web for reviews, socials and photos, so every truck gets a full profile. |
| 5 | 1:12–1:24 | Big centered type over the blurred map: "49 different websites → 1 API". | Without Tavily, this would be 49 custom scrapers. With Tavily, it's one API call. |
| 6 | 1:24–1:40 | Back in the app: click Open now, then Vegan. The list re-sorts and non-matching pins fade out. | Hungry right now? Filter by open now, cuisine, vegan or gluten-free, and see exactly who's serving. |
| 7 | 1:40–1:58 | Click a truck. The detail panel slides in: stars fill, the hours expand, the menu highlights show a Popular chip. Zoom on "Where this info came from". | Tap a truck for hours, photos, menu highlights and ratings, plus exactly where we found every detail. |
| 8 | 1:58–2:14 | Follow the truck (heart pops). Profile: type a Work address, the radius slider moves, and a circle grows smoothly on the map. "Trucks near you" fills in. | Follow your favorites, set home and work, pick a radius, and see which trucks are close to you today. |
| 9 | 2:14–2:28 | Vendor dashboard: KPI numbers count up, neighborhood bars grow left to right. | Truck owners get a dashboard too: how many people follow them, and which neighborhoods they're in. Never exact addresses. |
| 10 | 2:28–2:43 | The Claude app. The user types "Which food trucks are open near my office right now?" Claude answers with three real trucks, times and walking distance, plus a small map card. | And you don't even need to open the app. Just ask Claude where to eat, and it answers with live truck data. Soon, it'll ping you when a favorite pulls up nearby. |
| 11 | 2:43–2:50 | Logo lockup. Line below: "Powered by Tavily · Built with Claude". | Seattle Food Truck Finder. Powered by Tavily. |

## Voiceover text (paste into ElevenLabs)

Seattle has dozens of great food trucks, and every one posts its location somewhere different. A website. Instagram. A calendar. A photo of a chalkboard. Finding lunch means checking five places.

So we built one map. Every truck, every stop, all in one place.

Here's how it works. Paste any truck's website. Tavily reads the whole site, the menu page, even the images, no matter what it was built with. Claude turns that into cuisine, dietary tags and menu items. Moments later, the truck is on the map.

Schedules are the hard part. Tavily finds the calendars, event pages and even photographed schedules on each site, and Claude reads them. Then Tavily searches the wider web for reviews, socials and photos, so every truck gets a full profile.

Without Tavily, this would be forty-nine custom scrapers. With Tavily, it's one API call.

Hungry right now? Filter by open now, cuisine, vegan or gluten-free, and see exactly who's serving.

Tap a truck for hours, photos, menu highlights and ratings, plus exactly where we found every detail.

Follow your favorites, set home and work, pick a radius, and see which trucks are close to you today.

Truck owners get a dashboard too: how many people follow them, and which neighborhoods they're in. Never exact addresses.

And you don't even need to open the app. Just ask Claude where to eat, and it answers with live truck data. Soon, it'll ping you when a favorite pulls up nearby.

Seattle Food Truck Finder. Powered by Tavily.

## Production notes

- **Claude scene:** a designed mock of the Claude app built with real trucks and stops from `web/data/trucks.json`, so the names, times and places are accurate.
- **Timing:** generate the voiceover first, then set each scene's length from the audio.
- **Live data:** capture the app on a day and time when "Open now" shows pins (the ingest refreshed on 2026-12-12).
