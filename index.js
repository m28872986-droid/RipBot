
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const config = require("./config.json");

const TOKEN = process.env.DISCORD_TOKEN;

if (!TOKEN) {
  throw new Error("TOKEN غير موجود في Startup Variables");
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

    // مالك السيرفر فقط
    if (message.author.id !== message.guild.ownerId) {
      return message.reply("⛔ هذا الأمر مخصص لمالك السيرفر فقط.");
    }

    const me = message.guild.members.me;

    if (!me || !me.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("⛔ البوت يحتاج صلاحية Administrator.");
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("wipe_confirm")
        .setLabel("تأكيد")
        .setStyle(ButtonStyle.Danger),

      new ButtonBuilder()
        .setCustomId("wipe_cancel")
        .setLabel("إلغاء")
        .setStyle(ButtonStyle.Secondary)
    );

    const prompt = await message.reply({
      content:
        "⚠️ **تحذير: عملية حذف نهائية!**\n" +
        "سيتم حذف القنوات والفئات والرتب التي يستطيع البوت إدارتها.\n" +
        "لن يتم حذف @everyone أو الرتب المُدارة أو الرتب الأعلى من البوت.\n\n" +
        "هل أنت متأكد؟",
      components: [row]
    });

    const collector = prompt.createMessageComponentCollector({
      time: 30000
    });

    collector.on("collect", async (interaction) => {
      if (interaction.user.id !== message.guild.ownerId) {
        return interaction.reply({
          content: "هذا التأكيد لمالك السيرفر فقط.",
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
        content: "تم استلام التأكيد. لن ينفذ البوت حذفًا شاملًا تلقائيًا.",
        components: []
      });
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
    console.error("حدث خطأ:", error);
  }
});

const TOKEN = process.env.DISCORD_TOKEN?.trim();

if (!TOKEN) {
  throw new Error("DISCORD_TOKEN غير موجود في الاستضافة");
}

client.login(TOKEN).catch(error => {
  console.error("فشل تسجيل دخول البوت:", error.message);
});
