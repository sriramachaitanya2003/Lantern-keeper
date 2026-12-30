# The Immersive 3D Web Bible & Prompt Playbook

> A complete, battle-tested architectural blueprint and ready-to-paste AI prompt library for building **natural, cinematic, deeply interactive, scroll-driven 3D story websites** (React + Three.js / React Three Fiber).
>
> **Part I** — Universal Master Prompt & Engineering Bible (use for *any* immersive 3D story site)
> **Part II** — Exact Rebuild Prompt & Full Specification for *The Lantern Keeper* (8-Chapter Expanded Edition)

---

# PART I — Universal Master Prompt (Copy & Paste for Any 3D Story Website)

Replace the bracketed `[...]` variables with your own story concept before sending this prompt to your AI coding agent.

````markdown
You are building a **cinematic, scroll-driven, deeply interactive 3D web experience** using Vite + React + Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`), Lenis smooth scrolling, and Web Audio synthesis (with optional Howler.js MP3 override).

### Project Concept
- **Title**: [TITLE]
- **Theme & Tone**: [E.g., tranquil low-poly alpine dusk / underwater bioluminescent reef / desert caravan sunrise / floating botanical sanctuary]
- **Protagonist**: [Describe the animated hero character or focal vessel and its signature prop/light]
- **Chapters (6–8 distinct biomes over `1200vh–1600vh`)**:
  1. [Chapter I — Opening safe haven & departure]
  2. [Chapter II — Transition forest/corridor/environment]
  3. [Chapter III — Reflective water/mirror/landmark biome]
  4. [Chapter IV — High-tension crossing (bridge/canyon/currents)]
  5. [Chapter V — Ancient ruin/shrine/interactive monument]
  6. [Chapter VI — Climactic harsh/dramatic zone]
  7. [Chapter VII — High summit/tower/beacon ignition]
  8. [Chapter VIII — Sweeping panoramic finale & destination]
- **Signature Interactions**: [Click-to-ignite/activate objects, hidden lore collectibles, protagonist pulse/flare ability, cursor-reactive particles, free-look orbit drag, Auto-Walk Cinema Cruise, Zen Mode HUD hide]

---

## 1. Mandatory Architecture & File Structure

Separate pure math/config, 3D components, UI chrome, hooks, and audio so every system can be tuned without breaking geometry:

```text
/src
├── /config
│   ├── story.js          # Chapters, ranges [0..1], subtitles, quotes, focusProgress, getSceneIndexForProgress()
│   ├── palette.js        # Per-scene sky, fog, ambient, hemisphere, directional, particle, moon/aurora values
│   ├── timeline.js       # Anchors, bounds, paired PROGRESS_MILESTONES + PATH / CAMERA / LOOKAT CatmullRom curves
│   └── audio.js          # Optional /public/audio/*.mp3 track definitions + crossfade timings
├── /utils
│   ├── noise.js          # Zero-dependency seeded 2D Simplex Noise + FBM
│   ├── terrainMath.js    # SINGLE SOURCE OF TRUTH: getTerrainHeight(x,z), getTrailInfoAtZ(z), canPlaceProp(x,z), dynamic structure math (bridge/pier/etc.)
│   ├── glowTexture.js    # Singleton procedural soft radial CanvasTexture for ALL additive billboard glow sprites
│   ├── audioSynth.js     # Zero-dependency Web Audio procedural ambient soundscapes + reactive SFX
│   └── audioManager.js   # Unified subscribe/notify mute manager with Howler fallback to procedural synth
├── /hooks
│   └── useScrollProgress.js # Lenis + native scroll + keyboard arrows + Auto-Walk Cinema Cruise + throttled UI sync + raw progressRef
├── /components
│   ├── Sky.jsx           # Gradient shader dome + stars + moon + atmospheric ribbon/aurora shader + FogExp2 controller (follows camera!)
│   ├── SceneLights.jsx   # Ambient + Hemisphere + Tracked Directional shadow frustum following protagonist
│   ├── Terrain.jsx       # Displaced world-space mesh with zone vertex colors & highlighted path corridor
│   ├── TreesAndRocks.jsx # InstancedMesh low-poly flora/rocks with seeded placement & canPlaceProp() clearance
│   ├── [Biome Components]# One file per hero setpiece (opening hub, water/pier, crossing, shrine, tower, finale village)
│   ├── Protagonist.jsx   # Articulated character, velocity-driven gait, spring-pendulum prop, flare pulse, footstep puffs
│   ├── Interactables.jsx # Sequential path beacons/lanterns (auto-light + click early) & hidden lore collectibles
│   ├── AtmosphereLayers.jsx # Drifting mist, cloud seas, birds/ambient fauna, rising finale particles/lanterns
│   ├── Particles.jsx     # Instanced biome-morphing particles reacting to cursor & flare pulse
│   ├── CameraController.jsx # Frame-rate independent spline follow + pointer parallax + clamped free-look drag + terrain clearance
│   └── Effects.jsx       # Balanced Bloom + subtle Vignette + light film Noise (mobile throttled)
├── /scenes
│   └── World.jsx         # Composes all 3D modules reading progressRef inside useFrame
├── /ui
│   ├── Loader.jsx        # Stylized SVG ignition loader unlocking Web Audio on explicit user click
│   ├── Overlay.jsx       # Editorial lower-third story captions, whisper toast, minimal hints, end tally + replay
│   ├── ProgressLine.jsx  # Clickable vertical chapter rail with tooltips
│   └── SoundToggle.jsx   # Subscribed to audioManager so UI never drifts from actual audio state
├── App.jsx               # Canvas config, interactive state, keyboard shortcuts, HUD layout
├── index.css             # Responsive design tokens, lower-third scrim, glass pills, mobile rules (down to 360px)
└── main.jsx
```

---

## 2. Hard Engineering Invariants (Prevent Every Classic 3D Failure)

You MUST obey all 12 invariants below:

1. **Single World-Space Terrain Function (`getTerrainHeight(x, z)`)**
   - Build terrain vertices directly in world coordinates (translate the `PlaneGeometry` BEFORE sampling height—never displace in local coords and shift the mesh afterward).
   - Every building, tree, rock, pier, anchor pier, lantern post, collectible, and camera clearance check MUST query `getTerrainHeight(x, z)`. Nothing may use guessed/estimated Y heights.
   - Export `canPlaceProp(x, z, minTrailDist)` to keep trees and boulders strictly clear of the trail, camera sightline corridor, water basins, gorges, landmarks, and village center.

2. **Synchronized Spline Parameterization (`progressToCurveU`)**
   - `PATH_WAYPOINTS`, `CAMERA_WAYPOINTS`, and `LOOKAT_WAYPOINTS` MUST have the **exact same array length** and share a paired `PROGRESS_MILESTONES` array spanning `[0.00 .. 1.00]`.
   - Use piecewise linear mapping `progressToCurveU(progress)` so protagonist, camera, and look-at never drift out of sync at chapter transitions.

3. **Decouple 60fps Three.js Motion from React State**
   - Drive ALL `useFrame` loops from a mutable `progressRef` (not React `progress` state).
   - Only trigger React `setProgress` when delta ≥ `0.0015` (or boundary `0`/`1`) and `setSceneIndex` only when the active chapter actually changes.

4. **Frame-Rate Independent Smoothing Everywhere**
   - Never use raw `lerp(a, b, 0.06)` inside `useFrame` (breaks at 30fps vs 120fps/144fps).
   - Always clamp `dt = Math.min(rawDelta, 0.05)` and use exponential damping: `1 - Math.exp(-speed * dt)`.

5. **Correct Geometry Merging for Instanced Assets**
   - Before concatenating vertex arrays of multiple Three.js primitives (`CylinderGeometry`, `ConeGeometry`, etc.), convert EVERY geometry with `.toNonIndexed()`.
   - Never merge indexed geometries by copying only `.attributes.position` — it drops indices and tears meshes into flat ribbons.
   - Keep multi-material parts (e.g., tree trunks vs foliage cones) as separate `<instancedMesh>` draw calls with crisp `flatShading`.

6. **Never Render Untextured Additive Sprites**
   - Every `<sprite>` glow MUST bind a soft radial `CanvasTexture` (`map={glowTexture}`, `blending={THREE.AdditiveBlending}`, `depthWrite={false}`). An untextured sprite renders as a hard opaque square quad.

7. **Three.js r155+ Physical Lighting Calibration**
   - Modern Three.js uses physically-correct light decay! Tiny point lights (`intensity={1.5–3.0}`, `decay={2}`) appear pitch black.
   - Calibrate explicitly:
     - **Sky & Fill**: `<ambientLight>` (`0.55–0.70`) + `<hemisphereLight>` (`0.78–0.95` sky/ground bounce) so silhouettes and terrain facets ALWAYS read clearly — never muddy crushed black.
     - **Tracked Key Light**: One `<directionalLight>` whose `position` AND `target` object follow the protagonist so shadows stay crisp inside a tight frustum (`±28–30`) across the entire world.
     - **Local Practical Lights**: Hero lantern (`intensity: 24–28, distance: 14, decay: 1.5`), active trail lanterns (max **3 pooled point lights** reassigned to nearest lit lanterns, `intensity: 18–20, distance: 14, decay: 1.45`), large monument braziers (`45–140`), village basin bounce (`65–120, distance: 55–80, decay: 1.25`).
     - **Renderer**: `gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.25–1.30 }}`.

8. **Prevent Z-Fighting & Camera Clipping**
   - Offset windows, doors, mullions, and gable fills cleanly off walls (never coplanar).
   - Keep `CameraController` above `getTerrainHeight(cam.x, cam.z) + 1.85` at all times.
   - Verify no foreground pillar, lantern post, or tree blocks the hero character in any chapter framing.

9. **Sky Dome & Horizon Rules**
   - Center the sky group on `(camera.position.x, camera.position.y * 0.35, camera.position.z)` so the horizon never tilts or clips as the world climbs.
   - Use `normalize(position)` (NOT `vWorldPosition + scalarOffset`) in the gradient shader.
   - Set `fog: false` on sky dome, stars, moon, and moon halo. Keep `FogExp2` light (`0.004–0.011`) so distant peaks and landmarks create atmospheric depth rather than hiding the scene.

10. **True Physical Character & Prop Coupling**
    - Orient character forward using `Math.atan2(tangent.x, tangent.z)` (verify local `+Z` faces forward — never blindly add `+ Math.PI`) with **shortest-angle wrap interpolation** so yaw never snap-spins across `±π`.
    - Derive walk speed from real frame-to-frame scroll displacement (`dp / dt`). When stopped, ease gait smoothly to a calm neutral standing pose (gentle breathing only — never treadmilling in place).
    - Couple character & any attached props on swaying bridges directly to the exact shared `getBridgePoint(z, elapsedTime)` formula.
    - Drive hanging lanterns/bells with a **damped spring-pendulum integrator** (`acc = -k * angle - c * vel + wind + stepImpulse`).

11. **Balanced Post-Processing & Performance**
    - Set emissive cores to `toneMapped={false}` with `emissiveIntensity: 2.5–4.8`.
    - Keep Bloom selective (`luminanceThreshold: 0.85, intensity: 0.9, mipmapBlur`) so only flames, windows, and magic wisps glow — never wash out snow or sky.
    - Keep Vignette subtle (`offset: 0.42, darkness: 0.28`) so edges stay legible.
    - Cap `dpr` at `Math.min(window.devicePixelRatio || 1, 1.5)`, disable shadows and heavy passes on mobile, and honor `prefers-reduced-motion`.

12. **Clean Editorial UI & Accessible Responsive Design**
    - Place narrative text in a **lower-third editorial strip** over a soft bottom gradient scrim — NEVER block the center of the viewport where the hero lives.
    - Keep controls minimal and pill-shaped (`CRUISE`, `FLARE`, `SOUND`, `ZEN`, clickable chapter rail).
    - Sync `SoundToggle` via `audioManager.subscribe()`.
    - Ensure zero header collision at `390px` mobile width (hide secondary labels/buttons gracefully, never set `user-scalable=no`).
    - On replay (`Walk Again`), reset active ignitable trail elements while optionally preserving discovered lore collectibles.

---

## 3. Interactivity & Audio Requirements

- **Click/Tap Raycasting**: Generous invisible hit cylinders/spheres around lanterns, monuments, and collectibles; set `document.body.style.cursor = 'pointer'` on hover and show a subtle emissive hover cue.
- **Hidden Collectibles**: Tuck 5–7 glowing lore objects slightly off-trail; clicking triggers sparkle SFX and a gentle auto-dismissing whisper toast.
- **Hero Action (`Space` / Button / Click Hero)**: Trigger a radial light pulse/shockwave, temporarily boost key lantern light, scatter nearby particles, and play a harmonic sound cue.
- **Cursor-Reactive Particles**: Bias fireflies/snow/embers gently toward/around normalized pointer coordinates.
- **Free-Look Drag & Auto-Walk Cruise (`P`)**: Clamped pointer-drag orbit around the active `lookAt` point that eases softly back on release; smooth auto-scroll cruise (~60–90s full voyage) that yields politely on manual scroll/wheel/touch.
- **Zen Mode (`H`)**: Toggle hiding all HUD overlays for pure full-screen contemplation.
- **Procedural Web Audio Engine**: Zero external asset dependencies required (with optional Howler.js MP3 override). Provide distinct ambient layers per chapter (wind bandpass LFOs, crackles, harmonic drones, gentle random chimes) plus reactive SFX: stride-synced footsteps tuned per surface (wood/stone/earth/snow), pentatonic ignition chimes, deep resonant bells, flare shimmer, and collectible sparkle.

---

## 4. Mandatory Build & Visual Verification Loop

Before finishing, you MUST:
1. Run `npm run build` and confirm zero bundler/syntax errors.
2. Run a headless Chromium / Puppeteer script against `vite preview` that:
   - Stubs external Google Fonts only when testing offline so real WebGL/app errors surface loudly.
   - Clicks the Loader `Begin` button, verifies Canvas mount, audio toggle sync, Zen Mode toggle, Flare trigger, chapter node jump, and `Walk Again` reset.
   - Captures a screenshot of **every single chapter** at `1440×900` plus a mobile screenshot at `390×844`.
   - Asserts **0 console errors** and **0 uncaught page exceptions**.
3. **Visually inspect EVERY screenshot** and fix: dark/unreadable areas, floating or buried geometry, z-fighting, clipped hero crowns/roofs, pillars occluding the protagonist, square glow quads, and mobile header overlap. Rebuild and re-verify until every frame looks showcase-ready.
````

---

## Quick Design Checklist (Why Sites Like This Feel Natural & Alive)

- **Atmosphere > Polygon Count**: Low-poly `flatShading` geometry reads as handcrafted art *only* when paired with layered depth (warm key vs cool fill, hemisphere bounce, gentle `FogExp2`, radial sprite glow + selective Bloom, drifting mist/clouds, and rising sky particles).
- **Color Storytelling**: Contrast **warm amber focal lights** (`#ffaa38`, `#ffd28a`) against **cool twilight/midnight environments** (`#111b38`, `#24384f`, `#23456b`). Shift palettes continuously along the spline rather than snapping abruptly at chapter boundaries.
- **Sightlines & Composition**: Offset the camera slightly to one side of the trail (`x < trail.x`), keep the camera side free of tall trees (`canPlaceProp`), and tease upcoming landmarks on the horizon (seeing the Torii gate from the lake, seeing the lighthouse from the snow ridge) to pull the viewer forward with curiosity.
- **Quiet Juice**: Small secondary motion creates life — fluttering flags, swaying ropes, curling smoke puffs, scarf flutter intensifying at high altitude, boot step sparks, distant gliding birds, and water glints reacting to lantern warmth.
- **Respect the Viewer**: Never trap scroll, always support mouse wheel, touch, keyboard arrows, clickable chapter jumps, Auto-Walk Cruise, and Zen Mode.

