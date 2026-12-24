const {
  Client,
  GatewayIntentBits,
  Partials,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const config = require("./config.json");
const TOKEN = process.env.DISCORD_TOKEN;

if (!TOKEN) {
  console.error("Missing DISCORD_TOKEN environment variable.");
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

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

client.once("clientReady", () => {
  console.log(`تم تشغيل البوت: ${client.user.tag}`);
});

client.on("messageCreate", async message => {
  if (!message.guild || message.author.bot) return;
  if (message.content.trim() !== config.prefix + config.command) return;

  if (message.author.id !== message.guild.ownerId) {
    return message.reply("❌ هذا الأمر مخصص لمالك السيرفر فقط.");
  }

  const botMember = message.guild.members.me;
  if (!botMember) return message.reply("تعذر التحقق من صلاحيات البوت.");

  const required = [
    PermissionsBitField.Flags.ManageChannels,
    PermissionsBitField.Flags.ManageRoles,
    PermissionsBitField.Flags.ManageGuildExpressions,
  ];

  if (required.some(permission => !botMember.permissions.has(permission))) {
    return message.reply(
      "❌ أعطِ البوت صلاحيات Manage Channels وManage Roles وManage Expressions."
    );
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

  const confirmation = await message.reply({
    content:
      "⚠️ **تحذير نهائي!**\n" +
      "سيحاول البوت حذف القنوات النصية والصوتية والفئات والرتب القابلة للحذف والإيموجيات والاستكرات.\n\n" +
      "**الحذف نهائي ولا يمكن التراجع عنه.**\n" +
      "بعض العناصر المحمية لن يستطيع البوت حذفها.\n\n" +
      "هل أنت متأكد؟",
    components: [row],
  });

  const collector = confirmation.createMessageComponentCollector({
    time: config.confirmationTimeoutMs,
    max: 1,
    filter: interaction =>
      interaction.user.id === message.guild.ownerId &&
      ["wipe_confirm", "wipe_cancel"].includes(interaction.customId),
  });

  collector.on("collect", async interaction => {
    if (interaction.customId === "wipe_cancel") {
      return interaction.update({
        content: "✅ تم إلغاء العملية.",
        components: [],
      });
    }

    await interaction.update({
      content: "⏳ بدأت عملية الحذف...",
      components: [],
    });

    const result = {
      channels: 0,
      roles: 0,
      emojis: 0,
      stickers: 0,
      skippedRoles: 0,
      failed: 0,
    };

    async function remove(items, type, callback) {
      for (const item of items) {
        try {
          await item.delete("Server cleanup requested by server owner");
          callback();
          await sleep(config.actionDelayMs);
        } catch (error) {
          result.failed++;
          console.error(`فشل حذف ${type}:`, error.message);
        }
      }
    }

    try {
      // القنوات والفئات
      const channels = await message.guild.channels.fetch();
      await remove(
        [...channels.values()].filter(Boolean),
        "channel",
        () => result.channels++
      );

      // الرتب
      const roles = await message.guild.roles.fetch();
      const freshBotMember = await message.guild.members.fetchMe();
      const highest = freshBotMember.roles.highest.position;

      const deletableRoles = [...roles.values()].filter(role => {
        if (
          role.id === message.guild.id ||
          role.managed ||
          role.position >= highest
        ) {
          result.skippedRoles++;
          return false;
        }
        return true;
      });

      await remove(deletableRoles, "role", () => result.roles++);

      // الإيموجيات
      const emojis = await message.guild.emojis.fetch();
      await remove(
        [...emojis.values()],
        "emoji",
        () => result.emojis++
      );

      // الاستكرات
      const stickers = await message.guild.stickers.fetch();
      await remove(
        [...stickers.values()],
        "sticker",
        () => result.stickers++
      );

      const report =
        "✅ **انتهت عملية الحذف**\n\n" +
        `القنوات والفئات: ${result.channels}\n` +
        `الرتب: ${result.roles}\n` +
        `الإيموجيات: ${result.emojis}\n` +
        `الاستكرات: ${result.stickers}\n` +
        `الرتب التي تم تخطيها: ${result.skippedRoles}\n` +
        `العناصر التي فشل حذفها: ${result.failed}`;

      try {
        await confirmation.edit({
          content: report,
          components: [],
        });
      } catch {
        await message.author.send(report).catch(() => {});
      }

      console.log(report);
    } catch (error) {
      console.error("خطأ أثناء الحذف:", error);
      await message.author.send(
        "⚠️ توقفت العملية بسبب خطأ. راجع سجلات الاستضافة."
      ).catch(() => {});
    }
  });

  collector.on("end", async collected => {
    if (collected.size > 0) return;

    await confirmation.edit({
      content: "⌛ انتهت مهلة التأكيد. لم يتم حذف أي شيء.",
      components: [],
    }).catch(() => {});
  });
});

client.login(TOKEN).catch(error => {
  console.error("فشل تسجيل الدخول:", error.message);
});
