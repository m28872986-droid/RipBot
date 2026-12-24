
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
const raw = process.env.DISCORD_TOKEN;

console.log("التوكن موجود:", Boolean(raw));
console.log("الطول:", raw?.trim().length);
console.log(
  "فيه مسافات داخلية:",
  /\s/.test(raw?.trim() || "")
);
console.log(
  "يبدأ بـ Bot:",
  /^Bot\s/i.test(raw?.trim() || "")
);

const TOKEN = raw?.trim();

if (!TOKEN) {
  throw new Error("DISCORD_TOKEN غير موجود في Startup Variables");
}

if (/\s/.test(TOKEN)) {
  throw new Error("التوكن يحتوي على مسافات أو أسطر داخلية. انسخه من جديد.");
}

if (/^Bot\s/i.test(TOKEN)) {
  throw new Error("احذف Bot من بداية التوكن.");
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
  console.log(`تم تشغيل البوت: ${client.user.tag}`);
});

client.on("messageCreate", async (message) => {
  try {
    if (!message.guild || message.author.bot) return;
    if (message.guild.id !== config.GUILD_ID) return;
    if (message.content.trim() !== `${PREFIX}حذف`) return;

    // مالك السيرفر فقط
    if (message.author.id !== message.guild.ownerId) {
      return message.reply("⛔ الأمر مخصص لمالك السيرفر فقط.");
    }

    const me = message.guild.members.me;

    if (
      !me ||
      !me.permissions.has(PermissionsBitField.Flags.Administrator)
    ) {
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
        "هذا إصدار تجريبي يعرض التأكيد فقط ولا ينفذ الحذف.\n\n" +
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

      if (interaction.customId === "wipe_confirm") {
        collector.stop("confirmed");

        return interaction.update({
          content: "تم استلام التأكيد. لم يُنفذ أي حذف.",
          components: []
        });
      }
    });

    collector.on("end", async (_, reason) => {
      if (reason === "time") {
        try {
          await prompt.edit({
            content: "انتهت مهلة التأكيد.",
            components: []
          });
        } catch (error) {
          console.error("تعذر تحديث رسالة التأكيد:", error.message);
        }
      }
    });

  } catch (error) {
    console.error("حدث خطأ:", error);
  }
});

// تسجيل الدخول
client.login(TOKEN).catch((error) => {
  console.error("فشل تسجيل الدخول:", error.message);
});
