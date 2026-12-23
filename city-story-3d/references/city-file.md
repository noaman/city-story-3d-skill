# Writing a city file

## Shape

Optional motion settings: `heading` (default resting direction for all stops), `pitch` (0 to 1, how much the nose follows climbs; .2 for aircraft that lift level), `chase: {back, up, ahead, side}` for the flight camera, and in `opening`: `landed: true` for a still start with a vertical take-off, `build(k)` for a pad, nest or pier under the vessel.

```js
export default {
  id: 'lisbon',
  paper: '#f6ead6', ink: '#3a2417',          // postcard strip
  tint: { color: '#8899aa', amount: .15 },   // optional: pull the whole sky toward a colour (fog, monsoon, winter)
  music: { root: 50, scale: [0,2,3,5,7,8,10], bpm: 88, drum: 'walk', lead: .5, decay: 2, seed: 7 },
  opening: { hour: 5.5, y: 2.2, heading: 2.35, view: { az: .75, el: .07, r: 38, y: 8.5 } },
  end: { r: 50, y: 12 },                     // last close-up: vessel in front of the final stop
  vessel, world, sources: [['Name', 'https://...']],
  text: { en: { language, title, sub, intro, start, end, endp, cardline } },  // first language is the default
  stops: [ { id, local, localLang, hour, sunAz, build, view, vessel, vesselY, heading, lift, shadow, hold, thread, text } ],
};
```

A second language is another key in `text` and in each stop's `text`; also translate the interface keys at the top of `engine.js` (`UI`). ar, he, fa and ur switch to right-to-left.

**Stop fields.** `hour` 4.6 to 23, sets sky, sun, fog, stars. `view`: `az` camera compass angle (0 = camera on +z looking to -z), `el` height angle (.1 low, .7 aerial), `r` distance, `y`/`x`/`z` the point looked at, `sway`, `floor` lowest camera height. `vessel: [right, up, toward camera]` as shares of `r`; start at `[.15, 0, .42]`. `lift`: extra flight height leaving and arriving, for tall surroundings or dunes. `sunAz`: sun angle relative to `az`; about 3 is behind the subject (silhouette), about .8 lights its front. Default: behind it at sunrise and sunset, front-lit by day. `at: [x, 0, z]` fixes a stop's position (with `world`, use `[i * 640, 0, 0]` so you know where everything is). `water: false` skips the water drawing at stops with none in view; it nearly halves the work. `thread: {color, ink, pattern}`: patterns are waves towers frames script sails fronds dunes bursts diamonds scales steps dots petals, or your own `(ctx,w,h)=>{}`.
Text per stop: `place, head, body, act` (button), then after waking `head2` (optional) and `after`.

**Layout.** Stops sit 640 apart along +x, and the vessel flies left to right in front of them. So keep the subject near the origin, put background skylines at -z (`arc` between -2.9 and -.25), and keep z > 40 free of anything tall. Sea is at y = 0 and city ground at y = 1.5. Use `island` only for real islands, or laid on the ground as a lawn or beach.
**Scale.** Not true scale. Size each subject to fill the frame: 90 to 170 units tall for a tower, 30 to 60 for a temple, houses 6 to 10. A person is about 2.

## world(k, { stops, start }) returns a group with .tick(t, camera): the connected city

Always visible, in world coordinates, running under every flight. See `dubai.js` for a full example.

- `k.cityGround({ bounds: [x0,x1,z0,z1], water: [outlines], zones: [[x,z,radius,kind]], block, road, paving, asphalt })`: land with a street grid, small traffic and street light. `k.basin(x0,x1,z0,z1,r)` makes a water outline: a river, bay, harbour or lake. Zone kinds (no streets inside): 1 sand, 2 park, 3 plaza; list large ones first, at most 12.
- `k.highway([[x,y,z],...], { lanes, cars, metro, metroSide, stations: [x,...], taxi })`: lanes, lights, palms, moving cars, piers where y > 4 (use that for bridges), and a rail line. `.near(x,z)` gives the distance, so buildings can avoid it. `metro: false` where there is none; `taxi: false` drops the cream and red cars.
- `k.cityBlocks({ x, z, height: (x,z,random) => h, seed })`: fills the grid with sleek towers; return 0 to leave a plot open. `k.towers([{x,z,w,d,h,shape}])` places them by hand (0 rounded, 1 tapering, 2 twisting, 3 round, 4 blade, 5 bullet).

