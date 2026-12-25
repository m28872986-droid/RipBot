
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const PREFIX = "!";
const COMMAND = "حذف";
const CONFIRM_TEXT = "تأكيد التصفير";

const delay = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

client.once("ready", () => {
  console.log(`Yovn is online: ${client.user.tag}`);
});

client.on("messageCreate", async message => {
  if (!message.guild || message.author.bot) return;

  if (message.content.trim() !== `${PREFIX}${COMMAND}`) return;

  const guild = message.guild;

  // المالك فقط
  if (guild.ownerId !== message.author.id) {
    return message.reply("هذا الأمر مخصص لمالك السيرفر فقط.");
  }

  const botMember = guild.members.me;

  if (!botMember) {
    return message.reply("ما قدرت أتحقق من صلاحيات البوت.");
  }

  const preview = await message.reply(
    `⚠️ **تصفير سيرفر ${guild.name}**\n\n` +
    `سيتم حذف:\n` +
    `• جميع الرومات والتصنيفات.\n` +
    `• جميع الرولات القابلة للحذف.\n` +
    `• جميع الإيموجيات.\n` +
    `• جميع الاستكرات.\n\n` +
    `لن يتم حذف رتبة @everyone أو الرتب المُدارة للبوتات والتكاملات.\n\n` +
    `إذا كنت متأكدًا، اكتب:\n` +
    `\`${CONFIRM_TEXT}\`\n\n` +
    `لديك 30 ثانية للتأكيد.`
  );

  const filter = msg =>
    msg.author.id === message.author.id &&
    msg.guild?.id === guild.id &&
    msg.content.trim() === CONFIRM_TEXT;

  let confirmed;

  try {
    const collected = await message.channel.awaitMessages({
      filter,
      max: 1,
      time: 30000,
      errors: ["time"]
    });

    confirmed = collected.first();
  } catch {
    return preview.edit("تم إلغاء العملية لانتهاء مهلة التأكيد.");
  }

  await confirmed.delete().catch(() => {});
  await preview.edit("بدأت عملية التصفير. جارٍ تنفيذ الطلبات...");

  const results = {
    channels: 0,
    roles: 0,
    emojis: 0,
    stickers: 0,
    failed: []
  };

  // إشعار خاص قبل حذف الرومات
  await message.author.send(
    `بدأ تصفير السيرفر: **${guild.name}**`
  ).catch(() => {});

  // 1. حذف جميع الرومات والتصنيفات
  if (botMember.permissions.has(
    PermissionsBitField.Flags.ManageChannels
  )) {
    try {
      const channels = await guild.channels.fetch();

      const channelList = [...channels.values()]
        .filter(channel => channel && !channel.isThread());

      // الرومات أولاً ثم التصنيفات
      channelList.sort((a, b) => {
        const aCategory = a.type === 4 ? 1 : 0;
        const bCategory = b.type === 4 ? 1 : 0;
        return aCategory - bCategory;
      });

      for (const channel of channelList) {
        try {
          await channel.delete("Yovn server reset requested by owner");
          results.channels++;
          await delay(400);
        } catch (error) {
          results.failed.push(`Channel ${channel.name}: ${error.message}`);
        }
      }
    } catch (error) {
      results.failed.push(`Channels: ${error.message}`);
    }
  } else {
    results.failed.push("البوت لا يملك Manage Channels");
  }

  // 2. حذف الرولات القابلة للحذف
  if (botMember.permissions.has(
    PermissionsBitField.Flags.ManageRoles
  )) {
    try {
      const roles = await guild.roles.fetch();

      const roleList = [...roles.values()]
        .filter(role =>
          role.id !== guild.id &&
          !role.managed
        )
        .sort((a, b) => b.position - a.position);

      for (const role of roleList) {
        try {
          await role.delete("Yovn server reset requested by owner");
          results.roles++;
          await delay(400);
        } catch (error) {
          results.failed.push(`Role ${role.name}: ${error.message}`);
        }
      }
    } catch (error) {
      results.failed.push(`Roles: ${error.message}`);
    }
  } else {
    results.failed.push("البوت لا يملك Manage Roles");
  }

  // 3. حذف الإيموجيات
  if (botMember.permissions.has(
    PermissionsBitField.Flags.ManageGuildExpressions
  )) {
    try {
      const emojis = await guild.emojis.fetch();

      for (const emoji of emojis.values()) {
        try {
          await emoji.delete("Yovn server reset requested by owner");
          results.emojis++;
          await delay(400);
        } catch (error) {
          results.failed.push(`Emoji ${emoji.name}: ${error.message}`);
        }
      }
    } catch (error) {
      results.failed.push(`Emojis: ${error.message}`);
    }

    // 4. حذف الاستكرات
    try {
      const stickers = await guild.stickers.fetch();

      for (const sticker of stickers.values()) {
        try {
          await sticker.delete("Yovn server reset requested by owner");
          results.stickers++;
          await delay(400);
        } catch (error) {
          results.failed.push(`Sticker ${sticker.name}: ${error.message}`);
        }
      }
    } catch (error) {
      results.failed.push(`Stickers: ${error.message}`);
    }
  } else {
    results.failed.push("البوت لا يملك Manage Guild Expressions");
  }

  // 5. إرسال التقرير للمالك بالخاص
  const report =
    `✅ **انتهت عملية التصفير**\n\n` +
    `السيرفر: **${guild.name}**\n\n` +
    `الرومات المحذوفة: ${results.channels}\n` +
    `الرولات المحذوفة: ${results.roles}\n` +
    `الإيموجيات المحذوفة: ${results.emojis}\n` +
    `الاستكرات المحذوفة: ${results.stickers}\n` +
    `العناصر التي تعذر حذفها: ${results.failed.length}`;

  await message.author.send(report).catch(() => {
    console.log(report);
  });

  console.log(report);

  if (results.failed.length) {
    console.log("Failed items:", results.failed);
  }
});

client.login(
  process.env.DISCORD_TOKEN || process.env.TOKEN
);
