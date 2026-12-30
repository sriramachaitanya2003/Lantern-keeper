/**
 * Narrative copy and 8-chapter journey configuration (1500vh total scroll).
 */
export const STORY_CHAPTERS = [
  {
    id: 'hut',
    title: 'Dusk at the hut',
    text: 'Every night, someone has to light the way.',
    subtitle: 'Chapter I — The Hearth',
    range: [0.00, 0.10],
    focusProgress: 0.015
  },
  {
    id: 'pines',
    title: 'Pine trail',
    text: 'One flame at a time.',
    subtitle: 'Chapter II — The Whispering Pines',
    range: [0.10, 0.23],
    focusProgress: 0.165
  },
  {
    id: 'tarn',
    title: 'Mirror tarn',
    text: 'Even still water remembers the sky.',
    subtitle: 'Chapter III — The Mirror Tarn',
    range: [0.23, 0.37],
    focusProgress: 0.30
  },
  {
    id: 'bridge',
    title: 'The rope bridge',
    text: 'Some paths ask you to trust them.',
    subtitle: 'Chapter IV — The Chasm',
    range: [0.37, 0.50],
    focusProgress: 0.435
  },
  {
    id: 'shrine',
    title: 'Mountain shrine',
    text: 'Strike the bell for those who climbed before.',
    subtitle: 'Chapter V — The Ancient Shrine',
    range: [0.50, 0.64],
    focusProgress: 0.57
  },
  {
    id: 'ridge',
    title: 'Snow ridge',
    text: 'The dark is louder up here.',
    subtitle: 'Chapter VI — The High Ridge',
    range: [0.64, 0.77],
    focusProgress: 0.705
  },
  {
    id: 'summit',
    title: 'Summit beacon',
    text: 'Above the clouds, one spark becomes a star.',
    subtitle: 'Chapter VII — The Watchtower',
    range: [0.77, 0.89],
    focusProgress: 0.83
  },
  {
    id: 'village',
    title: 'The village below',
    text: 'And somewhere, someone found their way home.',
    subtitle: 'Chapter VIII — Safe Harbor',
    range: [0.89, 1.00],
    focusProgress: 0.96,
    showReplay: true
  }
];

export function getSceneIndexForProgress(p) {
  for (let i = 0; i < STORY_CHAPTERS.length; i++) {
    if (p < STORY_CHAPTERS[i].range[1]) return i;
  }
  return STORY_CHAPTERS.length - 1;
}
