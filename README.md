# City Story 3D

**A Claude skill that turns a city's name into a 3D flight you can take in your browser.**

[![Moving preview of Dubai by Air Taxi: take-off, the highway, the Burj Al Arab and the Burj Khalifa show](images/preview.gif)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)

### [▶ Watch or fly: Dubai by Air Taxi](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)

Opens in your browser. Press **Watch as a film** to sit back for two minutes, or **Take off** to fly it yourself. Sound on.

Name a city and Claude researches it, finds a story that belongs to it, models its landmarks, writes the words and the music settings, checks its own pictures, and builds the page. You get:

- a flight over about eight places, changing from one time of day to another
- a connected city with streets, highways, traffic, metro and towers
- something to wake at every stop, and a postcard to sign at the end
- original music, made live in the browser
- a "watch as a film" mode that plays itself

## Gallery

| | |
|---|---|
| [![Take-off at sunrise](images/takeoff.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**Take-off at sunrise** | [![Dubai Creek](images/creek.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**Dubai Creek** |
| [![Al Fahidi](images/al-fahidi.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**Al Fahidi** | [![Dubai Frame](images/dubai-frame.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**Dubai Frame** |
| [![The highway](images/highway.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**The highway** | [![Museum of the Future](images/museum-of-the-future.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**Museum of the Future** |
| [![Burj Al Arab](images/burj-al-arab.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**Burj Al Arab** | [![Palm Jumeirah](images/palm-jumeirah.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**Palm Jumeirah** |
| [![Desert reserve](images/desert.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**Desert reserve** | [![Burj Khalifa](images/burj-khalifa.jpg)](https://claude.ai/artifact/RmAsuznRkh4DVyLRNCDwH5)<br>**Burj Khalifa** |

## Install

1. Download [`city-story-3d.zip`](city-story-3d.zip).
2. In Claude, open **Customize**, then **Skills**, choose **Add**, then **Upload skill**, and pick the file. Menu names can vary by app and plan, and code execution must be turned on.
3. In Claude Code, copy the `city-story-3d` folder into `~/.claude/skills/` instead.

As with any skill, look through the files before you install it.

## Use

> Make a 3D city story for Lisbon.

> Do one for Riyadh, from night to sunrise.

Then give honest feedback. The Dubai version became much better after "the boat flying looks odd" and "Dubai is a high-tech city". Expect a few rounds.

## What's inside

| Path | What it is |
|---|---|
| `city-story-3d/SKILL.md` | The instructions Claude follows |
| `city-story-3d/references/city-file.md` | How to write a city |
| `city-story-3d/assets/engine/` | The 3D engine: flight, sky, water, city, music, interface |
| `city-story-3d/assets/cities/` | Dubai in full, and a short Tokyo sketch |
| `city-story-3d/scripts/` | Build, screenshot and flight-path checks |

## Good to know

- Places are stylised models, not scans, and distances are not to scale.
- The air taxi is an original design, not a real maker's aircraft.
- It needs a browser with 3D graphics. It is a live page, not a video file; record the film mode if you need a video.
- Check the facts and any translation before you share a new city.

## Credits

Inspired by [Jad Hindy](https://jadhindy.com)'s [Eight Pearls](https://claude.ai/artifact/CsVtL68Hstpy57u6ZTKHBm), a 3D story of Qatar made with Claude. The engine and cities here were written separately, with Claude. 3D rendering uses [three.js](https://threejs.org) (MIT licence).

## License

[MIT](LICENSE). Use it, change it and share what you make. Please keep the copyright notice.
