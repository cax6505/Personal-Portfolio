# Charan Adithya, portfolio

A walk through eleven 3D scenes. It starts and ends at a lake, and each project in between has a place of its own, built around what the project does.

| Stop | What you see | Why |
| --- | --- | --- |
| Start | The name, standing in a lake | |
| DraftForge | A cricket stadium at night, with the app on the big screen | It's an IPL auction. Send ten bids and one wins |
| ModelRoute | A server room with a router in the middle | Prompts go to whichever provider is up |
| HalfSpace | A tactics board | It turns a question into a passage of play |
| Malaria Cells | Stained blood cells over a glass slide | The model classifies them, with real test scores |
| Predictive Sales | A warehouse of 100 parcels | About three customers in a hundred come back |
| SaveSpace | An open hard drive made of blocks | Blocks move when the allocation strategy changes |
| More work | A gallery with five framed projects | Point at a project to light its frame |
| Toolkit | Paper lanterns with a skill on each | |
| About | Fog over the lake | |
| Contact | A paper boat | It sails when the form sends |

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

The contact form needs `WEB3FORMS_ACCESS_KEY` in `.env.local` (see `.env.example`).

## Where things are

- `src/lib/portfolio-data.ts`: résumé facts, skills and contact details.
- `src/lib/case-studies.ts`: project copy, figures, links and page colours, plus the five projects in More work.
- `src/lib/stops.ts`: the order and interface colours of the eleven stops.
- `src/app/projects/*/page.mdx`: the case studies.
- `src/components/demos`: the interactive demo inside each case study.
- `src/world`: the 3D scene, written in three.js with custom shaders.
  - `engine.ts`: camera, scroll, post-processing and automatic resolution.
  - `sets/`: one file per project scene, plus the gallery.
  - `kit.ts`: shared lighting, reflections, screens and texture loading.
  - `looks.ts`: the light, fog and colour of each lake scene.
  - `environment.ts`: sky, water, mountains, reeds and mist.
  - `monuments.ts`: the lanterns and the boat.
  - `letters.ts`, `letterforms.json`: the 3D titles.

There are no 3D model files. Shapes are built in code. `public/tex` holds surface textures and `public/work` holds the project screenshots.

### Changing a title

`letterforms.json` only holds the glyphs used by the current titles. A title with a new letter needs its outline added there, in the same format, from Roboto Serif Extra Condensed.

## Fallbacks

- Without WebGL, titles become normal text over a painted sky.
- With reduced motion switched on, the camera cuts between stops, ignores the pointer, and effects slow down.
- On slower machines, the resolution drops until the frame rate holds.

Fonts are Roboto Serif and Instrument Sans, both under the SIL Open Font License (`src/fonts`). Textures are from [Poly Haven](https://polyhaven.com), released under CC0.
