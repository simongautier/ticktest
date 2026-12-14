import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import { TICK_SIZES, DEFAULT_MODE } from "../lib/speedCalc.js";
import {
  fetchMonsterBaseSpeed,
  searchMonsterNames,
  MonsterLookupError,
} from "../lib/monsterApi.js";
import { tuneTeamOrder } from "../lib/teamTune.js";

const ORDER_EMOJI = ["1️⃣", "2️⃣", "3️⃣"];
const MODE_LABEL = "Siège / Guerre de guilde";

export const data = new SlashCommandBuilder()
  .setName("defteam")
  .setDescription("Speed tune une défense de 3 monstres (monstre 1 = leader), dans l'ordre de jeu voulu")
  .addStringOption((option) =>
    option
      .setName("monstre_1")
      .setDescription("Monstre qui joue en 1er — considéré comme le leader d'équipe")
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

  const tickSize = TICK_SIZES[DEFAULT_MODE];
  const tick = interaction.options.getInteger("tick", true);

  const slots = [1, 2, 3].map((i) => ({
    order: i,
    name: interaction.options.getString(`monstre_${i}`, true),
  }));

  const looked = [];
  for (const slot of slots) {
    try {
      const found = await fetchMonsterBaseSpeed(slot.name);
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

  const leaderMonster = looked[0];
  const leaderSkill = leaderMonster.leaderSkill;
  const hasSpeedLead = leaderSkill?.attribute === "Attack Speed";
  const leaderBonusPct = hasSpeedLead ? leaderSkill.amount : 0;

  const tuned = tuneTeamOrder(looked, tick, tickSize, leaderBonusPct);

  const leaderLine = hasSpeedLead
    ? `**Leader :** ${leaderMonster.resolvedName} (+${leaderSkill.amount}% Vitesse, zone : ${leaderSkill.area}${
        leaderSkill.element ? ` ${leaderSkill.element}` : ""
      })\n`
    : `**Leader :** ${leaderMonster.resolvedName} (pas de leader skill de Vitesse, bonus = 0%)\n`;

  const embed = new EmbedBuilder()
    .setTitle("Speed Tuning — Défense (3 monstres)")
    .setDescription(
      `**Mode :** ${MODE_LABEL} (tick = ${parseFloat((tickSize * 100).toFixed(2))}%)\n` +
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
