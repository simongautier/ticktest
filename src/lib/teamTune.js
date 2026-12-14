import { requiredSpeedForTick, leaderBonus } from "./speedCalc.js";

// Vitesse de rune pour que `entries` (dans l'ordre de jeu voulu, entries[0] en premier)
// agissent tous au tick visé, en respectant cet ordre : chaque monstre reçoit la
// vitesse minimale du tick + 1 point par rang pour départager qui agit en premier
// (à vitesse ATB égale, la vitesse réelle la plus haute joue en premier).
// `leaderBonusPct` est le bonus de vitesse du leader skill d'équipe, appliqué
// identiquement aux 3 monstres (le leader skill boost aussi son propre porteur).
export function tuneTeamOrder(entries, tick, tickSize, leaderBonusPct = 0) {
  const base = requiredSpeedForTick(tick, tickSize);
  const n = entries.length;
  return entries.map((entry, i) => {
    const target = base + (n - 1 - i);
    const bonus = leaderBonus(entry.baseSpd, leaderBonusPct);
    const preRuneSpeed = entry.baseSpd + bonus;
    const rune = target - preRuneSpeed;
    return { ...entry, target, bonus, rune: Math.max(0, rune), alreadyMet: rune <= 0 };
  });
}
