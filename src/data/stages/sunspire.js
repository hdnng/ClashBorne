/** Competitive. Flat ground, two soft platforms. */
export default {
  id: 'sunspire', name: 'Sunspire Terrace', kind: 'competitive', blurb: 'Two ledges, one golden hour.',
  platforms: [
    { id: 'main', x0: -620, x1: 620, y: 0, h: 300, solid: true, surface: 'stone' },
    { id: 'left', x0: -430, x1: -190, y: -190, h: 16, solid: false, surface: 'stone' },
    { id: 'right', x0: 190, x1: 430, y: -190, h: 16, solid: false, surface: 'stone' },
  ],
  blast: { l: -1260, r: 1260, t: -1050, b: 640 }, camera: { l: -1500, r: 1500, t: -1250, b: 820 },
  spawns: [{ x: -420, y: 0, face: 1 }, { x: 420, y: 0, face: -1 }, { x: -160, y: 0, face: 1 }, { x: 160, y: 0, face: -1 }],
  respawns: [{ x: -300, y: -420 }, { x: 300, y: -420 }, { x: -100, y: -420 }, { x: 100, y: -420 }],
  drops: [{ x0: -560, x1: 560 }],
};
