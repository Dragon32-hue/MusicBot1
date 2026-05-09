const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActivityType,
} = require("discord.js");

const { DisTube } = require("distube");
const { YtDlpPlugin } = require("@distube/yt-dlp");
const { SpotifyPlugin } = require("@distube/spotify");
const { SoundCloudPlugin } = require("@distube/soundcloud");

const config = require("./config.js");

// ─── Validate config ─────────────────────────────────────────────────────────

if (!config.token || config.token === "YOUR_BOT_TOKEN_HERE") {
  console.error("❌ Please set your bot token in config.js before starting!");
  process.exit(1);
}

// ─── Client Setup ────────────────────────────────────────────────────────────

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// ─── DisTube Setup (yt-dlp plugin bypasses YouTube bot detection) ─────────────

const plugins = [
  new YtDlpPlugin({ update: true }),
  new SoundCloudPlugin(),
];

// Only add Spotify plugin if credentials are provided in config
if (config.spotify.clientId && config.spotify.clientSecret) {
  plugins.splice(1, 0, new SpotifyPlugin({
    emitEventsAfterFetching: true,
    api: {
      clientId: config.spotify.clientId,
      clientSecret: config.spotify.clientSecret,
    },
  }));
}

const distube = new DisTube(client, {
  plugins,
  emitNewSongOnly: true,
  joinNewVoiceChannel: true,
  nsfw: false,
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDuration(ms) {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

function songEmbed(song, title = "🎵 Now Playing") {
  return new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle(title)
    .setDescription(`**[${song.name}](${song.url})**`)
    .setThumbnail(song.thumbnail)
    .addFields(
      {
        name: "Duration",
        value: song.duration ? formatDuration(song.duration * 1000) : "Live",
        inline: true,
      },
      { name: "Requested by", value: `${song.user}`, inline: true },
      {
        name: "Views",
        value: song.views?.toLocaleString() ?? "N/A",
        inline: true,
      }
    )
    .setFooter({ text: `Use ${config.prefix}help for all commands` });
}

function playerControls() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("btn_pause")
      .setLabel("⏸ Pause")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("btn_skip")
      .setLabel("⏭ Skip")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("btn_stop")
      .setLabel("⏹ Stop")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId("btn_queue")
      .setLabel("📋 Queue")
      .setStyle(ButtonStyle.Secondary)
  );
}

// ─── Ready ───────────────────────────────────────────────────────────────────

client.once("ready", () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
  console.log(`📌 Prefix: ${config.prefix}`);
  console.log(`🎵 Spotify: ${config.spotify.clientId ? "Enabled" : "Disabled"}`);
  client.user.setActivity(`music 🎵 | ${config.prefix}help`, { type: ActivityType.Listening });
});

// ─── Message Commands ─────────────────────────────────────────────────────────

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(config.prefix)) return;

  const args = message.content.slice(config.prefix.length).trim().split(/ +/);
  const command = args.shift().toLowerCase();

  const voiceChannel = message.member?.voice?.channel;

  // ── !help ──
  if (command === "help") {
    const p = config.prefix;
    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle("🎵 Music Bot Commands")
      .addFields(
        { name: `${p}play <query/URL>`, value: "Play a song or playlist", inline: false },
        { name: `${p}pause`, value: "Pause / Resume", inline: true },
        { name: `${p}skip`, value: "Skip current song", inline: true },
        { name: `${p}stop`, value: "Stop and clear queue", inline: true },
        { name: `${p}queue`, value: "Show the queue", inline: true },
        { name: `${p}volume <1-100>`, value: "Set volume", inline: true },
        { name: `${p}loop`, value: "Toggle loop (off/song/queue)", inline: true },
        { name: `${p}shuffle`, value: "Shuffle the queue", inline: true },
        { name: `${p}nowplaying`, value: "Show current song", inline: true },
        { name: `${p}seek <seconds>`, value: "Seek to position", inline: true },
        { name: `${p}remove <#>`, value: "Remove a song from queue", inline: true },
        { name: `${p}jump <#>`, value: "Jump to a song in queue", inline: true }
      )
      .setFooter({ text: "Supports YouTube, Spotify, SoundCloud & direct URLs" });
    return message.reply({ embeds: [embed] });
  }

  // ── !play ──
  if (command === "play" || command === "p") {
    if (!voiceChannel)
      return message.reply("❌ You must be in a voice channel!");
    if (!args.length)
      return message.reply(`❌ Please provide a song name or URL. Usage: \`${config.prefix}play <song>\``);

    const query = args.join(" ");
    try {
      await distube.play(voiceChannel, query, {
        member: message.member,
        textChannel: message.channel,
        message,
      });
    } catch (err) {
      console.error(err);
      message.reply(`❌ Error: ${err.message}`);
    }
    return;
  }

  // ── !pause ──
  if (command === "pause") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    if (queue.paused) {
      queue.resume();
      return message.reply("▶️ Resumed!");
    }
    queue.pause();
    return message.reply("⏸️ Paused!");
  }

  // ── !skip ──
  if (command === "skip" || command === "s") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    if (queue.songs.length <= 1) {
      queue.stop();
      return message.reply("⏹️ No more songs — stopped.");
    }
    await queue.skip();
    return message.reply("⏭️ Skipped!");
  }

  // ── !stop ──
  if (command === "stop") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    queue.stop();
    return message.reply("⏹️ Stopped and cleared the queue.");
  }

  // ── !queue ──
  if (command === "queue" || command === "q") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue || !queue.songs.length) return message.reply("📋 The queue is empty.");

    const songs = queue.songs
      .slice(0, 10)
      .map(
        (s, i) =>
          `${i === 0 ? "▶️" : `\`${i}.\``} **${s.name}** — ${
            s.duration ? formatDuration(s.duration * 1000) : "Live"
          } | ${s.user}`
      )
      .join("\n");

    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setTitle(`📋 Queue — ${queue.songs.length} song(s)`)
      .setDescription(songs)
      .setFooter({
        text: `Loop: ${["Off", "Song", "Queue"][queue.repeatMode]} • Volume: ${queue.volume}%`,
      });

    return message.reply({ embeds: [embed] });
  }

  // ── !volume ──
  if (command === "volume" || command === "vol") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    const vol = parseInt(args[0]);
    if (isNaN(vol) || vol < 1 || vol > 100)
      return message.reply("❌ Volume must be between 1 and 100.");
    queue.setVolume(vol);
    return message.reply(`🔊 Volume set to **${vol}%**`);
  }

  // ── !loop ──
  if (command === "loop") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    const mode = (queue.repeatMode + 1) % 3;
    queue.setRepeatMode(mode);
    const labels = ["Off", "🔂 Song", "🔁 Queue"];
    return message.reply(`Loop set to: **${labels[mode]}**`);
  }

  // ── !shuffle ──
  if (command === "shuffle") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    await queue.shuffle();
    return message.reply("🔀 Queue shuffled!");
  }

  // ── !nowplaying ──
  if (command === "nowplaying" || command === "np") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    return message.reply({
      embeds: [songEmbed(queue.songs[0])],
      components: [playerControls()],
    });
  }

  // ── !seek ──
  if (command === "seek") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    const sec = parseInt(args[0]);
    if (isNaN(sec)) return message.reply("❌ Provide seconds to seek to.");
    await queue.seek(sec);
    return message.reply(`⏩ Seeked to **${sec}s**`);
  }

  // ── !remove ──
  if (command === "remove" || command === "rm") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    const idx = parseInt(args[0]);
    if (isNaN(idx) || idx < 1 || idx >= queue.songs.length)
      return message.reply("❌ Invalid song number.");
    const removed = queue.songs.splice(idx, 1)[0];
    return message.reply(`🗑️ Removed **${removed.name}** from the queue.`);
  }

  // ── !jump ──
  if (command === "jump") {
    const queue = distube.getQueue(message.guild.id);
    if (!queue) return message.reply("❌ Nothing is playing!");
    const idx = parseInt(args[0]);
    if (isNaN(idx) || idx < 1 || idx >= queue.songs.length)
      return message.reply("❌ Invalid song number.");
    await queue.jump(idx);
    return message.reply(`⏩ Jumped to song **#${idx}**`);
  }
});

