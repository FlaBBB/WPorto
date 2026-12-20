#!/usr/bin/env node
/**
 * Add a song to Outside work: download the audio with yt-dlp, crop a square
 * cover from the video thumbnail, and append the entry to the song data.
 *
 *   npm run add-song -- <youtube-url-or-search> [options]
 *
 * Run with --help for the options.
 */
import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs, promisify } from "node:util";

const exec = promisify(execFile);
const AUDIO_FORMAT = "m4a";
const COVER_SIZE = 680;
const SEARCH_LIMIT = 8;

let promptInterface;

function ask(question) {
  promptInterface ??= createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((done) => promptInterface.question(question, (answer) => done(answer.trim())));
}

function closePrompts() {
  promptInterface?.close();
  promptInterface = undefined;
}

function usage() {
  console.log(`Usage:
  npm run add-song -- <youtube-url-or-search> [options]

Options:
  --title <text>     Song title (default: cleaned video metadata)
  --artist <text>    Artist name (default: video artist/channel)
  --href <url>       Store or streaming page (default: the YouTube page)
  --slug <name>      File name and data key (default: from the title)
  --cover <path|url> Square source image (default: video thumbnail)
  --root <dir>       Project root (default: current directory)
  --pick <n>         Pick search result n without asking
  --limit <n>        Search results to show (default ${SEARCH_LIMIT}, max 20)
  --yes, -y          Accept the shown metadata and download without asking
  --force            Overwrite existing audio/cover files
  --dry-run          Show what would be added; download nothing
  --help             Show this help

In a terminal, a search lists its results (best match first) and lets you pick
one. The title and artist are then shown for editing, and nothing downloads
until you confirm. Non-interactive shells pick the best match; use --pick N.
Dry-run first if unsure.

Examples:
  npm run add-song -- "Yorushika Matasaburo official audio"
  npm run add-song -- "https://www.youtube.com/watch?v=..."
  npm run add-song -- <url> --pick 2 --yes
  npm run add-song -- <url> --title "New song" --artist "Artist" --href https://music.apple.com/...
`);
}

function fail(message) {
  throw new Error(message);
}

function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

function cleanArtist(raw) {
  let artist = String(raw ?? "").trim();
  artist = artist.split(/\s+[/|]\s+/)[0] ?? artist;
  artist = artist
    .replace(/\s*[-–—]\s*Topic$/i, "")
    .replace(/\s*VEVO$/i, "")
    .replace(/\s+Official$/i, "")
    .trim();
  return artist || "Unknown artist";
}

function cleanTitle(raw, artist) {
  let title = String(raw ?? "").replace(/\s*[|｜].*$/, "").trim();
  title = title
    .replace(
      /\s*[([（【][^)\]）】]*(official|audio|video|lyric|lyrics|mv|visuali[sz]er|music video|4k|hd)[^)\]）】]*[)\]）】]\s*/gi,
      " ",
    )
    .replace(/\s{2,}/g, " ")
    .trim();

  const parts = title.split(/\s+[-–—]\s+/);
  if (parts.length === 2 && artist) {
    const a = parts[0].toLowerCase();
    const b = parts[1].toLowerCase();
    const who = artist.toLowerCase();
    if (b === who) title = parts[0];
    else if (a === who) title = parts[1];
  }
  return title || String(raw ?? "");
}

function isYouTubeId(value) {
  return /^[A-Za-z0-9_-]{11}$/.test(value);
}

