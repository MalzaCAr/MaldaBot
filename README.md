# MaldaBot

Hi, this is my bot that's (at least so far) for personal use.
I mainly use it to learn new stuff. So far, the most impressive thing this bot can do is reminders.

## Installation

If you, for some reason, wanna give the bot a shot, I *am* selfhosting it so you'll have to reach out to me to ask, or you can build it from source.
I finally set up docker so it's much easier to set up than it was.

### 1. Make a bot
You'll have to manually create your own discord bot through the [Discord developer portal](https://discord.com/developers/applications). Fetch its **bot token** and **clientID**.

### 2. Docker compose
There is no docker image *yet*, so you'll have to build the app, but it doesn't really change much.
Here's the recommended `docker-compose.yml`:

```yaml
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${PGUSER}
      POSTGRES_PASSWORD: ${PGPASSWORD}
      POSTGRES_DB: ${PGDATABASE}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${PGUSER} -d ${PGDATABASE}"]
      interval: 5s
      timeout: 5s
      retries: 10

  bot:
    build: .
    restart: unless-stopped
    depends_on:
      db:
        condition: service_healthy
    environment:
      DISCORD_TOKEN: ${DISCORD_TOKEN}
      PGHOST: ${PGHOST}
      PGPORT: ${PGPORT}
      PGUSER: ${PGUSER}
      PGPASSWORD: ${PGPASSWORD}
      PGDATABASE: ${PGDATABASE}

volumes:
  postgres_data:
```

### 3. Make config.json and .env

Once you have your bot token and clientID, you'll have to make 2 more files where you'll store all the information the bot needs.
The files look like this:

#### config.json

```json
{
    "clientId": "<your_bot's_id>"
}
```

#### .env

```env
DISCORD_TOKEN=<your_bot_token>

PGUSER=maldabot
PGHOST=db
PGDATABASE=maldadb
PGPORT=5432
PGPASSWORD=<strong_pg_password>
```

### 4. Enjoy the bot

After all that, that's it really. The bot is simple enough so there're not many hoops you have to go through.

## Commands

This section will list all the bot's commands and what they do:

### Reminder commands

#### `addReminder (time: String, memo: String)`

- make a new reminder.
- `time`: The time when the reminder is supposed to trigger. Time is relative to when the command is called (so, in X hours).
- `memo`: The text displayed when the reminder triggers.

#### `showReminders`

- Shows all of users ongoing reminders.

#### `deleteRemidner (reminderid: Int)`

- Deletes a user's reminder.
- `reminderid`: see a reminder's id with `showReminders` and use it to delete it.

#### `setTimezone (timezone: String)`

- Sets the user timezone. Doesn't do anything *yet*
- `timezone`: select your timezone from a dropdown. 

### Admin stuff

#### `addKysMeme (memeurl: String)`

- Adds a meme to the bot's vast meme library. Kinda doesn't work atm I'll fix soon(tm)
- `memeurl`: the url to the image/gif.

#### `kys`

- Kills the bot. The bot also sends a random meme percieving it's horrible demise.

#### `reload (command: String)`

- Reloads a command, updating any changes you made while the bot is online.
- `command`: The name of the command.

### Fun shit

#### `kysMeme`

- The bot sends a random meme from it's vast meme library. Also kinda doesn't work atm don't worry about it

#### `ping`

- A simple ping command.
