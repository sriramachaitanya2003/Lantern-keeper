# The Lantern Keeper

> A scroll-driven, cinematic 3D story website in the spirit of makemepulse's *"Nomadic Tribe"*.  
> Follow a lone mountain keeper walking at dusk, igniting lanterns along a winding alpine path through 5 atmospheric scenes.

---

## 🏔️ Experience Highlights

- **5 Distinct Cinematic Scenes**:
  1. `0.00 – 0.15` **Dusk at the hut**: Warm twilight embers, smoking stone chimney, keeper lifts the pole lantern.
  2. `0.15 – 0.40` **Pine trail**: Deep midnight pines, wandering fireflies, sequential lantern ignition along the path.
  3. `0.40 – 0.60` **The rope bridge**: Deep misty gorge chasm, bridge swaying in the wind, lantern pendulum swing.
  4. `0.60 – 0.82` **Snow ridge**: Whistling blizzard, frozen rock switchbacks, flickering ridge lanterns.
  5. `0.82 – 1.00` **The village below**: Sweeping panoramic overlook revealing glowing cottage windows in the valley below and a continuous trail of lit lanterns behind.
- **Pure Code Procedural Generation**: No external 3D models or textures needed. Displaced multi-octave simplex terrain, instanced low-poly pine trees and deformed boulders, hand-crafted primitive character with walk cycle, procedural rope bridge, and valley cottages.
- **Lighting Budget & Fake Glow**: Strict limit of 3-4 real dynamic point lights assigned to the nearest lit lanterns; remaining lanterns and glowing windows use emissive materials, additive billboard glow sprites, and post-processing Bloom.
- **Smooth Cinematic Scroll**: Powered by Lenis with Catmull-Rom splines, velocity-responsive walking animations, and seamless camera damping.
- **Audio Architecture**: Howler.js crossfading per scene with zero-dependency Web Audio procedural ambient synthesis fallback (crackling hearth, pine forest breeze, chasm wind, snow blizzard, valley chimes).
- **Responsive & Accessible**: Optimized for mobile (360px) to 4K desktop, `devicePixelRatio` capped at 1.5, low-spec mobile fallbacks (no shadow maps, reduced particle counts), and `prefers-reduced-motion` compliance.

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+ or v20+ recommended)
- npm

### Installation
```bash
npm install
```

### Run Local Development Server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### Production Build
```bash
npm run build
npm run preview
```

---

## 🎨 How to Customize the Story, Palette & Audio

All configuration has been separated into `/src/config` so you can change the text, colors, pacing, or audio without touching any 3D scene code:

### 1. Editing Story Copy and Narrative Chapters
Open [`src/config/story.js`](file:///c:/Users/HP/Desktop/Lantern%20keeper/src/config/story.js):
```js
export const STORY_CHAPTERS = [
  {
    id: 'hut',
    title: 'Dusk at the hut',
    text: 'Every night, someone has to light the way.',
    subtitle: 'Chapter I — The Hearth',
    range: [0.00, 0.15],
  },
  // ...
];
```

### 2. Customizing Color Palettes, Sky & Fog
Open [`src/config/palette.js`](file:///c:/Users/HP/Desktop/Lantern%20keeper/src/config/palette.js):
Each of the 5 scenes exposes:
- `skyTop` & `skyBottom`: Horizon gradient colors
- `fogColor` & `fogDensity`: Three.js `FogExp2` parameters
- `ambientColor` & `ambientIntensity`: Ambient illumination
- `dirLightColor`, `dirLightIntensity`, `dirLightPos`: Sun / moonlight
- `terrainColor`: Faceted rock & ground tint
- `particleColor` & `particleType`: Ambient particle visual style

### 3. Adding Custom Audio Files
Place your `.mp3` or `.ogg` audio files into `/public/audio/` matching these filenames defined in [`src/config/audio.js`](file:///c:/Users/HP/Desktop/Lantern%20keeper/src/config/audio.js):
- `hut_hearth.mp3`
- `pine_forest.mp3`
- `gorge_wind.mp3`
- `snow_ridge.mp3`
- `village_bells.mp3`

*Note: If any file is omitted, the built-in procedural Web Audio synthesizer automatically generates matching ambient soundscapes so the experience always has rich audio.*

### 4. Adding Real 3D Models (GLTF / GLB)
If you want to replace the procedural low-poly assets with real 3D models in the future:
1. Export your `.glb` or `.gltf` models into `/public/models/`.
2. Use `@react-three/drei`'s `useGLTF` hook inside any component:
   ```jsx
   import { useGLTF } from '@react-three/drei';

   export function CustomKeeper(props) {
     const { scene } = useGLTF('/models/keeper.glb');
     return <primitive object={scene} {...props} />;
   }
   ```
3. Replace `<Keeper />`, `<Hut />`, or the instanced trees with the imported meshes.

---

## 🧪 Automated Testing

A Puppeteer browser integration test is included:
```bash
node test-puppeteer.cjs
```
This script launches headless Chrome, tests loader ignition, user interactions, smooth scrolling through all 5 scenes, chapter transitions, the final replay button, and confirms **0 console errors** and **0 uncaught exceptions**.

---

## 📁 Code Architecture

```
/src
├── /config
│   ├── palette.js         # 5 scene color palettes, sky & fog definitions
│   ├── timeline.js        # CatmullRom splines for camera, look-at, & keeper path
│   ├── story.js           # Narrative copy and chapter markers
│   └── audio.js           # Audio tracks and crossfade timing
├── /hooks
│   └── useScrollProgress.js # Lenis momentum scroll driver & progress state
├── /components
│   ├── Sky.jsx            # Gradient hemisphere shader & FogExp2 controller
│   ├── SceneLights.jsx    # Interpolated sun/moon and ambient lighting
│   ├── Terrain.jsx        # Layered simplex noise low-poly mountain terrain
│   ├── TreesAndRocks.jsx  # Instanced low-poly pine trees and boulders
│   ├── Hut.jsx            # Rustic alpine cabin, porch, and chimney smoke
│   ├── Bridge.jsx         # Wooden suspension rope bridge with dynamic sway
│   ├── Lanterns.jsx       # Trail lantern posts with sequential ignition
│   ├── Keeper.jsx         # Procedural character with walking bob & lantern physics
│   ├── Village.jsx        # Valley basin with glowing cottage windows
│   ├── Particles.jsx      # Instanced atmospheric particles (fireflies, snow, embers)
│   ├── CameraController.jsx # Smooth spline camera tracking & look-at orientation
│   └── Effects.jsx        # Post-processing stack (Bloom, Vignette, Noise, Aberration)
├── /scenes
│   └── World.jsx          # Consolidated 3D environment orchestrating all scenes
├── /ui
│   ├── Loader.jsx         # SVG lantern loader driven by initialization progress
│   ├── Overlay.jsx        # Narrative serif story text & "Walk again" replay button
│   ├── ProgressLine.jsx   # Minimalist vertical progress rail with chapter nodes
│   └── SoundToggle.jsx    # Minimalist audio mute toggle with animated soundwaves
├── /utils
│   ├── noise.js           # Lightweight pure JavaScript Simplex noise & FBM
│   ├── audioSynth.js      # Procedural Web Audio ambient sound synthesizer
│   └── audioManager.js    # Howler.js crossfading audio manager
├── App.jsx                # Main application orchestrator & Canvas setup
├── index.css              # Pure CSS styling with responsive breakpoints (360px+)
└── main.jsx               # React 18 root entry point
```

