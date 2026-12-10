const {
  Client,
  GatewayIntentBits,
  Partials,
  ActivityType,
  Events
} = require("discord.js");
const { Player } = require("discord-player");
const { DefaultExtractors } = require("@discord-player/extractor");
const config = require("./config.json");
const fs = require("node:fs");
const path = require("node:path");

const token = process.env.DISCORD_TOKEN;
if (!token) {
  console.error("Missing DISCORD_TOKEN. Add it in EuizHost environment/startup settings.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel]
});

const player = new Player(client);

async function start() {
  await player.extractors.loadMulti(DefaultExtractors);
  console.log("Yovn Music extractors loaded.");
}

player.events.on("playerStart", (queue, track) => {
  const channel = queue.metadata?.channel;
  if (!channel) return;
  const duration = track.duration || "غير معروف";
  const requester = track.requestedBy ? `<@${track.requestedBy.id}>` : "عضو";
  channel.send({
    embeds: [{
      color: 0x8B5CF6,
      title: "🎶 تم تشغيل الأغنية",
      description: `**${escapeMarkdown(track.title)}**`,
      thumbnail: track.thumbnail ? { url: track.thumbnail } : undefined,
      fields: [
        { name: "المدة", value: duration, inline: true },
        { name: "بواسطة", value: requester, inline: true }
      ],
      footer: { text: "Yovn Music" }
    }]
  }).catch(() => {});
});

player.events.on("error", (queue, error) => {
  console.error("Player error:", error);
});
player.events.on("playerError", (queue, error) => {
  console.error("Track error:", error);
});

client.once(Events.ClientReady, async readyClient => {
  console.log(`Logged in as ${readyClient.user.tag}`);
  try {
    await readyClient.user.setPresence({
      status: config.defaultStatus || "online",
      activities: [{
        name: config.defaultActivityText || "Yovn Music",
        type: ActivityType.Listening
      }]
    });
  } catch (e) {
    console.error("Presence error:", e.message);
  }
});

function escapeMarkdown(value = "") {
  return String(value).replace(/([*_`~|])/g, "\\$1").slice(0, 250);
}

function readRooms() {
  const file = path.join(__dirname, "data", "rooms.json");
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch { return { musicVoiceChannelId: "" }; }
}
function writeRooms(data) {
  const dataDir = path.join(__dirname, "data");

  // Create the data folder automatically if it does not exist.
  fs.mkdirSync(dataDir, { recursive: true });

  fs.writeFileSync(
    path.join(dataDir, "rooms.json"),
    JSON.stringify(data, null, 2),
    "utf8"
  );
}
function isAdmin(message) {
  return config.adminIds.includes(message.author.id) ||
    message.member?.permissions.has("Administrator");
}
function isAllowedRoom(message) {
  const roomId = readRooms().musicVoiceChannelId;
  return Boolean(roomId && message.member?.voice?.channelId === roomId);
}

client.on(Events.MessageCreate, async message => {
  if (message.author.bot || !message.guild) return;

  const raw = message.content.trim();
  const prefix = config.prefix || "!";
  const hadPrefix = raw.startsWith(prefix);
  const content = hadPrefix ? raw.slice(prefix.length).trim() : raw;
  const splitAt = content.indexOf(" ");
  const command = (splitAt === -1 ? content : content.slice(0, splitAt)).toLowerCase();
  const args = splitAt === -1 ? "" : content.slice(splitAt + 1).trim();

  const aliases = {
    "ش": "play", "play": "play",
    "وقف": "pause", "pause": "pause",
    "كمل": "resume", "resume": "resume",
    "تخطي": "skip", "skip": "skip",
    "ايقاف": "stop", "stop": "stop",
    "ق": "queue", "queue": "queue",
    "ص": "volume", "volume": "volume",
    "roomsmusic": "roomsmusic"
  };
  const action = aliases[command];
  if (!action) return;

  if (action === "roomsmusic") {
    if (!isAdmin(message)) return;
    const id = args.match(/\d{17,20}/)?.[0];
    if (!id) return message.reply("❌ الاستخدام: `!roomsmusic ايدي-الروم`");
    const rooms = readRooms();
    rooms.musicVoiceChannelId = id;
    writeRooms(rooms);
    return message.reply("✅ تم تحديد روم الموسيقى.");
  }

  // Silent ignore when command is used outside the configured music voice channel.
  if (!isAllowedRoom(message)) return;

  const voiceChannel = message.member.voice.channel;
  if (!voiceChannel) return;

  const botVoiceId = message.guild.members.me?.voice?.channelId;
  if (botVoiceId && botVoiceId !== voiceChannel.id) return;

  try {
    if (action === "play") {
      if (!args) return message.reply("اكتب اسم الأغنية بعد الأمر. مثال: `ش لو صابره`");
      const { track } = await player.play(voiceChannel, args, {
        nodeOptions: {
          metadata: { channel: message.channel },
          leaveOnEmpty: true,
          leaveOnEmptyCooldown: 60_000,
          leaveOnEnd: true,
          leaveOnEndCooldown: 30_000,
          leaveOnStop: true,
          leaveOnStopCooldown: 5_000,
          bufferingTimeout: 15_000,
          volume: 80
        },
        requestedBy: message.author
      });
      if (!track) return message.reply("ما لقيت الأغنية المطلوبة.");
    } else {
      const queue = player.nodes.get(message.guild.id);
      if (!queue) return;
      if (action === "pause") {
        queue.node.pause();
        return message.reply("⏸️ تم إيقاف الأغنية مؤقتًا.");
      }
      if (action === "resume") {
        queue.node.resume();
        return message.reply("▶️ تم استكمال الأغنية.");
      }
      if (action === "skip") {
        queue.node.skip();
        return message.reply("⏭️ تم تخطي الأغنية.");
      }
      if (action === "stop") {
        queue.delete();
        return message.reply("⏹️ تم إيقاف التشغيل.");
      }
      if (action === "volume") {
        const value = Number(args);
        if (!Number.isInteger(value) || value < 1 || value > 100) {
          return message.reply("استخدم: `ص 1-100`");
        }
        queue.node.setVolume(value);
        return message.reply(`🔊 تم ضبط الصوت على ${value}%.`);
      }
      if (action === "queue") {
        const tracks = queue.tracks.toArray().slice(0, 10);
        const current = queue.currentTrack;
        const lines = [
          current ? `**الآن:** ${escapeMarkdown(current.title)} — ${current.duration}` : "",
          ...tracks.map((track, index) => `${index + 1}. ${escapeMarkdown(track.title)} — ${track.duration}`)
        ].filter(Boolean);
        return message.reply(lines.length ? lines.join("\n") : "قائمة الانتظار فارغة.");
      }
    }
  } catch (error) {
    console.error("Command error:", error);
    message.reply("تعذر تشغيل الطلب الآن. تأكد من إعدادات الصوت ومصدر الأغنية.").catch(() => {});
  }
});

start().then(() => client.login(token)).catch(error => {
  console.error("Startup error:", error);
  process.exit(1);
});
