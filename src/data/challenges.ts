/**
 * The authored challenge set, verified against FlaBBB/ctf-challenges@99a90c3,
 * jonscafe/wreckit-7-qual (PCRS), and FlaBBB/Seleksi-Internal-LKS commit history.
 *
 * `url` links to an external public challenge directory outside ctf-challenges.
 * When both `dir` and `url` are null, the page renders the name as plain text
 * rather than inventing a broken repository path.
 */

export type Challenge = {
  name: string;
  event: string;
  category: string;
  difficulty: "Beginner" | "Easy" | "Medium" | "Hard" | "Insane";
  /** Directory in FlaBBB/ctf-challenges, from the repository's own table. */
  dir: string | null;
  /** Verified public challenge URL outside FlaBBB/ctf-challenges, if any. */
  url?: string;
};

const REPO = "https://github.com/FlaBBB/ctf-challenges";

export const archive: Challenge[] = [
  { name: "OhNoo", event: "SNI CTF 2024", category: "Reverse", difficulty: "Medium", dir: "sni-ctf-2024/ohnooo" },
  { name: "wleee", event: "SNI CTF 2024", category: "Reverse", difficulty: "Medium", dir: "sni-ctf-2024/wleee" },
  { name: "Baby game", event: "Seleksi Internal LKS 2024", category: "Binary Exploitation", difficulty: "Easy", dir: "seleksi-lks-2024/baby-game" },
  { name: "Ez game", event: "Seleksi Internal LKS 2024", category: "Binary Exploitation", difficulty: "Easy", dir: "seleksi-lks-2024/ez-game" },
  { name: "The game", event: "Seleksi Internal LKS 2024", category: "Binary Exploitation", difficulty: "Medium", dir: "seleksi-lks-2024/the-game" },
  { name: "bibit", event: "Seleksi Internal LKS 2024", category: "Reverse", difficulty: "Easy", dir: "seleksi-lks-2024/bibit" },
  { name: "rrec", event: "Seleksi Internal LKS 2024", category: "Web", difficulty: "Medium", dir: "seleksi-lks-2024/rrec" },
  { name: "Need Architect for This", event: "Cyber Sentrix 2024", category: "Reverse", difficulty: "Medium", dir: "cyber-sentrix-2024/need-architect-for-this" },
  { name: "SBasc", event: "Perisai Aegis CTF 2025", category: "Blockchain", difficulty: "Medium", dir: "perisai-aegis-2025/sbasc" },
  { name: "SMed", event: "Perisai Aegis CTF 2025", category: "Blockchain", difficulty: "Hard", dir: "perisai-aegis-2025/smed" },
  { name: "Denasm", event: "META4SEC 2025", category: "Reverse", difficulty: "Hard", dir: "meta4sec-2025/denasm" },
  { name: "SeeSharpKnife", event: "META4SEC 2025", category: "Reverse", difficulty: "Hard", dir: "meta4sec-2025/seesharpknife" },
  { name: "Intorvert", event: "Wreck-It 6.0 2025", category: "Reverse", difficulty: "Hard", dir: "wreck-it-6-2025/intorvert" },
  { name: "myBrainIsNotBraining", event: "Wreck-It 6.0 2025", category: "Reverse", difficulty: "Insane", dir: null },
  { name: "Jajajaja", event: "SNI CTF 2025", category: "Reverse", difficulty: "Medium", dir: "sni-ctf-2025/jajajaja" },
  { name: "S_mall_oC", event: "SNI CTF 2025", category: "Reverse / pwn", difficulty: "Hard", dir: "sni-ctf-2025/s_malloc" },
  { name: "againN2", event: "SNI CTF 2025", category: "Reverse", difficulty: "Easy", dir: "sni-ctf-2025/againn2" },
  { name: "oh pinst", event: "SNI CTF 2025", category: "Reverse", difficulty: "Medium", dir: "sni-ctf-2025/pinst" },
  { name: "LCM", event: "PLAYIT CTF 2026", category: "Reverse", difficulty: "Medium", dir: "playit-2026/lcm" },
  { name: "PSVM", event: "PLAYIT CTF 2026", category: "Reverse", difficulty: "Medium", dir: "playit-2026/psvm" },
  { name: "SharpDF", event: "PLAYIT CTF 2026", category: "Reverse", difficulty: "Hard", dir: "playit-2026/sharpdf" },
  {
    name: "PCRS",
    event: "Wreck-It 7.0 2026",
    category: "Reverse",
    difficulty: "Hard",
    dir: null,
    url: "https://github.com/jonscafe/wreckit-7-qual/tree/HEAD/reverse-engineering/PCRS",
  },
];

export const events = [
  "SNI CTF 2024",
  "Seleksi Internal LKS 2024",
  "Cyber Sentrix 2024",
  "Perisai Aegis CTF 2025",
  "META4SEC 2025",
  "Wreck-It 6.0 2025",
  "SNI CTF 2025",
  "PLAYIT CTF 2026",
  "Wreck-It 7.0 2026",
];

export const summary = {
  total: archive.length,
  events: events.length,
  reverse: archive.filter((c) => c.category.startsWith("Reverse")).length,
  hard: archive.filter((c) => c.difficulty === "Hard").length,
};

/** The three named on the page, with the repository's own one-line description. */
export const selected = [
  {
    name: "Intorvert",
    event: "Wreck-It 6.0 2025",
    dir: "wreck-it-6-2025/intorvert",
    line:
      "Three anti-disassembly layers in the entry point, plus ptrace, TracerPid and an rdtsc timing guard.",
  },
  {
    name: "SharpDF",
    event: "PLAYIT CTF 2026",
    dir: "playit-2026/sharpdf",
    line: "NativeAOT with the cipher encoded as graph topology in a uint[]; 338 nodes, solved with z3.",
  },
  {
    name: "S_mall_oC",
    event: "SNI CTF 2025",
    dir: "sni-ctf-2025/s_malloc",
    line:
      "A hand-written arena allocator whose free merges blocks without zeroing them, plus a custom TIGRIS cipher.",
  },
];

export const repo = { href: REPO, label: "ctf-challenges on GitHub" };

export const heading = {
  kicker: "Challenges",
  title: `${summary.total} challenges, ${summary.events} events.`,
  body:
    "I wrote these for events: reverse engineering mostly, with binary exploitation, web and blockchain in the set. Each entry in the repository has the source, the file players received, and a solver where one exists.",
  selectedTitle: "Selected challenges",
  archiveTitle: "The archive",
};