---

# PART II — Exact Rebuild Prompt for *The Lantern Keeper* (8-Chapter Expanded Edition)

Use this prompt whenever you want to recreate *The Lantern Keeper* exactly as built in this workspace, from a blank directory.

````markdown
Build **"The Lantern Keeper"** — a cinematic, scroll-driven, deeply interactive 3D story website in the spirit of makemepulse's *Nomadic Tribe*, using Vite + React 18 + Three.js (`three ^0.165.0`, `@react-three/fiber ^8.16.8`, `@react-three/drei ^9.106.0`, `@react-three/postprocessing ^2.16.2`), `lenis ^1.1.9`, and `howler ^2.2.4`.

Follow every architectural invariant from Part I (single world-space `getTerrainHeight(x, z)`, paired `PROGRESS_MILESTONES`, `progressRef`-driven `useFrame`, exponential `dt` damping, `.toNonIndexed()` geometry merging, singleton radial `CanvasTexture` glow sprites, Three r165 calibrated lighting + `ACESFilmicToneMapping` at exposure `1.28`, lower-third editorial HUD, and Puppeteer visual verification across all 8 chapters + mobile).

### Typography & Aesthetic Tokens
- Fonts: **Cormorant Garamond** (serif display/narrative) + **JetBrains Mono** (minimal uppercase labels/HUD).
- Palette tokens: bg `#0b0d15`, main text `#f6f1eb`, muted `#b0a69c`, gold `#ffaa38`, bright gold `#ffe4a1`, deep gold `#d97316`, memory wisp teal `#7df2e6`.
- Scroll length: `1500vh` virtual scroll driver.

