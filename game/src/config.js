// Gobble Run — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One metre of the escape is 10 pixels of scrolling. */
export const PX_PER_M = 10;

/** The finish line: reach it and the turkey is free in the wild woods. */
export const ESCAPE_M = 1500;

export const PLAYER = {
  x: 250,
  width: 62,
  height: 64,
  gravity: 2400,
  jumpSpeed: 950,
  invulnerable: 1.5,
};

export const LIVES = 3;

/** The farmer starts this far behind the turkey, in pixels; 0 means caught. */
export const FARMER = {
  startGap: 320,
  catchGap: 46,
  /** Pixels per second the farmer gains on the turkey just by running. */
  gainRate: 3.5,
  /** Extra gap lost when the turkey is hit, and when it wades through mud. */
  hitLoss: 90,
  mudLoss: 25,
  /** Gap won back by a corn cob, a golden feather, a dash. */
  cornGain: 22,
  featherGain: 40,
  dashGain: 20,
};

export const RUN = {
  /** Pixels per second the world scrolls at the start, and how much faster per stage. */
  baseSpeed: 250,
  speedPerStage: 34,
  dashMultiplier: 1.85,
  dashSeconds: 0.38,
  dashCooldown: 1.1,
  hideSeconds: 1.6,
};

/** Stage boundaries in metres: farmyard, barn, kitchen, then the forest sprint home. */
export const STAGES = [
  { name: 'FARMYARD', until: 400 },
  { name: 'THE BARN', until: 900 },
  { name: 'THE KITCHEN', until: 1400 },
  { name: 'THE WOODS', until: ESCAPE_M },
];

export const SPAWN = {
  /** Seconds between obstacle spawns at stage 0, shrinking per stage. */
  interval: 1.4,
  intervalPerStage: 0.11,
  minInterval: 0.6,
  cornInterval: 1.5,
  /** Seconds between the farmer's thrown knives, from the barn onwards. */
  knifeInterval: 2.6,
  knifeIntervalPerStage: 0.25,
  minKnifeInterval: 1.5,
};

export const SCORE = {
  metre: 1,
  corn: 10,
  feather: 50,
  pie: 25,
  dashSmash: 5,
  dodgeKnife: 2,
};

export const PALETTE = {
  backdrop: '#2b1a12',
  text: '#fff7e8',
  muted: '#d8c3a5',
  panel: 'rgba(43, 26, 18, 0.82)',
  panelEdge: '#f2a541',
  hudBg: 'rgba(43, 26, 18, 0.55)',
  danger: '#e5534b',
  gold: '#f2c94c',
  // Farmyard
  skyFarm: ['#f7b733', '#f27d3d'],
  hillFarm: '#7a9a4d',
  groundFarm: '#a9713a',
  grassFarm: '#8fae4e',
  // Barn
  skyBarn: ['#8a4a2a', '#5d2f1c'],
  wallBarn: '#7c3f21',
  groundBarn: '#6b4423',
  // Kitchen
  skyKitchen: ['#f3e2c7', '#e8c99a'],
  wallKitchen: '#e8d3ae',
  groundKitchen: '#b08954',
  // Woods
  skyWoods: ['#2f5d3a', '#17351f'],
  groundWoods: '#3d5a34',
  turkeyBody: '#8a5230',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c96a2e'],
  turkeyHead: '#f4ede1',
  wattle: '#e5534b',
  beak: '#f2a541',
  farmerShirt: '#4a7ab5',
  farmerOveralls: '#3b5a8a',
  farmerSkin: '#e8b98a',
  farmerHat: '#6b4423',
  knifeBlade: '#dfe5ec',
  knifeHandle: '#3a2a1a',
  ovenBody: '#5a5f6b',
  ovenDoor: '#2f333d',
  flame: ['#ffdd55', '#ff9933', '#e5534b'],
  corn: '#f2c94c',
  hay: '#e8c96a',
  pumpkin: '#e87722',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
