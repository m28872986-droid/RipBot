
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const config = require("./config.json");

// قراءة التوكن من الاستضافة
const DISCORD_TOKEN = process.env.DISCORD_TOKEN?.trim();

if (!DISCORD_TOKEN) {
  throw new Error("DISCORD_TOKEN غير موجود في Startup Variables");
}

if (!config.GUILD_ID) {
  throw new Error("GUILD_ID غير موجود في config.json");
}

const PREFIX = config.PREFIX || "!";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

client.once("ready", () => {
  console.log(`✅ تم تشغيل البوت: ${client.user.tag}`);
});

client.on("messageCreate", async (message) => {
  try {
    if (!message.guild || message.author.bot) return;
    if (message.guild.id !== config.GUILD_ID) return;
    if (message.content.trim() !== `${PREFIX}حذف`) return;

    if (message.author.id !== message.guild.ownerId) {
      return message.reply("⛔ الأمر لمالك السيرفر فقط.");
    }

    const botMember = message.guild.members.me;

    if (!botMember?.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("⛔ البوت يحتاج صلاحية Administrator.");
    }

    const buttons = new ActionRowBuilder().addComponents(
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
        "⚠️ **تحذير: حذف نهائي!**\n" +
        "سيتم حذف القنوات الصوتية والنصية والفئات والرتب القابلة للحذف والإيموجيات والاستكرات.\n" +
        "لن تُحذف الرتب المُدارة أو @everyone أو الرتب الأعلى من البوت.\n\n" +
        "**هل أنت متأكد؟**",
      components: [buttons]
    });

    const collector = prompt.createMessageComponentCollector({
      time: 30000
    });

    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== message.guild.ownerId) {
        return interaction.reply({
          content: "هذا الزر لمالك السيرفر فقط.",
          ephemeral: true
        });
      }

      if (interaction.customId === "wipe_cancel") {
        collector.stop("cancelled");
        return interaction.update({
          content: "تم إلغاء العملية.",
          components: []
        });
      }

      if (interaction.customId !== "wipe_confirm") return;

      collector.stop("confirmed");

      await interaction.update({
        content: "بدأت العملية. جارٍ تنفيذ الحذف...",
        components: []
      });

      const guild = message.guild;
      const counts = {
        channels: 0,
        roles: 0,
        emojis: 0,
        stickers: 0,
        failed: 0
      };

      const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

      // حذف القنوات والفئات
      try {
        const channels = await guild.channels.fetch();

        for (const channel of channels.values()) {
          if (!channel) continue;

          try {
            await channel.delete("Owner confirmed cleanup");
            counts.channels++;
            await delay(400);
          } catch (error) {
            counts.failed++;
            console.error("Channel:", error.message);
          }
        }
      } catch (error) {
        console.error("Channels:", error.message);
      }

      // حذف الرتب القابلة للإدارة
      try {
        const roles = await guild.roles.fetch();
        const bot = await guild.members.fetchMe();

        for (const role of roles.values()) {
          if (!role || role.id === guild.id || role.managed) continue;
          if (role.position >= bot.roles.highest.position) continue;

          try {
            await role.delete("Owner confirmed cleanup");
            counts.roles++;
            await delay(400);
          } catch (error) {
            counts.failed++;
            console.error("Role:", error.message);
          }
        }
      } catch (error) {
        console.error("Roles:", error.message);
      }

      // حذف الإيموجيات
      try {
        const emojis = await guild.emojis.fetch();

        for (const emoji of emojis.values()) {
          try {
            await emoji.delete("Owner confirmed cleanup");
            counts.emojis++;
            await delay(400);
          } catch (error) {
            counts.failed++;
            console.error("Emoji:", error.message);
          }
        }
      } catch (error) {
        console.error("Emojis:", error.message);
      }

      // حذف الاستكرات
      try {
        const stickers = await guild.stickers.fetch();

        for (const sticker of stickers.values()) {
          try {
            await sticker.delete("Owner confirmed cleanup");
            counts.stickers++;
            await delay(400);
          } catch (error) {
            counts.failed++;
            console.error("Sticker:", error.message);
          }
        }
      } catch (error) {
        console.error("Stickers:", error.message);
      }

      console.log("نتيجة الحذف:", counts);
    });

    collector.on("end", async (_, reason) => {
      if (reason === "time") {
        try {
          await prompt.edit({
            content: "انتهت مهلة التأكيد.",
            components: []
          });
        } catch {}
      }
    });

  } catch (error) {
    console.error("Command error:", error);
  }
});

// تسجيل الدخول
client.login(DISCORD_TOKEN).catch(error => {
  console.error("فشل تسجيل الدخول:", error.message);
});
