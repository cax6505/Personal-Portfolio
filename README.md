# Charan Adithya, portfolio

One lake, one full day. Scrolling walks the camera around the water while the light goes from late afternoon to night to noon. Each project is a monument shaped by how that project works.

| Stop | Time | What you see | Why |
| --- | --- | --- | --- |
| Start | 5:10 pm | The name, standing in the lake | |
| DraftForge | 7:30 pm | A cricket ball under floodlights, ten bidders in orbit | Bids queue for a row lock, one lands at a time |
| ModelRoute | 2:00 am | A prism splitting one beam into three | One prompt in, three providers out |
| Predictive Sales | 6:10 am | A forest where 3 leaves in 100 are gold | A random forest looking for a 3% class |
| SaveSpace | 11:00 am | A disk made of blocks | Blocks move when the allocation strategy changes |
| Toolkit | 6:50 pm | Paper lanterns with a skill on each | |
| About | 5:30 am | Fog and a paper boat | |
| Contact | 8:00 am | The boat carries your message | It sails when the form sends |

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

The contact form needs `WEB3FORMS_ACCESS_KEY` in `.env.local` (see `.env.example`).

## Where things are

- `src/lib/portfolio-data.ts`: résumé facts, skills and contact details.
- `src/lib/case-studies.ts`: project copy, figures, links and page colours.
- `src/lib/stops.ts`: the order, times and interface colours of the eight stops.
- `src/app/projects/*/page.mdx`: the case studies.
- `src/components/demos`: the interactive demo inside each case study.
- `src/world`: the 3D scene, written in three.js with custom shaders.
  - `engine.ts`: camera, scroll, post-processing and automatic resolution.
  - `looks.ts`: the light, fog and colour of each time of day.
  - `environment.ts`: sky, water, mountains, reeds and mist.
  - `monuments.ts`: the ball, prism, forest, disk, lanterns and boat.
  - `letters.ts`, `letterforms.json`: the 3D titles.

There are no model or texture files. Everything is generated in code.

### Changing a title

`letterforms.json` only holds the glyphs used by the current titles. A title with a new letter needs its outline added there, in the same format, from Roboto Serif Extra Condensed.

## Fallbacks

- Without WebGL, titles become normal text over a painted sky.
- With reduced motion switched on, the camera cuts between stops and effects slow down.
- On slower machines, the resolution drops until the frame rate holds.

Fonts are Roboto Serif and Instrument Sans, both under the SIL Open Font License (`src/fonts`).