### The 8 Chapters & Exact World Coordinates (`z = +6.15` → `-368`)
Terrain mesh: `width = 210`, `depth = 400`, `segW = 96`, `segD = 188`, translated to `z = -168` (covers `z ∈ [-368, +32]`). Zone vertex colors blend grass, forest moss, lake bed, shore pebbles, gorge slate, mossy shrine stone, alpine rock, crisp snow, and valley basin, with a highlighted trail ribbon.

1. **Chapter I — Dusk at the Hut** (`0.00–0.10`, `z: 6.15 → -9.5`, `y: 0.42 → 1.0`)
   - Quote: *"Every night, someone has to light the way."* | Subtitle: *Chapter I — The Hearth*
   - Rustic timber cabin at `HUT_ANCHOR = { x: -4.2, z: 3.8, rotY: 0.38 }`: stone foundation rooted into terrain, front porch step, gabled roof, tucked gable-end fill (zero z-fighting), mullioned glowing window, warmly lit door glass, hanging porch lantern, warm hearth point light (`intensity: 22, distance: 14, decay: 1.6`), and roof-mounted stone chimney with rising smoke puffs.
   - Sky: `#24234a → #ef863f`, warm twilight fog `#5c3c52` (`0.0072`).
   - Keeper stands clearly outside the porch on the trailhead clearing (`(-0.85, 0.42, 6.15)`), gently raising the bamboo lantern staff during `p ∈ [0.00, 0.05]`.

