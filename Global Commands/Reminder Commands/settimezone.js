const { SlashCommandBuilder } = require('@discordjs/builders');
const {
    ApplicationIntegrationType,
    InteractionContextType,
} = require('discord-api-types/v10');

const timeZones = [ ...Intl.supportedValuesOf('timeZone') ];
const { query } = require('../../db/index');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('settimezone')
        .setDescription('Set your timezone for reminders.')
        .setIntegrationTypes(
            ApplicationIntegrationType.GuildInstall,
            ApplicationIntegrationType.UserInstall
        )
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel
        )
        .addStringOption(option =>
            option
                .setName('timezone')
                .setDescription('Search for your timezone')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    async autocomplete(interaction) {
        const search = interaction.options.getFocused()
            .trim()
            .toLowerCase()
            .replaceAll('_', ' ');

        const matches = timeZones
            .filter(timeZone => {
                const city = timeZone
                    .split('/')
                    .at(-1)
                    .replaceAll('_', ' ')
                    .toLowerCase();

                return timeZone.toLowerCase().includes(search) ||
                    city.includes(search);
            })
            .slice(0, 25);

        await interaction.respond(
            matches.map(timeZone => ({
                name: timeZone,
                value: timeZone,
            }))
        );
    },

    async execute(interaction) {
        const timeZone = interaction.options.getString('timezone', true);
        const discID = interaction.user.id;

        // Autocomplete suggests valid values, but still validate submitted input.
        try {
            new Intl.DateTimeFormat('en-US', { timeZone });
        } catch {
            await interaction.reply({
                content: 'Please choose a valid timezone from the suggestions.',
                ephemeral: true,
            });
            return;
        }

        // TODO: Save timeZone for interaction.user.id in the database.
        try {
            await query(
                `INSERT INTO Users (disc_id, nickname, timezone) VALUES ($1, $2, $3) 
                ON CONFLICT (disc_id) DO UPDATE SET timezone = EXCLUDED.timezone;`,
                [discID, interaction.user.username, timeZone]
            );
        } catch (err) {
            console.error('Error updating timezone:', err);
            await interaction.reply({
                content: 'An error occurred while updating your timezone.',
                ephemeral: true,
            });
            return;
        }

        await interaction.reply({
            content: `Timezone selected: \`${timeZone}\``,
            ephemeral: true,
        });
    },
};