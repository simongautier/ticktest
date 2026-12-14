// Source des stats de base : API publique SWARFARM (https://swarfarm.com/api/v2/).
const SWARFARM_API = "https://swarfarm.com/api/v2/monsters/";
const FETCH_TIMEOUT_MS = 8000;

export class MonsterLookupError extends Error {}

// Cherche la vitesse de base (hors runes) d'un monstre par son nom.
// `element` permet de lever l'ambiguïté quand plusieurs versions élémentaires
// existent sous le même nom (ex: Pixie) et qu'elles n'ont pas la même vitesse.
export async function fetchMonsterBaseSpeed(name, element) {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new MonsterLookupError("Le nom du monstre ne peut pas être vide.");
  }

  const url = new URL(SWARFARM_API);
  url.searchParams.set("name", trimmed);
  url.searchParams.set("obtainable", "true");
  url.searchParams.set("format", "json");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let data;
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new MonsterLookupError(
        `SWARFARM a répondu avec une erreur (${res.status}) pour "${trimmed}".`
      );
    }
    data = await res.json();
  } catch (error) {
    if (error instanceof MonsterLookupError) throw error;
    throw new MonsterLookupError(
      `Impossible de contacter SWARFARM pour "${trimmed}" (${error.message}).`
    );
  } finally {
    clearTimeout(timeout);
  }

  let results = data.results ?? [];
  if (results.length === 0) {
    throw new MonsterLookupError(
      `Monstre introuvable : "${trimmed}". SWARFARM référence les monstres sous leur nom anglais.`
    );
  }

  if (element) {
    const filtered = results.filter(
      (r) => r.element.toLowerCase() === element.toLowerCase()
    );
    if (filtered.length > 0) results = filtered;
  }

  if (results.length > 1) {
    const speeds = new Set(results.map((r) => r.speed));
    if (speeds.size > 1) {
      const elements = [...new Set(results.map((r) => r.element))].join(", ");
      throw new MonsterLookupError(
        `"${trimmed}" est ambigu (éléments disponibles : ${elements}). Précise l'élément correspondant.`
      );
    }
  }

  const monster = results[0];
  return {
    name: monster.name,
    element: monster.element,
    speed: monster.speed,
    leaderSkill: monster.leader_skill
      ? {
          attribute: monster.leader_skill.attribute,
          amount: monster.leader_skill.amount,
          area: monster.leader_skill.area,
          element: monster.leader_skill.element,
        }
      : null,
  };
}

// Suggestions pour l'autocomplétion Discord pendant la saisie du nom.
export async function searchMonsterNames(query) {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = new URL(SWARFARM_API);
  url.searchParams.set("name", trimmed);
  url.searchParams.set("obtainable", "true");
  url.searchParams.set("format", "json");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const data = await res.json();

    const seen = new Set();
    const suggestions = [];
    for (const r of data.results ?? []) {
      const label = `${r.name} (${r.element})`;
      if (seen.has(label)) continue;
      seen.add(label);
      suggestions.push({ label, value: r.name });
      if (suggestions.length >= 25) break;
    }
    return suggestions;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
