const fs = require('fs');
const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionFlagsBits } = require('discord-api-types/v10');
//https://discordjs.guide/command-handling/adding-features.html#reloading-commands
//this is not blatantly copied from mgram i swear

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reload')
        .setDescription('Reloads a command')
        .addStringOption(option => option
            .setName('command')
            .setDescription('Name of the command to reload')
            .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const commandName = interaction.options
            .getString('command', true)
            .toLowerCase();

        const command = interaction.client.commands.get(commandName);

        if (!command) {
            return interaction.reply({
                content: `There is no command named \`${commandName}\`.`,
                ephemeral: true,
            });
        }

        if (!command.filePath) {
            return interaction.reply({
                content: `I don't know the source file for \`${commandName}\`.`,
                ephemeral: true,
            });
        }

        try {
            const commandPath = require.resolve(command.filePath);
            delete require.cache[commandPath];

            const newCommand = require(commandPath);
            newCommand.filePath = commandPath;
            newCommand.category = command.category;

            interaction.client.commands.delete(commandName);
            interaction.client.commands.set(newCommand.data.name, newCommand);

            await interaction.reply({
                content: `Command \`${newCommand.data.name}\` was reloaded.`,
                ephemeral: true,
            });
        } catch (error) {
            console.error(error);
            await interaction.reply({
                content: `Failed to reload \`${commandName}\`.`,
                ephemeral: true,
            });
        }
    },
};