These towers suit Gulf, East Asian and other new skylines. For an older city, build its own housing in bulk with `k.boxes` and roofs with `k.copies` (terraces, mansard roofs, tiled courtyards, brick) at its real height, and set `paving` and `block` to match.
Keep z > -60 low (under 10) so flights and cameras stay clear, keep tall buildings behind, and leave a clearing around each landmark. Split buildings into groups per 640 units and hide the far ones in `.tick`.

## build(k) returns { group, update(t, w, dt, night) }

`w` runs 0 to 1 as the stop wakes. Everything that wakes reads `w`. Let boats, trains and birds move with `t` always.

| Need | Use |
|---|---|
| Boxes in bulk, any repeated part | `k.boxes(items, mat)`, `k.copies(geo, mat, items)`; items `{x,y,z,sx,sy,sz,r,color}` |
| Lit facade | `k.windows({wall, glass, w, h, lit, polar})`; set `.boost.value` and `.show.value` from `w` |
| Curved or odd buildings | `k.surface((u,v)=>[x,y,z], nu, nv, mat)`: the best tool here. Sails, shells, domes, twisted towers, flared roofs |
| Towers with a profile | `k.lathe([[radius,y],...], mat)` |
| Flat shape with holes | `k.extrude(points, depth, mat, {holes})` |
| Lattice, cables, arches | `k.tube(points, radius, mat)` |
| Land | `k.island(r or [rx,rz], {color,h})`, `k.terrain(size, seg, (x,z)=>y, {color, high, range})` |
| Background | `k.skyline({n, r, arc, h, w, seed})`, `k.palms(at)`, `k.trees(at, {leaf})`, `k.birds()` (call `.tick(t)`) |
| Light | `k.lamps(at, {color, size, day})`, `k.streams(paths, {color,width,speed})`; set `.on.value` |
| Air | `k.drift({n, r, h, fall})` for lanterns, petals, snow, rain; `k.fountain(jets)`; `k.fireworks()` |
| Painted surface | `k.canvasTexture(w, h, ctx=>..., {repeat})` with `k.mat('#fff', {map, metal, rough, glow, glowI, glowMap})` |
| Repeatable randomness | `k.rng(seed)`, `k.noise2(x, y)` |

In daylight, light barely shows. Wake daytime stops with motion (boats set off, sails rise, wind ribbons, crowds cross), and give lamps `day: 1`.
Aim for under 250 separate meshes per stop; use `boxes`/`copies` for the rest.

## vessel(k, { weave, N }) returns { group, collect(i, thread), reset(), update(t, dt, speed) }

Front points to +z, about 12 to 18 units long. It must visibly change at each stop: paint a canvas texture with `weave`, light a lantern, add a flag, grow a tail. Give it some glow so it reads at night. `speed` is 0 at rest and 1 mid-flight.

## between(k, i) (only without a world) returns a group shown during the flight to stop i

Keep it at z < -120 or low on the water, so it never blocks the path. Set `group.userData.tick = t => {}` for motion.

## Music

`drum`: maqsum, walk, heart, taiko, samba, waltz, none, or 16 characters of `D T k .`. Choose a scale that belongs to the place without pastiche: major pentatonic [0,2,4,7,9], in-scale [0,1,5,7,8], hijaz [0,1,4,5,7,8,10], dorian [0,2,3,5,7,9,10], mixolydian [0,2,4,5,7,9,10]. `lead` 0 soft to 1 bright.

## page.json

`title, description, search` (2 to 4 plain sentences), `fontsUrl` (Google Fonts css2), `titleFont, bodyFont, accent, onAccent, ground`. Pick a title face with the city's character, and check it covers every script you use.

## Fixing what you see

| You see | Do |
|---|---|
| Tower cut off at the top | raise `view.y` or `view.r` |
| Subject is a dark shape | `sunAz: .8`, or an earlier/later `hour` |
| Night windows too busy | `lit: .25`; bigger distance needs a smaller share |
| Washed-out glow | lower `glowI`, `.show` or lamp `size` |
| Vessel cropped or covering the subject | change `vessel`; smaller third number moves it further away |
| "CLOSE" from paths.mjs | add `lift` to that stop or the one before, or clear the foreground |
| Scene looks like a toy | add ground detail, trees, small houses, and something moving at human scale |