function inputToTarget(input) {
  if (/^https?:\/\//i.test(input)) return input;
  if (isYouTubeId(input)) return `https://www.youtube.com/watch?v=${input}`;
  return null;
}

function formatDuration(seconds) {
  const total = Math.round(Number(seconds));
  if (!Number.isFinite(total) || total <= 0) return "";
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}

function formatViews(views) {
  const count = Number(views);
  if (!Number.isFinite(count) || count <= 0) return "";
  if (count >= 1e9) return `${(count / 1e9).toFixed(1)}B views`;
  if (count >= 1e6) return `${(count / 1e6).toFixed(1)}M views`;
  if (count >= 1e3) return `${(count / 1e3).toFixed(1)}K views`;
  return `${count} views`;
}

function searchScore(entry) {
  const title = String(entry?.title ?? "");
  const channel = String(entry?.channel ?? entry?.uploader ?? "");
  let value = 0;
  if (/official|topic|vevo/i.test(channel)) value += 3;
  if (/\bofficial\b/i.test(title)) value += 2;
  if (/\baudio\b/i.test(title)) value += 2;
  if (/\bvideo\b/i.test(title)) value += 1;
  if (/\blyrics?\b|\bcover\b|\breaction\b|\blive\b|\bremix\b/i.test(title)) value -= 2;
  if (/#shorts?\b|\bshorts\b/i.test(title)) value -= 5;
  return value;
}

function rankSearchEntries(entries) {
  return entries
    .map((entry, index) => ({ entry, index, score: searchScore(entry) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ entry }) => entry)
    .filter((entry) => entry?.id);
}

function printSearchResults(query, entries) {
  console.log(`\nFound ${entries.length} result${entries.length === 1 ? "" : "s"} for “${query}” (best match first):\n`);
  entries.forEach((entry, index) => {
    const details = [entry.channel || entry.uploader, formatDuration(entry.duration), formatViews(entry.view_count)]
      .filter(Boolean)
      .join(" · ");
    console.log(`  ${String(index + 1).padStart(2)}. ${entry.title}`);
    if (details) console.log(`      ${details}`);
  });
  console.log("");
}

async function pickSearchEntry(query, entries) {
  for (;;) {
    printSearchResults(query, entries);
    const answer = (await ask(`Pick 1-${entries.length}, r to refine the search, q to quit [1]: `)).toLowerCase();
    if (answer === "q") return null;
    if (answer === "r") return "refine";
    const index = answer === "" ? 0 : Number(answer) - 1;
    if (Number.isInteger(index) && index >= 0 && index < entries.length) return entries[index];
    console.log(`Enter a number from 1 to ${entries.length}, r, or q.\n`);
  }
}

async function resolveInfo(input, { pick, interactive, limit }) {
  const direct = inputToTarget(input);
  if (direct) return readInfo(direct);

  let query = input;
  for (;;) {
    console.log(`Searching for “${query}”…`);
    const raw = await ytDlp(["--flat-playlist", "--dump-single-json", "--", `ytsearch${limit}:${query}`]);
    const entries = rankSearchEntries(JSON.parse(raw).entries ?? []);
    if (!entries.length) fail(`No results for “${query}”.`);

    let chosen;
    if (pick != null) {
      if (pick < 1 || pick > entries.length) fail(`--pick must be between 1 and ${entries.length}.`);
      chosen = entries[pick - 1];
      console.log(`Picked result ${pick}: ${chosen.title}${chosen.channel ? ` — ${chosen.channel}` : ""}`);
    } else if (!interactive) {
      chosen = entries[0];
      console.log(`Picked the best match: ${chosen.title}${chosen.channel ? ` — ${chosen.channel}` : ""}`);
      console.log("Run in a terminal (or pass --pick N) to choose from the list.");
    } else {
      const choice = await pickSearchEntry(query, entries);
      if (choice === null) return null;
      if (choice === "refine") {
        const next = await ask("New search: ");
        if (next) query = next;
        continue;
      }
      chosen = choice;
      console.log(`\nChosen: ${chosen.title}${chosen.channel ? ` — ${chosen.channel}` : ""}`);
    }

    return readInfo(`https://www.youtube.com/watch?v=${chosen.id}`);
  }
}

let jsRuntimeArgs = [];

async function initYtDlp() {
  try {
    const help = await exec("yt-dlp", ["--help"], { maxBuffer: 8 * 1024 * 1024 });
    jsRuntimeArgs = help.stdout.includes("--js-runtimes") ? ["--js-runtimes", `node:${process.execPath}`] : [];
  } catch (error) {
    if (error?.code === "ENOENT") fail("yt-dlp is not installed. Install it first: https://github.com/yt-dlp/yt-dlp");
    fail(`Could not run yt-dlp:\n${(error?.stderr || error?.message || "").trim()}`);
  }
}

const ytArgs = (args) => [
  "--no-update",
  "--no-playlist",
  "--retries", "3",
  "--extractor-retries", "3",
  ...jsRuntimeArgs,
  ...args,
];

async function ytDlp(args) {
  try {
    const result = await exec("yt-dlp", ytArgs(args), { maxBuffer: 32 * 1024 * 1024 });
    return result.stdout;
  } catch (error) {
    if (error?.code === "ENOENT") fail("yt-dlp is not installed. Install it first: https://github.com/yt-dlp/yt-dlp");
    fail(`yt-dlp failed:\n${(error?.stderr || error?.message || "").trim()}`);
  }
}

function ytDlpInherit(args, cwd) {
  const { promise, resolve, reject } = Promise.withResolvers();
  const child = spawn("yt-dlp", ytArgs(args), { cwd, stdio: "inherit" });
  child.on("error", reject);
  child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`yt-dlp exited with code ${code}`))));
  return promise;
}

