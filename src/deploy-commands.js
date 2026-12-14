import "dotenv/config";
import { REST, Routes } from "discord.js";
import * as tick from "./commands/tick.js";
import * as defteam from "./commands/defteam.js";

const commands = [tick.data.toJSON(), defteam.data.toJSON()];

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

const route = process.env.GUILD_ID
  ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
  : Routes.applicationCommands(process.env.CLIENT_ID);

try {
  console.log(`Déploiement de ${commands.length} commande(s)...`);
  await rest.put(route, { body: commands });
  console.log("Commandes déployées avec succès.");
} catch (error) {
  console.error(error);
  process.exit(1);
}
