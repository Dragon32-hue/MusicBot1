// ╔══════════════════════════════════════════════════════════════╗
// ║                  🎵 Music Bot Configuration                  ║
// ║          Edit this file to configure your bot                ║
// ╚══════════════════════════════════════════════════════════════╝

module.exports = {
  // ─── Required ────────────────────────────────────────────────
  // Get your token at: https://discord.com/developers/applications
  token: "YOUR_BOT_TOKEN_HERE",

  // Command prefix (e.g. "!" means you type !play)
  prefix: "!",

  // ─── Spotify (Optional) ──────────────────────────────────────
  // Only needed if you want Spotify link support.
  // Get credentials at: https://developer.spotify.com/dashboard
  spotify: {
    clientId: "",
    clientSecret: "",
  },

  // ─── Music Settings ──────────────────────────────────────────
  // Default volume when the bot joins (1–100)
  defaultVolume: 50,

  // Leave voice channel when queue is empty (true/false)
  leaveOnEmpty: true,

  // Seconds to wait before leaving an empty channel
  leaveOnEmptyCooldown: 30,

  // ─── Embed Color ─────────────────────────────────────────────
  // Hex color for embeds (e.g. 0x5865f2 = Discord blurple)
  embedColor: 0x5865f2,
};
