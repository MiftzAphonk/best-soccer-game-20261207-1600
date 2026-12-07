// Derby Kampung — Street Soccer: tuning constants and team data.
// Every number that shapes the pitch, the teams and the match lives here
// so the rest of the game reads like a rulebook, not magic numbers.

export const PITCH = {
  width: 960,
  height: 600,
  // Playable area: the scoreboard bar occupies the top strip.
  left: 40,
  top: 64,
  right: 920,
  bottom: 556,
  goalTop: 250,
  goalBottom: 350,
  goalDepth: 26,
  centerX: 480,
  centerY: 310,
};

export const MATCH = {
  // Real seconds on the clock; shown counting down from 02:00.
  lengthSeconds: 120,
  goalBannerSeconds: 2.5,
  kickoffPauseSeconds: 0.8,
};

export const BALL = {
  radius: 9,
  friction: 0.985,
  maxSpeed: 640,
  kickPower: 520,
  dribblePush: 26,
};

export const PLAYER = {
  radius: 15,
  runSpeed: 205,
  sprintSpeed: 265,
  accel: 1500,
  friction: 0.86,
  kickCooldownSeconds: 0.35,
  // How close the ball must be for a player to own it.
  controlRadius: 26,
};

// Home (left, attacks right) and away (right, attacks left) squads.
// x/y are kickoff formation spots in pitch coordinates; role drives the AI.
export const HOME_TEAM = {
  name: 'MERAH',
  short: 'MRH',
  color: '#e5484d',
  dark: '#8f1d22',
  attackDirection: 1,
  players: [
    { name: 'Budi', role: 'goalkeeper', x: 78, y: 310 },
    { name: 'Agus', role: 'defender', x: 230, y: 170 },
    { name: 'Rina', role: 'defender', x: 230, y: 450 },
    { name: 'Dedi', role: 'midfield', x: 380, y: 310 },
    { name: 'Sari', role: 'forward', x: 470, y: 250 },
  ],
};

export const AWAY_TEAM = {
  name: 'BIRU',
  short: 'BRU',
  color: '#3e7bfa',
  dark: '#1d3f8f',
  attackDirection: -1,
  players: [
    { name: 'Joko', role: 'goalkeeper', x: 882, y: 310 },
    { name: 'Tono', role: 'defender', x: 730, y: 170 },
    { name: 'Maya', role: 'defender', x: 730, y: 450 },
    { name: 'Andi', role: 'midfield', x: 580, y: 310 },
    { name: 'Lina', role: 'forward', x: 490, y: 370 },
  ],
};

export const COLORS = {
  grassLight: '#3f9e4d',
  grassDark: '#378a43',
  line: 'rgba(255,255,255,0.85)',
  board: '#12261a',
  boardText: '#ffffff',
  ball: '#f5f2e8',
  shadow: 'rgba(0,0,0,0.25)',
};
