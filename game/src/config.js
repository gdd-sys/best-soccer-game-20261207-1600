// config.js — every fixed number of the match in one place: the canvas, the pitch,
// the teams, the players and the clock. Nothing here is read from the wall clock or
// from Math.random; the match is driven by a fixed 1/60 s step and a seeded RNG.

export const VIEW = { width: 1280, height: 800 };

// The pitch sits inside the stands: the crowd fills the margins around it.
export const PITCH = {
  left: 90,
  top: 150,
  right: 1190,
  bottom: 690,
};
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;

// Goals open in the middle of each end line. A ball that crosses an end line
// inside the mouth, below the crossbar, is a goal; anywhere else it bounces.
export const GOAL = {
  halfHeight: 75,
  depth: 26,
  crossbar: 34,
};

export const MATCH_SECONDS = 120;
export const STEP = 1 / 60;

// How long the goal celebration holds play before the next kick-off.
export const GOAL_CELEBRATION_SECONDS = 3;

export const BALL = {
  radius: 9,
  friction: 1.05,
  maxSpeed: 980,
  dribbleOffset: 24,
  stealDistance: 22,
  stealMaxSpeed: 430,
};

export const PLAYER = {
  radius: 14,
  baseSpeed: 218,
  sprintSpeed: 298,
  keeperSpeed: 205,
  accel: 2400,
  dribbleFactor: 0.92,
};

// Stamina is spent by sprinting and regained by jogging or standing still.
export const STAMINA = {
  max: 100,
  sprintDrain: 22,
  jogRegen: 9,
  idleRegen: 15,
  tiredBelow: 25,
  tiredSpeed: 0.78,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    color: '#ff7a1a',
    dark: '#c85a08',
    trim: '#ffd23e',
    keeperColor: '#ffd23e',
    attack: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Tide Sharks',
    short: 'SHK',
    color: '#0fb5a6',
    dark: '#078476',
    trim: '#bff3ec',
    keeperColor: '#8b7cff',
    attack: -1, // attacks the left-hand goal
  },
};

// Formation spots as fractions of the pitch, from the team's own goal.
// Roles: GK, DF, DF, MF, FW. The forward starts on the centre spot at kick-off.
export const FORMATION = [
  { role: 'GK', x: 0.035, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.26 },
  { role: 'DF', x: 0.24, y: 0.74 },
  { role: 'MF', x: 0.42, y: 0.5 },
  { role: 'FW', x: 0.5, y: 0.5 },
];

export const SHIRT_NUMBERS = [1, 2, 4, 8, 9];

// How far out a carrier may shoot, and how the AI picks a pass.
export const AI = {
  shootRange: 330,
  shootMinAngle: 0.35,
  pressDistance: 46,
  passUnderPressure: 42,
  keeperRushDistance: 250,
  supportShift: 0.22,
};
