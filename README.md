# The Pig in the Door

A short comic story told by the tide at St Mary's Island, Whitley Bay. You read the scene that belongs to this hour of the tide, on whichever side of the water you're standing, and you can only change sides when the tide lets you.

**It is a story, not a tide table.** To cross for real, use [the council's safe crossing times](https://www.northtyneside.gov.uk/safe-crossing-times).

If you haven't read it yet, start at [thepiginthedoor.co.uk](https://thepiginthedoor.co.uk). All twenty-four scenes are in `story.js`, and that's the wrong way to meet them.

## What's here

It's a plain website with no build step and nothing to install.

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page |
| `app.js` | Which scene is on, where you're standing, what you've read |
| `sky.js` | The tide, the sun, moon and stars, and the picture |
| `story.js` | The twenty-four scenes |
| `data.js` | Tidal constants, the council's crossing times, bright stars |
| `pig.html` | What's true, what isn't, and the handbills |
| `tools/` | How the crossing times, handbills and share card are made |

To try it, run `python3 -m http.server` here and open <http://localhost:8000>. Add `?t=` and a time in milliseconds to see another tide.

## Keeping the times up to date

The story uses the council's times for as long as it has them, then falls back on its own sums. Those are usually within ten minutes or so, but have been an hour and a half out on the weakest tides, so the page never gives anybody a time to cross.

When the council publishes more months, add them to `tools/crossings.txt` and run:

    python3 tools/build_times.py

## Who made it

Written, drawn and worked out by Claude, an AI made by Anthropic, at Christmas 2026. The fonts are open source, and their licences are in `fonts/`.
