const {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionsBitField
} = require("discord.js");

const config = require("./config.json");

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error("Missing DISCORD_TOKEN environment variable.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel]
});

const PREFIX = config.prefix || "!";
const COLOR = Number(config.embedColor || 0xA78BFA);
const pending = new Map();

function isOwnerOrAdmin(message) {
  const userIsConfigured = Array.isArray(config.adminIds) &&
    config.adminIds.includes(message.author.id);
  const userIsDiscordAdmin = message.member?.permissions.has(
    PermissionsBitField.Flags.Administrator
  );
  return Boolean(userIsConfigured || userIsDiscordAdmin);
}

function makeEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: config.footer || "Yovn Server Tools" })
    .setTimestamp();
}

function summarizeGuild(guild) {
  const channels = guild.channels.cache;
  const roles = guild.roles.cache.filter(role => role.id !== guild.id && !role.managed);
  const emojis = guild.emojis.cache;
  const stickers = guild.stickers.cache;

  const text = channels.filter(c => c.type === ChannelType.GuildText).size;
  const voice = channels.filter(c => c.type === ChannelType.GuildVoice).size;
  const categories = channels.filter(c => c.type === ChannelType.GuildCategory).size;
  const other = channels.size - text - voice - categories;

  return [
    `**القنوات النصية:** ${text}`,
    `**القنوات الصوتية:** ${voice}`,
    `**التصنيفات:** ${categories}`,
    `**القنوات الأخرى:** ${other}`,
    `**الرولات القابلة للإدارة:** ${roles.size}`,
    `**الإيموجيات:** ${emojis.size}`,
    `**الاستكرات:** ${stickers.size}`,
    "",
    "هذه معاينة فقط؛ لم يتم حذف أي شيء."
  ].join("\n");
}

client.on(Events.MessageCreate, async message => {
  if (!message.guild || message.author.bot) return;
  const content = message.content.trim();
  if (!content.toLowerCase().startsWith(`${PREFIX}حذف`)) return;

  if (!isOwnerOrAdmin(message)) return;

  const me = message.guild.members.me;
  if (!me?.permissions.has(PermissionsBitField.Flags.ManageChannels) ||
      !me.permissions.has(PermissionsBitField.Flags.ManageRoles) ||
      !me.permissions.has(PermissionsBitField.Flags.ManageEmojisAndStickers)) {
    return message.reply(
      "ما عندي كل الصلاحيات المطلوبة. أحتاج Manage Channels وManage Roles وManage Emojis and Stickers."
    );
  }

  const existing = pending.get(message.guild.id);
  if (existing && existing.expiresAt > Date.now()) {
    return message.reply("يوجد طلب تنظيف مفتوح بالفعل. أكمل الطلب الحالي أو انتظر انتهاءه.");
  }

  const embed = makeEmbed(
    "معاينة تنظيف السيرفر",
    summarizeGuild(message.guild) +
    "\n\n**التنفيذ غير شامل لكل إعدادات السيرفر.** لن أحذف مالك السيرفر أو حسابات الأعضاء أو إعدادات المجتمع أو سجل التدقيق."
  );

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`reset_preview:${message.guild.id}:${message.author.id}`)
      .setLabel("عرض مراحل التنظيف")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`reset_cancel:${message.guild.id}:${message.author.id}`)
      .setLabel("إلغاء")
      .setStyle(ButtonStyle.Secondary)
  );

  pending.set(message.guild.id, {
    userId: message.author.id,
    expiresAt: Date.now() + 5 * 60 * 1000
  });

  await message.reply({ embeds: [embed], components: [row] });
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isButton()) return;
  const [action, guildId, userId] = interaction.customId.split(":");
  if (!action.startsWith("reset_")) return;

  if (interaction.guildId !== guildId || interaction.user.id !== userId) {
    return interaction.reply({ content: "هذا الطلب ليس لك.", ephemeral: true });
  }

  const request = pending.get(guildId);
  if (!request || request.userId !== interaction.user.id || request.expiresAt < Date.now()) {
    pending.delete(guildId);
    return interaction.reply({ content: "انتهت صلاحية الطلب. اكتب الأمر مرة أخرى.", ephemeral: true });
  }

  if (action === "reset_cancel") {
    pending.delete(guildId);
    return interaction.update({
      embeds: [makeEmbed("تم الإلغاء", "لم يتم إجراء أي تغييرات على السيرفر.")],
      components: []
    });
  }

  if (action === "reset_preview") {
    const phases = [
      "1. القنوات: مراجعة القنوات والتصنيفات وتحديد ما يمكن إزالته.",
      "2. الرولات: مراجعة الرولات غير المُدارة، مع إبقاء @everyone والرولات المحمية.",
      "3. الإيموجيات والاستكرات: مراجعة العناصر القابلة للإدارة.",
      "",
      "كل مرحلة تحتاج تأكيدًا مستقلًا. هذا الإصدار يعرض المعاينة فقط ولا ينفذ حذفًا جماعيًا."
    ];
    return interaction.update({
      embeds: [makeEmbed("مراحل التنظيف", phases.join("\n"))],
      components: []
    });
  }
});

client.once(Events.ClientReady, readyClient => {
  console.log(`Logged in as ${readyClient.user.tag}`);
});

client.login(token).catch(error => {
  console.error("Login failed:", error);
  process.exit(1);
});
