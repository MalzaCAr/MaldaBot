const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionFlagsBits, ApplicationIntegrationType, InteractionContextType } = require('discord-api-types/v10');
const { query, cmdInptToMs, nanoid, msToRelTime, getClient } = require('../../db/index');

module.exports = {
	data: new SlashCommandBuilder()
        .setName(`addreminder`)
        .setDescription(`Adds a new reminder.`)

        .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
        .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
        
        .addStringOption(option => option.setName('time')
        .setDescription('Due date (type "help" to see how to use this field)')
        .setRequired(true))
        
        .addStringOption(option => option.setName('memo')
        .setDescription('The text you want to be displayed when the reminder is due')
        .setRequired(true)),
        //.setDefaultMemberPermissions(PermissionFlagsBits.Administrator), //ppl in server are assholes lol

	async execute(interaction) {
        let reminderMemo = interaction.options.data.find(arg => arg.name === 'memo').value;
        let discID = interaction.user.id;
        let nickname = interaction.user.username;
        
        let channelID = null, ChannelName = null;
        let guildID = null, guildName = null;
        if (interaction.guild) {
            guildID = interaction.guild.id, guildName = interaction.guild.name;
            channelID = interaction.channelId, ChannelName = interaction.channel.name;
        }
        //no funny @everyone @here, or role pings
        const nonoterms = [/@everyone/i, /@here/i, /<@&\d+>/g]; 
        for (let nonoterm of nonoterms) {
            if (reminderMemo.search(nonoterm) != -1) {
                interaction.reply({content: `You really think you're slick`, ephemeral: true});
                return;
            }
        }

        //replaces any ping in the reminder with a ping of the command user, we do a little bit of trolling
        const mentionRegex = /<@\d+>/g;
        reminderMemo = reminderMemo.replace(mentionRegex, `<@${discID}>`); 

        let timeString = interaction.options.data.find(arg => arg.name === 'time').value; //example 1d6h30m

        if (timeString == "help") {
            await interaction.reply({content:"Type in a number followed by a keyword such as `minutes`, `mins`, `m` etc. \nThis command supports `minutes`, `hours`, `days` and `weeks`.", ephemeral: true});
            await interaction.followUp({content: "Example: '5 weeks 1 day 12 hours 30 mins', \nor: '5w1d12h30m'", ephemeral: true});
            return;
        }

        //this does the "the bot is thinking ..." so the command doesn't time out if the db is lagging or smth
        await interaction.deferReply(); 

        let futureDateMs = cmdInptToMs(timeString);

        //some idiot proofing :P
        if (futureDateMs <= 0) { 
            await interaction.editReply({content: "Wrong syntax in `time` field", ephemeral: true});
            return;
        }
        if (futureDateMs > 31556926000) {
            await interaction.editReply({content: "Sorry, the reminder can't be over 1 year into the future", ephemeral: true});
            return;
        }

        //DATABASE STUFF
        let res;
        let client = await getClient();
        try {
            await client.query('BEGIN');

            await client.query({
                text:"INSERT INTO users VALUES ($1, $2) ON CONFLICT (disc_id) DO NOTHING;", 
                values: [discID, nickname]
            });

            if (interaction.guild) {
                await client.query({
                    text: "INSERT INTO servers VALUES ($1, $2) ON CONFLICT (guild_id) DO NOTHING;",
                    values:[guildID, guildName]
                });
                
                await client.query({
                    text: "INSERT INTO channels VALUES ($1, $2, $3) ON CONFLICT (channel_id) DO NOTHING;",
                    values: [channelID, channelName, guildID]
                });

                await client.query({
                    text: "INSERT INTO users_servers VALUES ($1, $2) ON CONFLICT (disc_id, guild_id) DO NOTHING;",
                    values: [discID, guildID]
                });
            }

            await client.query('COMMIT');

            client.release();

        } catch(err) {
            await client.query('ROLLBACK');
            client.release();

            console.error(err);
            await interaction.editReply({content: "Something went wrong with setting the reply :(", ephemeral: true});
            return;
        }

        let reminderCap = 10; //the amount of reminders one can have at a time per server
        try {
            res = await query(`
                SELECT COUNT(*) FROM reminders r 
                JOIN Channels c ON r.channel_id = c.channel_id
                JOIN Servers s on c.guild_id = s.guild_id
                WHERE r.disc_id = $1 AND s.guild_id = $2
            `, [discID, guildID]);
        } catch (err) {
            console.error(err);
            await interaction.editReply({content: "Something went wrong with setting the reply :(", ephemeral: true});
            return;
        };

        if (res.rows[0].count >= reminderCap) {
            await interaction.editReply({content: `Sorry, you can't have more than ${reminderCap} reminders`, ephemeral: true});
            return;
        }

        let currentDate = new Date(Date.now())
        let dueDate = new Date(Date.now())
        dueDate.setTime(currentDate.getTime() + futureDateMs + 1000);

        //since my way of doing ids *can* result in primary key conflicts, this will try multiple times to insert
        for (let i = 0; true; i++) {
            try {
                let remid = Number(nanoid());
                res = await query("INSERT INTO reminders VALUES ($1, $2, $3, $4, $5)", 
                    [remid, reminderMemo, dueDate, channelID, discID]
                );
                break;
            } catch (err) {
                //code 2305 is "key already exists" error
                if (err.code == '23505' && i <= 10) {
                    console.error("Primary key conflict");
                    continue;
                }

                console.log(err);
                await interaction.editReply({content: "Something went wrong with setting the reminder. Try again later :(", ephemeral: true});
                return;
            }
        }

        interaction.editReply({content: `Reminder set to go off in ${msToRelTime(dueDate)}`});
	}
};