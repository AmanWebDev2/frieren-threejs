# The Woodland House

An interactive Three.js reconstruction of the supplied woodland-cottage illustration. The attached portrait image was interpreted in its upright landscape orientation.

The cottage, timber framing, pitched slate roof, leaded windows, ladder, chimney, barrel, and foundation are modeled as geometry. The nearby trees have tapered trunks, root flares and layers of painted foliage. Three near firs carry modeled trunks and radial, painted needle boughs. Distant fir silhouettes establish the depth of the forest. Patches of bluebells, oxeye daisies and pink flower sprays rise through instanced grass around the path.

The scene uses warm directional light, cool ambient fill, shadow maps, atmospheric perspective, drifting cloud colour, pollen and chimney smoke. The three camera paths show the clearing, garden, and doorstep.

## Run

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Use `npm run build` and `npm run preview` for a production build.

- Drag to orbit the cottage; scroll or pinch to zoom.
- Select a camera view to return to cinematic movement.
- **Space** pauses animation, **H** hides the interface, and **F** enters fullscreen.
- The sound button enables a locally synthesized forest breeze.
- The camera button saves a PNG without interface overlays.
- Reduced-motion preferences start the scene paused.

The active scene loads painted albedos and plant cutouts from `public/paint/`. The textures were generated for this project with ImageGen. The ground wash and window reflections are created locally. The previous realistic asset set is retained for the saved earlier versions.

## Visual verification

With Google Chrome installed and a development server running, `npm run verify` checks all camera views, pause/resume, manual orbit and reset, interface controls, sound toggling, PNG downloads, adjacent motion frames, deterministic seeking, and portrait/landscape layouts. Screenshots and a report are saved in `artifacts/`.

To check the production server after starting `npm run preview`:

```sh
SCENE_URL=http://localhost:4173/ npm run verify
```

For deterministic frame inspection, use `window.__seek(seconds)` or `window.__step(seconds)` in the browser console. `window.__scene` exposes the scene, camera, controls, and renderer.

The previous mountain observatory has been preserved in `versions/observatory-final/`. Iteration snapshots are kept locally in `versions/` and excluded from git.

Made using the [Three.js Cinematic Scenes skill by Michael Heina](https://github.com/michaelheina/threejs-cinematic-skill-for-agents).

## Scene 02 — Beyond the Mountains

Open `/mountains.html` or follow **Beyond the Mountains** from the cottage. The three cameras follow the footpath, look out over the river from beneath an oak, and look down on the limestone trail at the high pass. Drag to orbit and scroll or pinch to zoom. Select **Walk** to explore at eye level. Use WASD or the arrow keys to walk, drag to look, and press Escape to return to orbit. Touch screens have a directional pad. Space pauses the wind, clouds and cinematic movement.

The mountain chapter lives in `src/mountains/`. A seeded heightmap drives the terrain tiles, trail, vegetation placement and walking elevation. The generated painted terrain and sky textures are in `public/alpine/`. With the production preview running, use `node tools/verify-mountains.mjs` for desktop and touch controls. To capture all three cameras and measure rendering performance, run:

```sh
SCENE_URL=http://localhost:4173/mountains.html node tools/art-review.mjs artifacts/mountains/final
```