async function downloadAudio(url, temp) {
  const args = [
    "-f", "bestaudio[ext=m4a]/bestaudio",
    "-x", "--audio-format", AUDIO_FORMAT,
    "--audio-quality", "0",
    "--embed-metadata",
    "-o", join(temp, `audio.%(ext)s`),
    "--",
    url,
  ];
  for (let attempt = 1; ; attempt++) {
    try {
      await ytDlpInherit(args, temp);
      return;
    } catch (error) {
      if (attempt >= 2) throw error;
      console.log("Download failed; re-extracting and retrying once…");
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
}

async function readInfo(target) {
  const raw = await ytDlp(["--skip-download", "--dump-single-json", "--", target]);
  const parsed = JSON.parse(raw);
  return parsed.entries?.[0] ?? parsed;
}

async function downloadFile(url, destination) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) fail(`Could not download ${url} (HTTP ${response.status})`);
  await writeFile(destination, Buffer.from(await response.arrayBuffer()));
}

async function cropCover(source, destination, root) {
  const inside = [
    "-i", source,
    "-vf", `crop=min(iw\\,ih):min(iw\\,ih),scale=${COVER_SIZE}:${COVER_SIZE}:flags=lanczos`,
    "-frames:v", "1",
    "-c:v", "libwebp",
    "-quality", "82",
    "-y",
    destination,
  ];
  try {
    await exec("ffmpeg", inside, { cwd: root, maxBuffer: 32 * 1024 * 1024 });
  } catch (error) {
    if (error?.code === "ENOENT") fail("ffmpeg is not installed; it is needed to make the square cover.");
    fail(`ffmpeg could not make the cover:\n${(error?.stderr || error?.message || "").trim()}`);
  }
}

function songsBlock(source) {
  const start = source.indexOf("export const songs = [");
  if (start < 0) fail("Could not find `export const songs = [` in src/data/outside.ts");
  const end = source.indexOf("\n];", start);
  if (end < 0) fail("Could not find the end of the songs array in src/data/outside.ts");
  return { start, end };
}

function insertSong(source, entry) {
  const { end } = songsBlock(source);
  const block = `\n  {\n    title: ${JSON.stringify(entry.title)},\n    artist: ${JSON.stringify(entry.artist)},\n    cover: ${JSON.stringify(entry.cover)},\n    href: ${JSON.stringify(entry.href)},\n    audio: ${JSON.stringify(entry.audio)},\n  },`;
  return `${source.slice(0, end)}${block}${source.slice(end)}`;
}

