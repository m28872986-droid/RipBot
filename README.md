# Yovn Server Tools

## Setup
1. Install Node.js 22 or newer.
2. Run `npm install`.
3. Set `DISCORD_TOKEN` in your hosting provider's environment variables.
4. Edit `config.json` and add trusted administrator Discord user IDs to `adminIds`.
5. Invite the bot with the required permissions and enable the **Message Content Intent** in the Discord Developer Portal.
6. Run `npm start`.

## Command
- `!حذف` — displays a server inventory and a non-destructive cleanup plan.

## Safety
This starter deliberately does not perform bulk destructive deletion. It keeps the owner, members, audit log, and core server settings untouched. Review each proposed category and make backups before any manual cleanup.