2. **Chapter II — Whispering Pines** (`0.10–0.23`, `z: -9.5 → -43.5`, `y: 1.0 → 2.65`)
   - Quote: *"One flame at a time."* | Subtitle: *Chapter II — The Whispering Pines*
   - Winding moonlit corridor flanked by instanced 3-tier pine trees (separate bark trunks + merged non-indexed canopies) and deformed boulders.
   - Wandering golden-green fireflies (`#caff75`) swirling gently around the cursor + 5 gliding low-poly night bird silhouettes circling overhead.
   - Sky: `#101a38 → #2d4769`, star opacity `0.62`, moon `0.72`.

3. **Chapter III — Mirror Tarn** (`0.23–0.37`, `z: -43.5 → -77.5`, `y: 2.65 → 2.8`)
   - Quote: *"Even still water remembers the sky."* | Subtitle: *Chapter III — The Mirror Tarn*
   - Elliptical alpine lake centered at `(0, -61.0)`, `radiusX = 28`, `radiusZ = 18.5`, `waterY = 2.05`.
   - Custom GLSL water shader with animated vertex ripples, fresnel sky reflection shifting softly toward aurora teal, shimmering moonlight specular path, and warm amber streak reflections beneath the pier lanterns.
   - Weathered wooden pier spanning `z = -45.5 → -76.5` (`pierY = 2.68`) with stringer beams, 43 planks, rooted pilings down into the lake bed, 4 pier lantern posts, and 40 shoreline reeds.

