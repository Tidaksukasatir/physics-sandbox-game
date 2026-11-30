// Tumbleworks — a 2D physics sandbox. Configuration: world size, gravity, tool sizes,
// colours and the challenge layout. Everything here is a plain constant so the physics,
// the world and the renderer all agree on the same numbers.
export const WORLD = {
  width: 1280,
  height: 720,
  floorY: 660,
  gravity: 1500,
  flipGravity: -1500,
  maxBodies: 140,
  step: 1 / 60,
};

export const TOOL = {
  BALL: 'ball',
  BOX: 'box',
  PLANK: 'plank',
  WHEEL: 'wheel',
  BOMB: 'bomb',
  GRAB: 'grab',
  ERASE: 'erase',
};

export const SIZES = {
  ball: 22,
  box: 44,
  plankW: 120,
  plankH: 16,
  wheel: 30,
  bomb: 18,
};

// Material colours: wood, steel, rubber, gold. Each body carries one of these names.
export const MAT = {
  wood: '#c98f4e',
  woodDark: '#a06a33',
  steel: '#8d9aa8',
  steelDark: '#5f6d7d',
  rubber: '#e05252',
  rubberDark: '#a83232',
  gold: '#f2c230',
  goldDark: '#b8860b',
  stone: '#9a8f7a',
  stoneDark: '#6e6350',
};

// Challenge: the tower the player must topple, and the goal zone the golden crate
// has to land in. The tower stands on a stone platform at the right of the field.
export const CHALLENGE = {
  platformX: 880,
  platformY: 560,
  platformW: 260,
  platformH: 100,
  goalX: 1120,
  goalY: 560,
  goalW: 130,
  goalH: 100,
};

export const LIMITS = {
  slowmoFactor: 0.25,
  bombRadius: 170,
  bombPower: 950,
  maxParticles: 400,
};
