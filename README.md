# Server Wipe Bot

## Setup
1. Upload and extract this ZIP in your hosting.
2. Set Startup Command to: `npm start` (or `node index.js`).
3. In Startup Variables, create `DISCORD_TOKEN` and paste the Bot Token only.
4. Open `config.json` and replace `PUT_YOUR_SERVER_ID_HERE` with your server ID.
5. Install dependencies with `npm install`.
6. Invite the bot with Administrator permission and enable the Message Content Intent in the Discord Developer Portal.

## Command
`!حذف`

Only the actual server owner can invoke and confirm it. The bot displays a confirmation prompt and times out after 30 seconds.

## Important
This is irreversible. It attempts to delete channels/categories, deletable roles, custom emojis, and stickers. Discord-managed roles, @everyone, and roles at or above the bot's highest role cannot be deleted. Some resources may fail due to Discord restrictions or API errors. Check hosting logs for the final counts.
