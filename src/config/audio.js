/**
 * Audio tracks and ambient crossfade configuration for all 8 chapters.
 */
export const AUDIO_CONFIG = {
  masterVolume: 0.75,
  crossfadeDurationMs: 1800,
  tracks: [
    { id: 'scene-hut', title: 'Hearth & Dusk Breeze', src: '/audio/hut_hearth.mp3', sceneIndex: 0 },
    { id: 'scene-pines', title: 'Nocturnal Pine Forest', src: '/audio/pine_forest.mp3', sceneIndex: 1 },
    { id: 'scene-tarn', title: 'Mirror Tarn Waters', src: '/audio/mirror_tarn.mp3', sceneIndex: 2 },
    { id: 'scene-bridge', title: 'Gorge Chasm Wind', src: '/audio/gorge_wind.mp3', sceneIndex: 3 },
    { id: 'scene-shrine', title: 'Mountain Shrine Echoes', src: '/audio/mountain_shrine.mp3', sceneIndex: 4 },
    { id: 'scene-snow', title: 'Snow Ridge Blizzard', src: '/audio/snow_ridge.mp3', sceneIndex: 5 },
    { id: 'scene-summit', title: 'Summit Aurora Wind', src: '/audio/summit_wind.mp3', sceneIndex: 6 },
    { id: 'scene-village', title: 'Valley Bells & Peace', src: '/audio/village_bells.mp3', sceneIndex: 7 }
  ]
};