4. **Chapter IV — The Rope Bridge** (`0.37–0.50`, `z: -84.0 → -112.0`, `yStart = 4.55 → yEnd = 5.2`, `sag = 1.12`)
   - Quote: *"Some paths ask you to trust them."* | Subtitle: *Chapter IV — The Chasm*
   - Deep gorge chasm carved from `z = -82 → -114` down to `y ≈ -19`, filled with layered drifting translucent mist planes (`y = -1.5` to `-5.9`).
   - Static cliffside stone anchor piers supporting 37 swaying wooden planks, rope hangers, dynamically aligned handrail rope segments, a swaying mid-bridge lantern stanchion (`z = -98`), and colorful fluttering mountain prayer flags (`#d9534f`, `#f0b429`, `#3b82f6`, `#f8f9fa`, `#10b981`) every 3rd segment.
   - Keeper and mid-bridge lantern couple tightly to `getBridgePoint(z, elapsedTime)`.

5. **Chapter V — Mountain Shrine** (`0.50–0.64`, `z: -124.0 → -152.0`, `y: 7.6 → 11.4`)
   - Quote: *"Strike the bell for those who climbed before."* | Subtitle: *Chapter V — The Ancient Shrine*
   - Flattened stone courtyard terrace around `(0, -136.0)`, `y = 9.0`, featuring a weathered vermilion Torii gate (`z = -130.5`), circular stone flagstone base, broken flanking ruin pillars.
   - **Interactive Iron Brazier** at `(-2.6, -135.0)` with tall glowing flame cone (auto-lights at `p ≥ 0.565` or on click, `pointLight` intensity `46`).
   - **Interactive Hanging Bronze Temple Bell** at `(3.2, -135.5)` inside a wooden belfry frame — click to impart pendulum impulse and trigger a resonant multi-partial bronze bell strike.
   - **Crucial framing**: Place Shrine camera #14 at `(-1.4, 11.4, -132.6)` looking at `(0.4, 10.5, -136.5)` so the camera sits cleanly inside the Torii gate with an unobstructed hero view of the Keeper, raised lantern, glowing brazier, and bronze bell.