function existingEntries(source) {
  const { start, end } = songsBlock(source);
  const songs = source.slice(start, end);
  return {
    titles: [...songs.matchAll(/\n\s*title:\s*"((?:[^"\\]|\\.)*)"/g)].map((match) => JSON.parse(`"${match[1]}"`)),
    audio: [...songs.matchAll(/\n\s*audio:\s*"([^"]+)"/g)].map((match) => match[1]),
  };
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      title: { type: "string" },
      artist: { type: "string" },
      href: { type: "string" },
      slug: { type: "string" },
      cover: { type: "string" },
      root: { type: "string" },
      pick: { type: "string" },
      limit: { type: "string", default: String(SEARCH_LIMIT) },
      yes: { type: "boolean", short: "y", default: false },
      force: { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      help: { type: "boolean", default: false },
    },
  });

  if (values.help) {
    usage();
    return;
  }

  const input = positionals[0];
  if (!input) {
    usage();
    process.exitCode = 2;
    return;
  }

  const root = resolve(values.root ?? process.cwd());
  const dataFile = join(root, "src/data/outside.ts");
  if (!existsSync(dataFile)) fail(`Not an Outside project root (missing ${dataFile}). Run from the repo root or pass --root.`);

  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) fail("--limit must be a whole number from 1 to 20.");
  const pick = values.pick == null ? null : Number(values.pick);
  if (pick != null && (!Number.isInteger(pick) || pick < 1 || pick > limit)) {
    fail(`--pick must be a whole number from 1 to ${limit}.`);
  }
  const canPrompt = Boolean(process.stdin.isTTY && process.stdout.isTTY) && !values.yes;

  await initYtDlp();
  const info = await resolveInfo(input, { pick, interactive: canPrompt, limit });
  if (!info) {
    console.log("Cancelled.");
    return;
  }
  if (!info.id) fail("yt-dlp returned no video.");

  const defaultArtist = String(
    cleanArtist(info.artist || info.creator || info.uploader || info.channel),
  ).trim();
  const defaultTitle = String(cleanTitle(info.track || info.title, defaultArtist)).trim();
  let artist = String(values.artist ?? defaultArtist).trim();
  let title = String(values.title ?? defaultTitle).trim();

  if (canPrompt) {
    if (!values.title) title = (await ask(`Title [${defaultTitle}]: `)) || defaultTitle;
    if (!values.artist) artist = (await ask(`Artist [${defaultArtist}]: `)) || defaultArtist;
  }

  const href = String(values.href ?? info.webpage_url ?? `https://www.youtube.com/watch?v=${info.id}`);
  const slug = slugify(values.slug ?? title) || String(info.id);
  const audioName = `${slug}.${AUDIO_FORMAT}`;
  const coverName = `${slug}.webp`;
  const audioPath = `/audio/outside/${audioName}`;
  const coverPath = `/art/outside/${coverName}`;
  const audioFile = join(root, "public", audioPath);
  const coverFile = join(root, "public", coverPath);

  console.log(`\n  ${title} — ${artist}`);
  if (info.duration) console.log(`  ${Math.floor(info.duration / 60)}:${String(Math.floor(info.duration % 60)).padStart(2, "0")} · ${info.webpage_url ?? "YouTube"}`);
  console.log(`  audio → public${audioPath}`);
  console.log(`  cover → public${coverPath}`);

  const source = await readFile(dataFile, "utf8");
  const entries = existingEntries(source);
  if (entries.titles.includes(title)) fail(`“${title}” is already in src/data/outside.ts.`);
  if (!values.force && (existsSync(audioFile) || existsSync(coverFile))) {
    fail(`public${audioPath} or public${coverPath} already exists. Pass --force to overwrite, or --slug to choose another name.`);
  }

  if (values["dry-run"]) {
    console.log("\nDry run: nothing downloaded and outside.ts was not changed.");
    return;
  }

  if (canPrompt) {
    const answer = (await ask("\nAdd this song? [Y/n]: ")).toLowerCase();
    if (answer === "n" || answer === "no") {
      console.log("Cancelled.");
      return;
    }
  }

  await exec("ffmpeg", ["-version"]).catch((error) => {
    if (error?.code === "ENOENT") fail("ffmpeg is not installed; it is needed to make the square cover.");
  });

  const temp = await mkdtemp(join(tmpdir(), "wporto-add-song-"));
  try {
    console.log("\nDownloading audio…");
    await downloadAudio(`https://www.youtube.com/watch?v=${info.id}`, temp);
    const downloadedAudio = join(temp, `audio.${AUDIO_FORMAT}`);
    if (!existsSync(downloadedAudio)) fail("yt-dlp finished but produced no m4a file.");

    let coverSource = join(temp, "cover-source");
    if (values.cover) {
      if (/^https?:\/\//i.test(values.cover)) {
        console.log("Downloading cover…");
        await downloadFile(values.cover, coverSource);
      } else {
        const file = values.cover.startsWith("/") && !values.cover.startsWith("//")
          ? join(root, "public", values.cover)
          : isAbsolute(values.cover) ? values.cover : join(root, values.cover);
        if (!existsSync(file)) fail(`Cover not found: ${file}`);
        await copyFile(file, coverSource);
      }
    } else if (info.thumbnail) {
      console.log("Downloading thumbnail…");
      await downloadFile(info.thumbnail, coverSource);
    } else {
      fail("No thumbnail available. Pass --cover <path-or-url>.");
    }

    console.log("Cropping cover…");
    await cropCover(coverSource, join(temp, "cover.webp"), root);

    await mkdir(join(root, "public/audio/outside"), { recursive: true });
    await mkdir(join(root, "public/art/outside"), { recursive: true });
    await rename(downloadedAudio, audioFile).catch(() => copyFile(downloadedAudio, audioFile));
    await rename(join(temp, "cover.webp"), coverFile).catch(async () => {
      await copyFile(join(temp, "cover.webp"), coverFile);
    });

    const updated = insertSong(source, { title, artist, cover: coverPath, href, audio: audioPath });
    await writeFile(dataFile, updated);

    console.log(`\nAdded “${title}” by ${artist}.`);
    console.log(`  public${audioPath}`);
    console.log(`  public${coverPath}`);
    console.log("  src/data/outside.ts");
    console.log("\nRun `npm run dev` and open /outside/.");
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

main()
  .catch((error) => {
    console.error(`\nadd-song: ${error?.message ?? error}`);
    process.exitCode = 1;
  })
  .finally(closePrompts);
