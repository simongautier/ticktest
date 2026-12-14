import { SlashCommandBuilder, EmbedBuilder } from "discord.js";
import {
  TICK_SIZES,
  DEFAULT_MODE,
  buildTickTable,
} from "../lib/speedCalc.js";

export const data = new SlashCommandBuilder()
  .setName("tick")
  .setDescription("Calcule la vitesse de runes nécessaire pour atteindre chaque tick ATB")
  .addIntegerOption((option) =>
    option
      .setName("base_spd")
      .setDescription("Vitesse de base du monstre (affichée sur la fiche du monstre, hors runes)")
      .setRequired(true)
      .setMinValue(0)
  )
  .addNumberOption((option) =>
    option
      .setName("lead_spd")
      .setDescription("Bonus de vitesse en %, tout cumulé (leader skill + tour + set, etc.)")
      .setRequired(true)
      .setMinValue(0)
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
  );

export async function execute(interaction) {
  const baseSpd = interaction.options.getInteger("base_spd", true);
  const leaderPct = interaction.options.getNumber("lead_spd", true);
  const mode = interaction.options.getString("mode") ?? DEFAULT_MODE;
  const tickSize = TICK_SIZES[mode];

  const rows = buildTickTable(baseSpd, leaderPct, tickSize);

  const header = `${"Tick".padStart(4)} ${"SpdReq".padStart(7)} ${"Rune".padStart(6)}`;
  const lines = rows.map(({ tick, required, rune, alreadyMet }) => {
    const tickCol = String(tick).padStart(4);
    const reqCol = String(required).padStart(7);
    const runeCol = (alreadyMet ? "OK" : String(rune)).padStart(6);
    return `${tickCol} ${reqCol} ${runeCol}`;
  });

  const modeLabel = { siege: "Siège / Guerre de guilde", raid: "Raid", rta: "RTA" }[mode];

  const embed = new EmbedBuilder()
    .setTitle("Speed Tuning — Tick ATB")
    .setDescription(
      `**Mode :** ${modeLabel} (tick = ${parseFloat((tickSize * 100).toFixed(2))}%)\n` +
        `**Base SPD :** ${baseSpd} — **Bonus % :** ${leaderPct}%\n\n` +
        "```\n" + header + "\n" + lines.join("\n") + "\n```"
    )
    .setColor(0x5865f2)
    .setFooter({ text: "Vitesse de rune = SPD sur runes/artefacts à poser pour agir à ce tick" });

  await interaction.reply({ embeds: [embed] });
}
