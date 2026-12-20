/** Competitive. One long floor, nowhere to hide. */
export default {
  id: 'observatory', name: 'Drowned Observatory', kind: 'competitive', blurb: 'One floor, one moon, no excuses.',
  platforms: [{ id: 'main', x0: -670, x1: 670, y: 0, h: 340, solid: true, surface: 'stone' }],
  blast: { l: -1310, r: 1310, t: -1050, b: 660 }, camera: { l: -1550, r: 1550, t: -1250, b: 840 },
  spawns: [{ x: -440, y: 0, face: 1 }, { x: 440, y: 0, face: -1 }, { x: -170, y: 0, face: 1 }, { x: 170, y: 0, face: -1 }],
  respawns: [{ x: -300, y: -420 }, { x: 300, y: -420 }, { x: -100, y: -420 }, { x: 100, y: -420 }],
  drops: [{ x0: -600, x1: 600 }],
};
