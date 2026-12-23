---
name: city-story-3d
description: Builds a cinematic, interactive 3D story of any city the user names. You fly a vessel over its landmarks from one time of day to another, wake each place, collect something and leave with a postcard; it also plays itself as a film. Use whenever someone names a city, country or region and wants a 3D tour, animated travel story, "video in code", fly-through, city film, virtual tour or something like "Dubai by Air Taxi" or "Eight Pearls", even if they only say "do one for Riyadh".
---

# City story in 3D

The user gives a place name. You deliver a published page: a real-time 3D flight over about eight places, with original music, sound, a "watch as a film" mode and a postcard. The engine is finished and tested. **Your job is the city file**: the idea, the facts, the models and the words. Do not rewrite the engine.

## What makes these good

Each city gets its own idea. If swapping the city name would leave the story intact, the idea is too weak. Dubai went from the one-dirham boat taxi to the taxi that flies, so you ride an air taxi and each stop paints a stripe on it. The Tokyo sketch is a folded-paper city at night, so you fly an origami crane and each stop prints a colour. Never reuse an air taxi, a falcon and pearls, or a paper crane for another city.

The vessel must look right in the air: a bird, kite, balloon, airship, paper plane, glider, cable car, dragon, aircraft. A boat, bus or tram hanging in the sky looks wrong (a flying dhow was tried for Dubai and rejected). If the vessel is topical, check the news first and state only what has really happened. Design your own aircraft or vehicle; do not copy a maker's model or logo.

## Steps

1. **Take the brief.** City name is enough. Default to 8 stops, English, and a second language only if the user wants one or the place's own script adds a lot. Do not stop to ask; say what you chose.
2. **Find the idea, then research.** Write one line each for: what made this city; the vessel (something that belongs there and moves); what each stop adds to it; the arc of hours (sunrise to night, or night to dawn). Then search the web. Every date, height, count and "first/oldest/largest" in the text needs a source you read, listed in `sources`. Leave out opening times, prices likely to change and superlatives you cannot confirm. Avoid politics and religion as argument; describe places respectfully.
3. **Choose stops for contrast.** Mix old and new, low and tall, close and aerial, busy and quiet, water and land. No two neighbours should share a silhouette. Put the quietest just before the finale.
4. **Lay out the real ground before the landmarks.** Write one line on what the city actually stands on: solid land, river, coast, hills. Most cities are continuous, so build one connected world with `world(k)`: ground, streets, highways, transit, buildings that match its era and style, and water only where the real city has it. Landmarks floating as separate islands in a sea look wrong and were rejected for Dubai.
5. **Read `references/city-file.md`**, then skim `assets/cities/dubai.js` (complete) and `assets/cities/tokyo-sketch.js` (short) for technique. Write `<city>.js` and `<city>.page.json` in your working folder.
6. **Build and look.**
   ```bash
   npm i three@0.170.0 @fontsource/<title-font> @fontsource/<body-font>   # fonts only for true previews
   python3 <skill>/scripts/build.py <city>.js <city>.page.json out/<city>
   node <skill>/scripts/shots.mjs out/<city> shots                 # opening, every stop awake, ending
   node <skill>/scripts/shots.mjs out/<city> shots --only 0a,3a,fly2,fly5   # asleep, mid-flight
   node <skill>/scripts/shots.mjs out/<city> shots-phone --size 390x844
   node <skill>/scripts/paths.mjs out/<city>                       # must print "clear" for every leg
   ```
   View the pictures (tile them with ffmpeg into one sheet). Expect two or three rounds; the first is never right. Fix using the table in the reference.
7. **Publish** all files in `out/<city>` as one artifact (index.html is the entry), with `capabilities: {"downloads": {}}` so the postcard's Save button works. If artifacts are not available, send the folder as a zip and say it needs a web server and an internet connection.
8. **Tell the user** the idea in one sentence, that it opens in the browser with sound, and what is simplified. If you wrote a language you were not asked for, suggest a native reader checks it.

## Checklist before publishing

- A local would recognise the city between the landmarks too: its streets, density, building style and traffic.
- Each landmark is recognisable with the text covered. The tallest thing fits in frame, on a phone too.
- Waking a stop visibly changes the scene, in daylight as well as at night.
- The vessel is fully in frame at every stop and not on top of the subject.
- Text is legible over the picture; headlines under 7 words, body under 28.
- No errors printed by `shots.mjs`; every leg clear in `paths.mjs`.
- Every fact is in a listed source.

## Limits to be honest about

Models are stylised, made from code, not scans. Do not copy logos, mascots, characters or artworks; for lettering on a building, write your own words. It is a live page, not a video file: for an MP4, the user can screen-record film mode (about two minutes for eight stops).
