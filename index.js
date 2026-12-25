
const {
  Client,
  GatewayIntentBits,
  Partials,
} = require("discord.js");

// قراءة التوكن من استضافة EuizHost
const TOKEN = process.env.DISCORD_TOKEN?.trim();

if (!TOKEN) {
  console.error("❌ Missing DISCORD_TOKEN environment variable.");
  process.exit(1);
}

// إنشاء البوت
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
});

// عند تشغيل البوت
client.once("clientReady", () => {
  console.log(`✅ تم تشغيل البوت: ${client.user.tag}`);
});

// معالجة الأخطاء
client.on("error", error => {
  console.error("Discord Client Error:", error);
});

process.on("unhandledRejection", error => {
  console.error("Unhandled Rejection:", error);
});

// تسجيل الدخول
client.login(TOKEN).catch(error => {
  console.error("❌ فشل تسجيل الدخول:", error.message);
  process.exit(1);
});
