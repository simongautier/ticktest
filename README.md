# SW Tick Bot

Bot Discord pour Summoners War: Sky Arena. Commande `/tick` : calcule la vitesse de runes minimale pour qu'un monstre agisse à un tick ATB donné (siège, raid, RTA).

## Formule

Chaque tick, un monstre gagne `vitesse_combat × taux_tick` % de barre ATB (taux : 7% en siège/guerre de guilde, 4.5% en raid, 1.5% en RTA). La vitesse totale requise pour agir en `n` ticks est `ceil(100 / (taux_tick × n))`. La vitesse de rune nécessaire est cette valeur moins `base_spd + floor(base_spd × lead_spd%)`.

## Installation (sur le VPS)

```bash
npm install
cp .env.example .env
```

Remplir `.env` :
- `DISCORD_TOKEN` : token du bot, récupéré sur https://discord.com/developers/applications
- `CLIENT_ID` : Application ID de la même page
- `GUILD_ID` (optionnel) : ID de ton serveur Discord, pour déployer la commande instantanément dessus pendant les tests. Sans ça, le déploiement est global (jusqu'à 1h de propagation).

Inviter le bot sur le serveur avec le scope `bot applications.commands` et la permission `Send Messages` (lien généré depuis l'onglet OAuth2 du portail développeur).

## Déployer les commandes slash

À refaire à chaque fois qu'une commande est ajoutée/modifiée :

```bash
npm run deploy-commands
```

## Lancer le bot

```bash
npm start
```

Pour le garder actif en permanence sur le VPS, utiliser pm2 :

```bash
npm install -g pm2
pm2 start src/index.js --name sw-tick-bot
pm2 save
pm2 startup
```

## Utilisation

`/tick base_spd:<vitesse de base> lead_spd:<bonus % cumulé> mode:<siège|raid|rta>`

Exemple : `/tick base_spd:101 lead_spd:19 mode:siège` renvoie un tableau tick → vitesse totale requise → vitesse de rune à poser.
