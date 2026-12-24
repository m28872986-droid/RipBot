
const {
  Client,
  GatewayIntentBits,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionsBitField
} = require("discord.js");

// حط توكن البوت هنا
const TOKEN = "PUT_BOT_TOKEN_HERE";

const PREFIX = "!";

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
  if (!message.guild || message.author.bot) return;
  if (message.content.trim() !== `${PREFIX}حذف`) return;

  // مالك السيرفر فقط
  if (message.author.id !== message.guild.ownerId) {
    return message.reply("❌ الأمر مخصص لمالك السيرفر فقط.");
  }

  const botMember = message.guild.members.me;

  if (!botMember.permissions.has(PermissionsBitField.Flags.Administrator)) {
    return message.reply("❌ البوت يحتاج صلاحية Administrator.");
  }

  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("confirm_delete")
      .setLabel("تأكيد الحذف")
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId("cancel_delete")
      .setLabel("إلغاء")
      .setStyle(ButtonStyle.Secondary)
  );

  const confirmation = await message.reply({
    content:
      "⚠️ **تحذير!**\n" +
      "سيتم حذف القنوات والفئات والرتب القابلة للحذف والإيموجيات والاستكرات.\n" +
      "**العملية نهائية ولا يمكن التراجع عنها!**",
    components: [buttons]
  });

  const collector = confirmation.createMessageComponentCollector({
    time: 30000,
    max: 1
  });

  collector.on("collect", async (interaction) => {
    if (interaction.user.id !== message.guild.ownerId) {
      return interaction.reply({
        content: "❌ مالك السيرفر فقط يستطيع التأكيد.",
        ephemeral: true
      });
    }

    if (interaction.customId === "cancel_delete") {
      return interaction.update({
        content: "تم إلغاء العملية.",
        components: []
      });
    }

    await interaction.update({
      content: "⏳ جاري تنفيذ العملية...",
      components: []
    });

    const guild = message.guild;
    const failed = [];

    await Promise.allSettled([
      guild.channels.fetch(),
      guild.roles.fetch(),
      guild.emojis.fetch(),
      guild.stickers.fetch()
    ]);

    // حذف القنوات والفئات
    const channels = [...guild.channels.cache.values()];

    for (const channel of channels.filter(
      c => c.type !== ChannelType.GuildCategory
    )) {
      try {
        await channel.delete("Server wipe");
      } catch (e) {
        failed.push(`قناة ${channel.name}`);
      }
    }

    for (const channel of channels.filter(
      c => c.type === ChannelType.GuildCategory
    )) {
      try {
        await channel.delete("Server wipe");
      } catch (e) {
        failed.push(`فئة ${channel.name}`);
      }
    }

    // حذف الرتب القابلة للإدارة
    for (const role of [...guild.roles.cache.values()]) {
      if (
        role.id === guild.id ||
        role.managed ||
        !role.editable
      ) continue;

      try {
        await role.delete("Server wipe");
      } catch (e) {
        failed.push(`رتبة ${role.name}`);
      }
    }

    // حذف الإيموجيات
    for (const emoji of [...guild.emojis.cache.values()]) {
      try {
        await emoji.delete("Server wipe");
      } catch (e) {
        failed.push(`إيموجي ${emoji.name}`);
      }
    }

    // حذف الاستكرات
    for (const sticker of [...guild.stickers.cache.values()]) {
      try {
        await sticker.delete("Server wipe");
      } catch (e) {
        failed.push(`استكر ${sticker.name}`);
      }
    }

    const result =
      `✅ انتهت محاولة الحذف.\n` +
      `العناصر التي تعذر حذفها: ${failed.length}`;

    try {
      await interaction.followUp({
        content: result,
        ephemeral: true
      });
    } catch {
      console.log(result);
    }
  });
});

client.login(TOKEN).catch(error => {
  console.error("فشل تسجيل الدخول:", error.message);
});
