// SHARDSTORM tuning: every number that shapes a run lives in this one file,
// so the balance of the game can be read (and changed) at a glance.

export const VIEW = { width: 1280, height: 720 };
export const HUD_HEIGHT = 46;
export const STEP = 1 / 120;

export const SHIP = {
  radius: 13,
  speed: 355,
  accel: 2600,
  friction: 5.2,
  fireInterval: 0.135,
  bulletSpeed: 780,
  bulletRadius: 4,
  lives: 3,
  respawnShield: 2.4,
  grazeRadius: 46,
};

export const CHAIN = {
  windowSeconds: 2.6,
  maxTier: 8,
  grazeScore: 15,
  grazeChainGain: 0.34,
};

export const DROP_CHANCE = 0.16;

export const POWER_KINDS = {
  rapid: { label: 'R', color: '#ffd94a', seconds: 7 },
  spread: { label: 'S', color: '#ff7ad9', seconds: 8 },
  shield: { label: 'O', color: '#59f2ff', seconds: 0 },
  bomb: { label: 'B', color: '#ff9a3d', seconds: 0 },
  life: { label: '+', color: '#7dff8a', seconds: 0 },
};

export const FOE_TYPES = {
  dart: {
    hp: 1, radius: 13, speed: 118, score: 100, color: '#ff5470',
    contactDamage: 1,
  },
  weaver: {
    hp: 2, radius: 15, speed: 92, score: 150, color: '#ffb340',
    contactDamage: 1,
  },
  orbiter: {
    hp: 3, radius: 16, speed: 104, score: 250, color: '#c792ff',
    contactDamage: 1,
  },
  lancer: {
    hp: 2, radius: 14, speed: 86, score: 300, color: '#4ae3b5',
    contactDamage: 1,
  },
  carrier: {
    hp: 7, radius: 24, speed: 46, score: 500, color: '#ff8a5c',
    contactDamage: 1,
  },
};

export const BOSS = {
  hpPerWaveTier: 55,
  radius: 54,
  score: 5000,
  color: '#ff3860',
  everyWaves: 5,
};

export const WAVE = {
  baseBudget: 7,
  budgetPerWave: 3,
  spawnGap: 0.62,
  intermission: 2.2,
};
