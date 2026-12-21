const fs = require('node:fs');
const path = require('node:path');
const { REST } = require('@discordjs/rest');
const { Routes } = require('discord-api-types/v9');
const dotenv = require('dotenv');

dotenv.config();
const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;

if (!token) {
	throw new Error('DISCORD_TOKEN is required');
}
if (!clientId) {
    throw new Error('DISCORD_CLIENT_ID is required');
}


function getCommands(clientCommands, folderPath) {
	let commands = [];
	const commandFolders = fs.readdirSync(`./${folderPath}`);

	for (const folder of commandFolders) {
		const commandFiles = fs.readdirSync(`./${folderPath}/${folder}`).filter(file => file.endsWith('.js'));

		for (const file of commandFiles) {
			const commandPath = path.resolve(__dirname, folderPath, folder, file);
			const command = require(commandPath);
			command.filePath = commandPath;
			command.category = folder;

			if (command.data !== undefined) {
				clientCommands.set(command.data.name, command);
				commands.push(command.data.toJSON());
			}
		}
	}
	return commands;
}

module.exports = {
	deployCommands: async(guildId, guildName, clientCommands) => {
		const commands = getCommands(clientCommands, 'Guild Commands');

		const rest = new REST({ version: '9' }).setToken(token);
		
		try {
			await rest.put(
				Routes.applicationGuildCommands(clientId, guildId),
				{ body: commands },
			).then(() => console.log(`\nCommands deployed for "${guildName}" (${guildId})`));
		} catch (error) {
			console.error(error);
			throw error;
		}
	},

	deployGlobalCommands: async(clientCommands) => {
		const commands = getCommands(clientCommands, 'Global Commands');

		const rest = new REST({ version: '9' }).setToken(token);
	
		try {
			await rest.put(
				Routes.applicationCommands(clientId),
				{ body: commands },
			).then(() => console.log(`\nCommands deployed globally`));
		} catch (error) {
			console.error(error);
			throw error;
		}
	}
}

