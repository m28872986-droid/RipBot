const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const config = require("./config.json");
const DISCORD_TOKEN = process.env.DISCORD_TOKEN;

if (!DISCORD_TOKEN) {
  throw new Error("DISCORD_TOKEN is missing from hosting Startup Variables.");
}
if (/\s/.test(DISCORD_TOKEN.trim())) {
  throw new Error("DISCORD_TOKEN contains whitespace. Copy the Bot Token again.");
}
if (!config.GUILD_ID || config.GUILD_ID === "PUT_YOUR_SERVER_ID_HERE") {
  throw new Error("Put your server ID in config.json.");
}

const PREFIX = config.PREFIX || "!";
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

client.once("ready", () => {
  console.log(`Bot online: ${client.user.tag}`);
});

client.on("messageCreate", async (message) => {
  if (!message.guild || message.author.bot) return;
  if (message.guild.id !== config.GUILD_ID) return;
  if (message.content.trim() !== `${PREFIX}حذف`) return;

  // Strictly restrict the command to the actual server owner.
  if (message.author.id !== message.guild.ownerId) {
    await message.reply("⛔ هذا الأمر مخصص لمالك السيرفر فقط.");
    return;
  }

  const botMember = message.guild.members.me;
  if (!botMember ||
      !botMember.permissions.has(PermissionsBitField.Flags.Administrator)) {
    await message.reply("⛔ امنح البوت صلاحية Administrator أولاً.");
    return;
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("wipe_confirm")
      .setLabel("تأكيد الحذف")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId("wipe_cancel")
      .setLabel("إلغاء")
      .setStyle(ButtonStyle.Secondary)
  );

  const prompt = await message.reply({
    content:
      "⚠️ **تحذير: هذا الإجراء نهائي ولا يمكن التراجع عنه.**\n" +
      "سيحاول حذف جميع القنوات النصية والصوتية والفئات، والرتب القابلة للحذف، " +
      "والإيموجيات والاستكرات في هذا السيرفر.\n" +
      "سيتم استثناء @everyone والرتب المُدارة والرتب الأعلى من رتبة البوت.\n\n" +
      "**هل أنت متأكد أنك تريد المتابعة؟**",
    components: [row]
  });

  const collector = prompt.createMessageComponentCollector({ time: 30000 });

  collector.on("collect", async (interaction) => {
    if (interaction.user.id !== message.guild.ownerId) {
      await interaction.reply({
        content: "هذا التأكيد مخصص لمالك السيرفر فقط.",
        ephemeral: true
      });
      return;
    }

    if (interaction.customId === "wipe_cancel") {
      collector.stop("cancelled");
      await interaction.update({
        content: "تم إلغاء العملية. لم يتم حذف أي شيء.",
        components: []
      });
      return;
    }

    if (interaction.customId !== "wipe_confirm") return;

    collector.stop("confirmed");
    await interaction.update({
      content: "بدأت العملية. قد تختفي هذه الرسالة عند حذف قناتها.",
      components: []
    });

    const guild = message.guild;
    const counts = { channels: 0, roles: 0, emojis: 0, stickers: 0, failed: 0 };

    // Delete channels (including text, voice, categories, threads where API permits).
    try {
      const channels = await guild.channels.fetch();
      for (const channel of channels.values()) {
        if (!channel) continue;
        try {
          await channel.delete("Owner-confirmed server cleanup");
          counts.channels++;
          await wait(350);
        } catch (error) {
          counts.failed++;
          console.error(`Channel delete failed (${channel.id}):`, error.message);
        }
      }
    } catch (error) {
      console.error("Could not fetch channels:", error.message);
      counts.failed++;
    }

    // Delete custom roles below the bot's highest role.
    try {
      const roles = await guild.roles.fetch();
      const freshBotMember = await guild.members.fetchMe();
      const botHighest = freshBotMember.roles.highest;

      for (const role of roles.values()) {
        if (!role || role.id === guild.id || role.managed) continue;
        if (role.position >= botHighest.position) continue;

        try {
          await role.delete("Owner-confirmed server cleanup");
          counts.roles++;
          await wait(350);
        } catch (error) {
          counts.failed++;
          console.error(`Role delete failed (${role.id}):`, error.message);
        }
      }
    } catch (error) {
      console.error("Could not process roles:", error.message);
      counts.failed++;
    }

    // Delete custom emojis.
    try {
      const emojis = await guild.emojis.fetch();
      for (const emoji of emojis.values()) {
        try {
          await emoji.delete("Owner-confirmed server cleanup");
          counts.emojis++;
          await wait(350);
        } catch (error) {
          counts.failed++;
          console.error(`Emoji delete failed (${emoji.id}):`, error.message);
        }
      }
    } catch (error) {
      console.error("Could not process emojis:", error.message);
      counts.failed++;
    }

    // Delete custom stickers.
    try {
      const stickers = await guild.stickers.fetch();
      for (const sticker of stickers.values()) {
        try {
          await sticker.delete("Owner-confirmed server cleanup");
          counts.stickers++;
          await wait(350);
        } catch (error) {
          counts.failed++;
          console.error(`Sticker delete failed (${sticker.id}):`, error.message);
        }
      }
    } catch (error) {
      console.error("Could not process stickers:", error.message);
      counts.failed++;
    }

    console.log("Server cleanup finished:", counts);
  });

  collector.on("end", async (_, reason) => {
    if (reason === "time") {
      try {
        await prompt.edit({
          content: "انتهت مهلة التأكيد. لم يتم حذف أي شيء.",
          components: []
        });
      } catch {}
    }
  });
});

client.login(DISCORD_TOKEN.trim()).catch((error) => {
  console.error("Discord login failed:", error.message);
  process.exitCode = 1;
});