// ─── Button Interactions ──────────────────────────────────────────────────────

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isButton()) return;
  const guild = interaction.guild;

  try {
    if (interaction.customId === "btn_pause") {
      const queue = distube.getQueue(guild.id);
      if (!queue) return interaction.reply({ content: "❌ Nothing playing!", ephemeral: true });
      if (queue.paused) { queue.resume(); await interaction.reply({ content: "▶️ Resumed!", ephemeral: true }); }
      else { queue.pause(); await interaction.reply({ content: "⏸️ Paused!", ephemeral: true }); }
    } else if (interaction.customId === "btn_skip") {
      const queue = distube.getQueue(guild.id);
      if (!queue) return interaction.reply({ content: "❌ Nothing playing!", ephemeral: true });
      await queue.skip();
      await interaction.reply({ content: "⏭️ Skipped!", ephemeral: true });
    } else if (interaction.customId === "btn_stop") {
      const queue = distube.getQueue(guild.id);
      if (!queue) return interaction.reply({ content: "❌ Nothing playing!", ephemeral: true });
      queue.stop();
      await interaction.reply({ content: "⏹️ Stopped!", ephemeral: true });
    } else if (interaction.customId === "btn_queue") {
      const queue = distube.getQueue(guild.id);
      if (!queue || !queue.songs.length)
        return interaction.reply({ content: "📋 Queue is empty.", ephemeral: true });
      const songs = queue.songs
        .slice(0, 10)
        .map((s, i) => `${i === 0 ? "▶️" : `\`${i}.\``} **${s.name}**`)
        .join("\n");
      await interaction.reply({ content: `**Queue:**\n${songs}`, ephemeral: true });
    }
  } catch (err) {
    console.error(err);
    if (!interaction.replied)
      interaction.reply({ content: `❌ ${err.message}`, ephemeral: true });
  }
});

// ─── DisTube Events ───────────────────────────────────────────────────────────

distube.on("playSong", (queue, song) => {
  queue.textChannel?.send({
    embeds: [songEmbed(song)],
    components: [playerControls()],
  });
});

distube.on("addSong", (queue, song) => {
  queue.textChannel?.send(
    `✅ Added **${song.name}** to the queue (Position #${queue.songs.length - 1})`
  );
});

distube.on("addList", (queue, playlist) => {
  queue.textChannel?.send(
    `✅ Added playlist **${playlist.name}** (${playlist.songs.length} songs) to the queue.`
  );
});

distube.on("finish", (queue) => {
  queue.textChannel?.send(`✅ Queue finished! Add more songs with \`${config.prefix}play\`.`);
});

distube.on("disconnect", (queue) => {
  queue.textChannel?.send("👋 Disconnected from voice channel.");
});

distube.on("error", (channel, error) => {
  console.error("DisTube error:", error);
  channel?.send(`❌ An error occurred: ${error.message}`);
});

// ─── Login ───────────────────────────────────────────────────────────────────

client.login(config.token);
