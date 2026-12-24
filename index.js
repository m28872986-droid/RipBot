const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const config = require("./config.json");

if (!config.TOKEN || config.TOKEN === "PUT_BOT_TOKEN_HERE") {
  throw new Error("ضع توكن البوت في config.json");
}
if (!config.GUILD_ID || config.GUILD_ID === "PUT_SERVER_ID_HERE") {
  throw new Error("ضع ID السيرفر في config.json");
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
  if (!message.guild || message.author.bot) return;
  if (message.guild.id !== config.GUILD_ID) return;
  if (message.content.trim() !== `${PREFIX}حذف`) return;

  // لا يُسمح إلا لمالك السيرفر نفسه.
  if (message.author.id !== message.guild.ownerId) {
    return message.reply("⛔ هذا الأمر مخصص لمالك السيرفر فقط.");
  }

  const me = message.guild.members.me;
  if (!me || !me.permissions.has(PermissionsBitField.Flags.Administrator)) {
    return message.reply("⛔ أعطِ البوت صلاحية Administrator حتى يستطيع إدارة العناصر المسموح بها.");
  }

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`wipe_confirm_${message.author.id}`)
      .setLabel("تأكيد الحذف")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(`wipe_cancel_${message.author.id}`)
      .setLabel("إلغاء")
      .setStyle(ButtonStyle.Secondary)
  );

  const prompt = await message.reply({
    content:
      "⚠️ **تحذير: عملية مدمّرة ولا يمكن التراجع عنها.**\n" +
      "سيحاول البوت حذف جميع القنوات النصية والصوتية والمنتديات والفئات، ثم الرتب التي تسمح صلاحيات البوت بحذفها.\n" +
      "سيتم استثناء رتبة @everyone والرتب المُدارة والرتب الأعلى من رتبة البوت.\n\n" +
      "هل أنت متأكد أنك تريد المتابعة؟",
    components: [row]
  });

  const collector = prompt.createMessageComponentCollector({ time: 30000 });

  collector.on("collect", async (interaction) => {
    if (interaction.user.id !== message.guild.ownerId) {
      return interaction.reply({
        content: "هذا التأكيد متاح لمالك السيرفر فقط.",
        ephemeral: true
      });
    }

    if (interaction.customId === `wipe_cancel_${message.author.id}`) {
      collector.stop("cancelled");
      return interaction.update({ content: "تم إلغاء العملية.", components: [] });
    }

    if (interaction.customId !== `wipe_confirm_${message.author.id}`) return;

    collector.stop("confirmed");
    await interaction.update({
      content: "بدأت العملية. قد يستغرق التنفيذ بعض الوقت حسب عدد العناصر...",
      components: []
    });

    const results = { channelsDeleted: 0, rolesDeleted: 0, failed: 0 };

    // حذف القنوات أولاً، بما فيها الفئات. Discord يرفض حذف ما لا تسمح به الصلاحيات.
    try {
      const channels = await message.guild.channels.fetch();
      for (const channel of channels.values()) {
        if (!channel) continue;
        try {
          await channel.delete("Server cleanup requested by server owner");
          results.channelsDeleted++;
        } catch (error) {
          results.failed++;
          console.error(`تعذر حذف القناة ${channel.id}:`, error.message);
        }
      }
    } catch (error) {
      console.error("خطأ أثناء جلب القنوات:", error);
      results.failed++;
    }

    // حذف الرتب التي يستطيع البوت إدارتها فقط.
    try {
      const roles = await message.guild.roles.fetch();
      const botMember = await message.guild.members.fetchMe();

      const deletableRoles = [...roles.values()]
        .filter(role =>
          role.id !== message.guild.id &&
          !role.managed &&
          role.editable &&
          role.position < botMember.roles.highest.position
        )
        .sort((a, b) => a.position - b.position);

      for (const role of deletableRoles) {
        try {
          await role.delete("Server cleanup requested by server owner");
          results.rolesDeleted++;
        } catch (error) {
          results.failed++;
          console.error(`تعذر حذف الرتبة ${role.id}:`, error.message);
        }
      }
    } catch (error) {
      console.error("خطأ أثناء جلب الرتب:", error);
      results.failed++;
    }

    const summary =
      `✅ انتهت العملية.\n` +
      `القنوات المحذوفة: **${results.channelsDeleted}**\n` +
      `الرتب المحذوفة: **${results.rolesDeleted}**\n` +
      `العناصر التي تعذر حذفها: **${results.failed}**\n\n` +
      `ملاحظة: Discord يمنع حذف @everyone والرتب المُدارة والرتب الأعلى من رتبة البوت.`;

    try {
      await prompt.edit({ content: summary, components: [] });
    } catch (error) {
      console.error("تعذر تحديث رسالة النتيجة:", error);
    }
  });

  collector.on("end", async (_collected, reason) => {
    if (reason === "time") {
      try {
        await prompt.edit({ content: "انتهت مهلة التأكيد. لم يتم تنفيذ الحذف.", components: [] });
      } catch {}
    }
  });
});

client.login(process.env.TOKEN);
