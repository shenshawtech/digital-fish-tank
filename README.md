# Digital fish tank

A relaxing 3D fish tank for your browser. Choose from 25 common aquarium fish and watch them wander, shoal, rest, sift the sand and beg for food among swaying plants, driftwood, bubbles and light rays.

**[Watch the tank](https://shenshawtech.github.io/digital-fish-tank/)**

## Run your own copy

[Download the code](https://github.com/shenshawtech/digital-fish-tank/archive/HEAD.zip), unzip it and open `index.html`. There is nothing to install and no build step, and it works offline.

## Things to do

- **Pick your fish:** open **Fish** and choose how many of each kind, up to 60 in all.
- **Choose how they swim:** in **Fish**, set how far apart they keep and pick a pattern: Lazy Sunday, Zoomies, Synchronized swimming, Conga line, Follow the leader, Rush hour or Shark! Then add a few troublemakers: wild swimmers that dart and loop, and jumpers that leap out of the tank and splash back in, or misjudge it and bonk into the border.
- **Set up the tank:** open **Tank** for plants, rocks (including glass ones in any color), driftwood, a bonsai tree, ornaments and the floor.
- **Pick a border:** at the top of **Tank**, from black acrylic, wood or silver to steampunk, an old TV, an arcade cabinet, a pinball machine, a submarine, a washing machine and more. Many have something to click: try the TV's channel knob, the washer's dial or the Windows 95 close button (you were warned). A slider under the borders sets how long those error windows stay.
- **Play pinball with the fish:** pick the **Pinball** border, hold the plunger at the lower right and let go. Flip with the left and right arrow keys, or click or tap either side of the water. Light up G-A-R-Y for a bonus, and nudge the machine with the up arrow or by clicking its sign, but not too often. Only a fish's pride gets hurt, and the tank goes quiet again when the game is over.
- **Leave a sticky note:** press **Add sticky** and write something. Drag it anywhere on the glass or the border, click it to change the words, and peel it off with the X. Only you see your notes: they stay in your browser.
- **Feed the fish:** click or tap the water where you want the food to land.
- **Say hello:** hold the pointer still over the water and the curious ones come to look.
- **Change the light:** day, dusk or night.
- **Go old school:** see the same tank drawn in glowing punctuation marks. Day, dusk and night become blue, amber and green screens, and the sounds turn into an old game console's.
- **Turn on sound:** open **Sound** and mix the pump hum, bubbles, trickling water, splashes, bonks, feeding, gravel, night crickets and rain. Several borders have sounds of their own, with one switch for all of them.
- **Full screen:** the controls fade away when you stop moving the pointer.

- **See what you use most:** open **Tank** and scroll to **Usage log** at the end. It counts the borders, fish, sounds and other things you pick. The log stays in your browser.

Your choices are remembered in your browser.

## How it works

Everything is made in code with [Three.js](https://threejs.org): no 3D models or sound files. The only pictures are the photos in the fish picker.

| File | What it does |
| --- | --- |
| `src/util.js` | Shared helpers, the shape of the sand, and the shader patch that puts every material "underwater" |
| `src/usage.js` | The usage log and the anonymous visitor counts |
| `src/borders.js` | The borders. To add one, describe it in the list at the end |
| `src/frame.js` | Fits the water inside the border, and paints and moves it |
| `src/antics.js` | What the borders do when you click them |
| `src/pinball.js` | The pinball border's game: bumpers, flippers, score and what the display says |
| `src/water.js` | Backdrop, surface, light rays, rippling light, floating specks |
| `src/scape.js` | Sand, pebbles, rocks, driftwood |
| `src/plants.js` | The plants and how they sway |
| `src/bubbles.js` | Air stones and bubbles |
| `src/ornaments.js` | Castle, treasure chest and clay urns |
| `src/decor.js` | The list of tank contents, and swapping them |
| `src/species.js` | The 25 kinds of fish: looks and habits |
| `src/fish.js` | Fish bodies, fins, skin patterns and swimming motion |
| `src/swim.js` | Swimming styles (wild swimmers, jumpers) and splashes. To add a style, describe it in the list at the top |
| `src/patterns.js` | Swim patterns for the whole tank, from Lazy Sunday to Shark! To add one, describe it in the list |
| `src/behavior.js` | Moods, company, hunger, curiosity and food |
| `src/oldschool.js` | The old school view, drawn with punctuation marks |
| `src/sound.js` | The sounds of the tank. To add one, describe it in the list at the top |
| `src/bordersounds.js` | The sounds that come with a border |
| `src/panels.js`, `src/photos.js` | The Fish, Tank and Sound panels, and photo credits |
| `src/stickies.js` | The sticky notes. The one a first visit starts with is at the top |
| `src/main.js` | Camera, lights, time of day, controls and the frame loop |

To add a kind of fish, describe it in `src/species.js`. The top of that file explains every setting. A photo is optional: put it in `photos/` and add its credit to `src/photos.js`.

## Anonymous visitor counts

To see which borders, fish and sounds people enjoy, the public site can count what gets picked, using [GoatCounter](https://www.goatcounter.com). It counts choices, not people: it sets no cookies, and nothing you write on a sticky note is ever sent. GoatCounter also tallies visitors' browsers, countries and languages, and [doesn't store IP addresses](https://www.goatcounter.com/help/privacy).

This is separate from the usage log, which never leaves your browser. Downloaded copies and copies on other sites send nothing. The setting is at the top of `src/usage.js`, and counting is off while it is empty.

## License and credits

The code is under the [MIT license](LICENSE). The photos in `photos/` are not: each keeps its own license.

The fish photos were shared by iNaturalist users under Creative Commons licenses. See [photos/CREDITS.md](photos/CREDITS.md); keep those credits if you reuse the photos.

The handwriting on the sticky notes is Gochi Hand by Juan Pablo del Peral (SIL Open Font License, see `fonts/GOCHI-HAND-LICENSE.txt`).

`vendor/three.global.js` is Three.js 0.188.0 (MIT license, see `vendor/THREE-LICENSE.txt`), bundled as a plain script so the page can be opened straight from disk.