6. **Chapter VI — Snow Ridge** (`0.64–0.77`, `z: -152.0 → -204.0`, `y: 11.4 → 21.2`)
   - Quote: *"The dark is louder up here."* | Subtitle: *Chapter VI — The High Ridge*
   - Steep windswept alpine switchbacks with frost-dusted pines thinning above treeline, dense swirling blizzard snow particles, glowing emerald-to-violet **GLSL Aurora Borealis** curtains shimmering across the northern horizon (`auroraIntensity: 0.88`), and distant Watchtower silhouetted ahead.

7. **Chapter VII — Summit Beacon** (`0.77–0.89`, `z: -204.0 → -244.0`, `y: 21.2 → 26.8`)
   - Quote: *"Above the clouds, one spark becomes a star."* | Subtitle: *Chapter VII — The Watchtower*
   - Flanked by a drifting **Sea of Clouds** (`y = 13.5–19.0`).
   - Tall stone cliffside lighthouse at `(4.2, -234.0)` (base plinth, tapered masonry shaft, wooden observation deck, 4 iron cage pillars, conical copper roof, emissive octahedron flame core).
   - Auto-ignites at `p ≥ 0.83` or on click: unleashes a soaring golden halo, `pointLight` (`intensity: 140, distance: 65, decay: 1.3`), and **dual rotating volumetric cone light beams** sweeping across the full aurora sky and moon.
   - Pull camera wide (`(-12.5, 31.8, -214.0)` looking at `(2.6, 31.2, -234.0)`) so the full lighthouse crown, moon, aurora, and sweeping beams fit majestically in frame.

8. **Chapter VIII — The Village Below** (`0.89–1.00`, `z: -244.0 → -254.0`, `y: 26.8 → 27.0`)
   - Quote: *"And somewhere, someone found their way home."* | Subtitle: *Chapter VIII — Safe Harbor*
   - Cliff drops sharply into a wide tranquil valley basin (`z = -278 → -338`, `y ≈ -2.2`) surrounded by snowy mountain walls.
   - **48 low-poly cottages** arranged organically with raised eaves cleanly above warm glowing windows, golden halo sprites, strong valley bounce lights (`intensity: 120 / 80 / 80`), curling chimney smoke puffs, and **30 ascending golden Sky Lanterns** drifting upward toward the stars and aurora.
   - High sweeping overlook camera (`(-6.2, 37.8, -245.5)` looking at `(1.5, 13.8, -296.0)`) framing Keeper + lit beacons + entire glowing village + rising lanterns.
   - Finale shows completion tally (`X/22 LANTERNS LIT · X/6 MEMORIES FOUND`) and **Walk Again** pill button (resets lanterns, brazier, and beacon for a fresh re-ignition while preserving discovered memories).

