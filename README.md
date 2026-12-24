# The human body

An interactive 3D woman and man, in Hebrew and English. Peel away skin, muscles, vessels, organs and bones, click any of 102 parts to read about it, pull a body apart, search by name or topic, watch a baby grow from one cell to birth with its organs appearing one by one, match the heart to your own pulse, and look around in 20 places inside.

It is a static site with no build step and no accounts. It installs as an app and works offline after the first full load.

## Run it

```
python3 -m http.server 8765
```

Then open http://localhost:8765/.

## Where things are

| File | What it holds |
| --- | --- |
| `data.js` | All text about parts, systems, growth and comparisons, as `[English, Hebrew]` pairs |
| `app.js`, `style.css` | Interface |
| `scene.js` | The two bodies: look, layers, pulling apart, picking, camera, heartbeat |
| `inside.js`, `inside-data.js`, `inside-ui.js`, `plan.js` | The tour inside: the 20 places (built in code), their texts, the interface over them, and the body plan |
| `baby.js` | The growing baby: the first cells, drawn in code, then the model blended between 13 ages, with the sac, cord and placenta. When each organ begins is in `BORN` in `data.js` |
| `search.js` | Search over parts, places, systems and growth, with the extra words each part answers to (`ALSO`) |
| `models/` | The bodies, full (`hd`) and light (`lite`), and the baby |
| `manifest.webmanifest`, `sw.js`, `pwa.js` | Install and offline support |
| `tools/` | The scripts that made the models from the original data |

## Changing it

- Edits to text and code appear on the next visit after a push.
- After replacing a model, raise `LARGE_VERSION` in `sw.js` and update its size in `SIZES` in `app.js`.
- A new code file also needs a line in `CORE` in `sw.js`, or it will be missing offline.
- Keep `id` in `manifest.webmanifest` as it is, so installed copies stay the same app.
- Turn on the commit check once per clone: `git config core.hooksPath .githooks`.

## How exact it is

- Skin and organs come from the Human Reference Atlas, which was made from scans of one woman and one man. Their height and build are their own, not an average.
- That atlas has no full skeleton or muscles. Those come from Z-Anatomy, a single male atlas, and were re-posed and reshaped to fit each body: matched to the spine, hips, legs, lungs, eyes and teeth of the scans, and kept under the skin. They are close but not exact, above all in the woman.
- The food pipe was drawn for this app along the front of the spine.
- The baby is a simplified model built for this app, not a scan. Its organs are the adult ones reshaped to fit, some small ones are left out, and the first weeks are drawn far larger than life. Lengths and weights in the text are averages.
- The places inside are simplified, and their sizes are not to scale with each other.
- For learning only. It is not medical advice.

## Making the models again

1. Download `3d-vh-f-united.glb` and `3d-vh-m-united.glb` (version 1.10) from the [Human Reference Atlas](https://humanatlas.io/3d-reference-library), and `Z-Anatomy.zip` from [Z-Anatomy](https://github.com/Z-Anatomy/The-blend).
2. In `tools/`, make a folder called `raw` and run scripts 1 to 6 in order. Each one says at the top how to use it.

## Credits and licences

- Skin and organs: 3D Reference Organs, [HuBMAP Human Reference Atlas](https://humanatlas.io), v1.10, by Kristen Browne and others, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Based on the Visible Human Project of the U.S. National Library of Medicine. The brain is from the Allen Institute.
- Bones, muscles, vessels, nerves and some small organs: [Z-Anatomy](https://www.z-anatomy.com) by Gauthier Kervyn and Marcin Zielinski, based on BodyParts3D, © The Database Center for Life Science, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Changes: re-posed, reshaped, grouped, recoloured, simplified and converted. The files in `models/` are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [three.js](https://threejs.org) and meshoptimizer, MIT License. IBM Plex Sans Hebrew, SIL Open Font License.
