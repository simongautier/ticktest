import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { TICK_SIZES, DEFAULT_MODE } from "../lib/speedCalc.js";
import {
  fetchMonsterBaseSpeed,
  searchMonsterNames,
  MonsterLookupError,
} from "../lib/monsterApi.js";
import { tuneTeamOrder } from "../lib/teamTune.js";

const ELEMENT_CHOICES = [
  { name: "Feu", value: "Fire" },
  { name: "Eau", value: "Water" },
  { name: "Vent", value: "Wind" },
  { name: "Lumière", value: "Light" },
  { name: "Ténèbres", value: "Dark" },
];

const ORDER_EMOJI = ["1️⃣", "2️⃣", "3️⃣"];

export const data = new SlashCommandBuilder()
  .setName("defteam")
  .setDescription("Speed tune une défense de 3 monstres, dans l'ordre de jeu voulu, à un tick donné")
  .addStringOption((option) =>
    option
      .setName("monstre_1")
      .setDescription("Monstre qui joue en 1er")
      .setRequired(true)
      .setAutocomplete(true)
  )
  .addStringOption((option) =>
    option
      .setName("monstre_2")
      .setDescription("Monstre qui joue en 2ème")
      .setRequired(true)
      .setAutocomplete(true)
  )
  .addStringOption((option) =>
    option
      .setName("monstre_3")
      .setDescription("Monstre qui joue en 3ème")
      .setRequired(true)
      .setAutocomplete(true)
  )
  .addIntegerOption((option) =>
    option
      .setName("tick")
      .setDescription("Tick ATB visé pour que les 3 monstres aient agi")
      .setRequired(true)
      .addChoices(
        { name: "Tick 3", value: 3 },
        { name: "Tick 4", value: 4 },
        { name: "Tick 5", value: 5 },
        { name: "Tick 6", value: 6 },
        { name: "Tick 7", value: 7 }
      )
  )
  .addIntegerOption((option) =>
    option
      .setName("leader")
      .setDescription("Quel monstre porte le leader skill de Vitesse d'équipe (s'applique aux 3)")
      .addChoices(
        { name: "Monstre 1", value: 1 },
        { name: "Monstre 2", value: 2 },
        { name: "Monstre 3", value: 3 }
      )
  )
  .addStringOption((option) =>
    option
      .setName("mode")
      .setDescription("Mode de jeu (détermine le taux de tick). Défaut : Siège")
      .addChoices(
        { name: "Siège / Guerre de guilde", value: "siege" },
        { name: "Raid", value: "raid" },
        { name: "RTA", value: "rta" }
      )
  )
  .addStringOption((option) =>
    option
      .setName("element_1")
      .setDescription("Élément du monstre 1 (si le nom existe dans plusieurs éléments)")
      .addChoices(...ELEMENT_CHOICES)
  )
  .addStringOption((option) =>
    option
      .setName("element_2")
      .setDescription("Élément du monstre 2 (si le nom existe dans plusieurs éléments)")
      .addChoices(...ELEMENT_CHOICES)
  )
  .addStringOption((option) =>
    option
      .setName("element_3")
      .setDescription("Élément du monstre 3 (si le nom existe dans plusieurs éléments)")
      .addChoices(...ELEMENT_CHOICES)
  );

export async function autocomplete(interaction) {
  const focused = interaction.options.getFocused(true);
  const suggestions = await searchMonsterNames(focused.value);
  await interaction.respond(
    suggestions.map((s) => ({ name: s.label, value: s.value }))
  );
}

export async function execute(interaction) {
  await interaction.deferReply();

  const mode = interaction.options.getString("mode") ?? DEFAULT_MODE;
  const tickSize = TICK_SIZES[mode];
  const tick = interaction.options.getInteger("tick", true);
  const leaderSlot = interaction.options.getInteger("leader");

  const slots = [1, 2, 3].map((i) => ({
    order: i,
    name: interaction.options.getString(`monstre_${i}`, true),
    element: interaction.options.getString(`element_${i}`) ?? undefined,
  }));

  const looked = [];
  for (const slot of slots) {
    try {
      const found = await fetchMonsterBaseSpeed(slot.name, slot.element);
      looked.push({
        ...slot,
        baseSpd: found.speed,
        resolvedName: found.name,
        resolvedElement: found.element,
        leaderSkill: found.leaderSkill,
      });
    } catch (error) {
      const message =
        error instanceof MonsterLookupError
          ? error.message
          : `Erreur inattendue en cherchant "${slot.name}".`;
      await interaction.editReply(`❌ Monstre ${slot.order} : ${message}`);
      return;
    }
  }

  let leaderBonusPct = 0;
  let leaderInfo = null;
  if (leaderSlot) {
    const leaderMonster = looked.find((m) => m.order === leaderSlot);
    const skill = leaderMonster.leaderSkill;
    if (!skill) {
      await interaction.editReply(
        `❌ ${leaderMonster.resolvedName} n'a pas de leader skill.`
      );
      return;
    }
    if (skill.attribute !== "Attack Speed") {
      await interaction.editReply(
        `❌ Le leader skill de ${leaderMonster.resolvedName} n'est pas un bonus de Vitesse (c'est "${skill.attribute}"). Choisis un autre monstre comme leader.`
      );
      return;
    }
    leaderBonusPct = skill.amount;
    leaderInfo = { name: leaderMonster.resolvedName, ...skill };
  }

  const tuned = tuneTeamOrder(looked, tick, tickSize, leaderBonusPct);
  const modeLabel = { siege: "Siège / Guerre de guilde", raid: "Raid", rta: "RTA" }[mode];

  const leaderLine = leaderInfo
    ? `**Leader :** ${leaderInfo.name} (+${leaderInfo.amount}% Vitesse, zone : ${leaderInfo.area}${
        leaderInfo.element ? ` ${leaderInfo.element}` : ""
      } — vérifie qu'elle s'applique en ${modeLabel})\n`
    : "**Leader :** aucun (0% de bonus d'équipe)\n";

  const embed = new EmbedBuilder()
    .setTitle("Speed Tuning — Défense (3 monstres)")
    .setDescription(
      `**Mode :** ${modeLabel} (tick = ${parseFloat((tickSize * 100).toFixed(2))}%)\n` +
        `**Tick visé :** ${tick}\n` +
        leaderLine +
        "Base SPD : [SWARFARM](https://swarfarm.com)"
    )
    .setColor(0x5865f2)
    .setFooter({
      text: "SPD de rune = SPD sur runes/artefacts à poser pour agir dans cet ordre, à ce tick",
    });

  for (const row of tuned) {
    const runeText = row.alreadyMet ? "déjà atteint ✅" : `**${row.rune}**`;
    embed.addFields({
      name: `${ORDER_EMOJI[row.order - 1]} ${row.resolvedName} (${row.resolvedElement})`,
      value:
        `SPD de base : ${row.baseSpd}${row.bonus > 0 ? ` (+${row.bonus} leader)` : ""}\n` +
        `SPD cible : ${row.target}\n` +
        `SPD de rune à poser : ${runeText}`,
    });
  }

  await interaction.editReply({ embeds: [embed] });
}
