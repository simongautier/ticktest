// Mécanique ATB de Summoners War : https://elliabot.neocities.org/game_mechanics/attack_bar/
// Chaque tick, un monstre gagne (vitesse_combat * TICK_SIZE) % de barre ATB.
// Le taux de tick diffère selon le mode de jeu.
export const TICK_SIZES = {
  siege: 0.07,
  guildwar: 0.07,
  raid: 0.045,
  rta: 0.015,
};

export const DEFAULT_MODE = "siege";
export const MIN_TICK = 3;
export const MAX_TICK = 15;

// Vitesse de combat minimale pour atteindre 100% ATB en `tick` ticks.
export function requiredSpeedForTick(tick, tickSize) {
  return Math.ceil(100 / (tickSize * tick));
}

// Vitesse apportée par le skill de lead (+ bonus % équivalents) sur la vitesse de base,
// arrondie à l'inférieur (comportement observé en jeu) pour rester conservateur :
// on préfère sous-estimer le bonus de lead plutôt que manquer un tick en siège.
export function leaderBonus(baseSpd, leaderPct) {
  return Math.floor(baseSpd * (leaderPct / 100));
}

// Vitesse de runes minimale à poser pour que le monstre agisse au tick visé.
export function runeSpeedForTick(baseSpd, leaderPct, tick, tickSize) {
  const required = requiredSpeedForTick(tick, tickSize);
  const preRuneSpeed = baseSpd + leaderBonus(baseSpd, leaderPct);
  const rune = required - preRuneSpeed;
  return { tick, required, rune: Math.max(0, rune), alreadyMet: rune <= 0 };
}

// Table complète tick par tick (MIN_TICK -> MAX_TICK) pour un monstre donné.
export function buildTickTable(baseSpd, leaderPct, tickSize) {
  const rows = [];
  for (let tick = MIN_TICK; tick <= MAX_TICK; tick++) {
    rows.push(runeSpeedForTick(baseSpd, leaderPct, tick, tickSize));
  }
  return rows;
}