### Hero Character (`Keeper.jsx`)
- Tapered slate-blue cloak (`#47596e`) with amber hem trim (`#b86f34`), leather belt, warm rust shoulder mantle & wind-fluttering scarf tail (`#c45c2c`), hooded head with warm face tone, broad conical wanderer hat (`#8c6844`) with rust band, articulated legs & boots, tucked left arm, raised right arm holding an angled bamboo staff (`rotation.z = -0.22`) extending a hanging iron lantern on a damped spring-pendulum.
- Subtle warm self-fill light (`intensity: 3.8, distance: 3.6, decay: 1.5`) so silhouette reads crisp in dark forests.
- **Lantern Flare** (`Space`, `FLARE` button, or click Keeper): expanding golden wireframe shockwave sphere, momentary `95` light burst + particle scatter + shimmer SFX.
- **Footstep Puffs**: stride-synced boot puffs (warm gold on earth/wood, cool ice-blue on snow) + biome-tuned procedural footstep audio.

### Interactive Elements
- **22 Trail Lantern Posts** (`LANTERN_POSTS`): grounded on terrain, pier (`onPier`), or swaying bridge (`onBridge`); ignite automatically as Keeper passes OR early on click/tap with pentatonic chimes.
- **6 Hidden Memory Cairns** (`MEMORY_CAIRNS`): stacked stone cairns sunk cleanly (`y - 0.18`) with bobbing teal wisps turning golden when found, revealing poetic whisper toasts:
  1. `Hearthstone` `(3.5, 0.5)` — *"The keeper before you left a matchbox beneath the cedar step."*
  2. `Mossy Marker` `(-4.6, -24.0)` — *"Fireflies gather where footsteps pause to listen."*
  3. `Shoreline Stone` `(5.2, -48.5)` — *"Before the gorge, the sky checks its reflection here."*
  4. `Votive Pile` `(-4.8, -131.5)` — *"A hundred quiet wishes hang inside the shrine bronze."*
  5. `Frost Cairn` `(3.1, -179.0)` — *"The wind only roars when you stop facing forward."*
  6. `Skyward Watch` `(-3.2, -230.0)` — *"No flame climbs this high just to warm itself."*

### HUD & Controls
- Top-left: `THE LANTERN KEEPER` + live quiet tally `X/22 LANTERNS · X/6 MEMORIES`.
- Top-right minimal glass pills: `CRUISE` / `PAUSE` (`P`), `FLARE` (`Space`), `SOUND [ON/OFF]` (animated wave bars), `ZEN` / `HUD` (`H`).
- Right edge: clickable 8-node vertical chapter rail with hover tooltips.
- Bottom center: lower-third editorial serif caption over a soft bottom gradient scrim, subtle control hint strip at `p < 0.045`.
- Responsive at `≤720px`: compact title & counters, hide secondary `FLARE` / `ZEN` / `SOUND` text labels so zero header overlap occurs at `390px` mobile width.

### Procedural Web Audio (`audioSynth.js` + `audioManager.js`)
- 8 unique ambient soundscapes: (0) hearth crackle + dusk breeze, (1) pine wind + D3/A3 drone, (2) calm lake breeze + water chimes, (3) deep gorge chasm wind + D2 rumble, (4) shrine wind + echoing chimes, (5) roaring ridge blizzard, (6) summit aurora wind + shimmering C-major pad, (7) warm valley breeze + evening bells.
- Reactive SFX: rising pentatonic lantern ignition chime, resonant 4-partial bronze Shrine Bell strike, sweeping C-major Beacon ignition chord, bandpass Flare whoosh + sparkle, collectible wisp arpeggio, and stride-synced surface footsteps (earth, hollow wood, stone, snow crunch).

### Verification Requirements
1. Build cleanly via `npm run build`.
2. Run Puppeteer against `vite preview` capturing all 8 desktop scenes (`1440×900`) + mobile (`390×844`).
3. Verify: `0` console errors, `0` page exceptions, `0/22 → 22/22` lantern progression, Flare pulse, Zen Mode toggle, chapter jump, Walk Again reset back to `0/22`, and visually inspect every frame before finishing.
````
