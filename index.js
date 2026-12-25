const {
  Client,
  GatewayIntentBits,
  Partials,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ChannelType,
  PermissionFlagsBits,
} = require("discord.js");

// قراءة التوكن من EuizHost
const TOKEN = process.env.DISCORD_TOKEN?.trim();

console.log("TOKEN EXISTS:", Boolean(TOKEN));

if (!TOKEN) {
  console.error("❌ DISCORD_TOKEN غير موجود!");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
});

client.once("clientReady", () => {
  console.log(`✅ تم تشغيل البوت: ${client.user.tag}`);
});

// أمر الحذف
client.on("messageCreate", async (message) => {
  if (!message.guild || message.author.bot) return;
  if (message.content !== "!حذف") return;

  if (message.author.id !== message.guild.ownerId) {
    return message.reply("❌ هذا الأمر لمالك السيرفر فقط.");
  }

  const embed = new EmbedBuilder()
    .setColor("#8B5CF6")
    .setTitle("🗑️ لوحة إدارة الحذف")
    .setDescription(
      "اختر نوع العناصر التي تريد إدارتها.\nلن يتم حذف أي شيء بمجرد فتح القائمة."
    );

  const menu = new StringSelectMenuBuilder()
    .setCustomId("delete_select")
    .setPlaceholder("اختر نوع العناصر")
    .addOptions(
      {
        label: "القنوات النصية",
        value: "text",
      },
      {
        label: "القنوات الصوتية",
        value: "voice",
      },
      {
        label: "الكاتيجوري",
        value: "category",
      },
      {
        label: "الإيموجيات",
        value: "emoji",
      },
      {
        label: "الاستكرات",
        value: "sticker",
      }
    );

  const row = new ActionRowBuilder().addComponents(menu);

  await message.reply({
    embeds: [embed],
    components: [row],
  });
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isStringSelectMenu()) return;
  if (interaction.customId !== "delete_select") return;

  if (interaction.user.id !== interaction.guild.ownerId) {
    return interaction.reply({
      content: "❌ هذا الخيار لمالك السيرفر فقط.",
      ephemeral: true,
    });
  }

  const type = interaction.values[0];

  const labels = {
    text: "القنوات النصية",
    voice: "القنوات الصوتية",
    category: "الكاتيجوري",
    emoji: "الإيموجيات",
    sticker: "الاستكرات",
  };

  await interaction.reply({
    content: `اخترت: **${labels[type]}**.\nلم يتم حذف أي عنصر. أرسل طلبًا محددًا إذا أردت متابعة إدارة هذا النوع.`,
    ephemeral: true,
  });
});

client.on("error", (error) => {
  console.error("Discord Error:", error.message);
});

client.login(TOKEN).catch((error) => {
  console.error("❌ فشل تسجيل الدخول:", error.message);
});
