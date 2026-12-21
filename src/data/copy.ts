/**
 * Displayed copy and structured page data for flab.my.id.
 *
 * Grounded in public repositories (`github.com/FlaBBB`), published writeups,
 * and the owner's LinkedIn profile (`linkedin.com/in/fikri-flab`).
 */

export const person = {
  name: "Fikri Muhammad Abdillah",
  alias: "flab",
  location: "Malang, East Java, Indonesia",
  email: "f12345ff67@gmail.com",
  github: "https://github.com/FlaBBB",
  linkedin: "https://www.linkedin.com/in/fikri-flab/",
};

/** Shared contact, one source for all pages. */
export const contact = {
  heading: "Say hello",
  body: "If you’re putting a team together or just want to send me a song, email me.",
  links: [
    { label: "GitHub", href: person.github },
    { label: "LinkedIn", href: person.linkedin },
  ],
};

export const home = {
  alias: "You can call me flab.",
  intro:
    "I build web, backend, and CLI tools in TypeScript, Go, and Python — and play or author CTF challenges, mostly reverse engineering.",
  /** Two direct routes, same typographic weight. `to` is resolved against the build base. */
  doors: [
    { label: "About me", note: "Experience, CTF results and stack", to: "about" },
    { label: "Selected work", note: "Five projects, tools and archive", to: "work" },
  ],
  feature: {
    name: "bingung.id",
    body: "Turns programming lectures into a concept-map diagnostic. Students rebuild the map; deterministic server code grades every link.",
    link: { label: "See the project", to: "work", hash: "bingung" },
  },
  challenges: {
    title: "Challenges",
    link: { label: "Browse challenges", to: "challenges" },
  },
  writing: {
    title: "Writing",
    body: "CTF writeups, hosted here in full.",
    link: { label: "Read the writeups", to: "writing" },
  },
  tease: {
    body: "People kept misreading my PUBG Mobile username. Eventually, I went with their version.",
    link: { label: "How I became flab", to: "about", hash: "name" },
  },
};

export type ExperienceKind = "eng" | "mentor" | "ctf";

export type ExperienceItem = {
  id: string;
  role: string;
  org: string;
  kind: ExperienceKind;
  mode: string;
  period: string;
  /** Month index relative to Jan 2024 (0 = Jan 2024, 36 = end of Dec 2026). */
  start: number;
  end: number;
  note?: string;
};

export const about = {
  metaDescription:
    "Fikri Muhammad Abdillah (flab) — IT undergrad in Malang building software, agent tooling, and CTF challenges.",
  name: {
    id: "name",
    alias: "FlaB",
    intro:
      "I study IT at Politeknik Negeri Malang. I build tools in TypeScript, Go and Python. I’m into systems security, mostly through reverse engineering and CTFs.",
    aliasNote: "In PUBG Mobile, people read the capital I as a lowercase L. It stuck.",
  },
  experience: {
    id: "experience",
    heading: "Experience",
    years: [
      { label: "2024", offset: 0 },
      { label: "2025", offset: 12 },
      { label: "2026", offset: 24 },
    ],
    totalMonths: 36,
    items: [
      {
        id: "six-zenith",
        role: "Engineer",
        org: "Six Zenith Digital",
        kind: "eng",
        mode: "Part-time · Remote",
        period: "Apr – Aug 2026",
        start: 27,
        end: 32,
      },
      {
        id: "smkn4",
        role: "Student Mentor · Cybersecurity / LKS",
        org: "SMK Negeri 4 Malang",
        kind: "mentor",
        mode: "Part-time · Hybrid",
        period: "Oct 2024 – Present",
        start: 9,
        end: 36,
        note: "Preparing students for LKS cybersecurity competitions.",
      },
      {
        id: "wri",
        role: "Advance Backend Miniclass Mentor",
        org: "Workshop Riset Informatika",
        kind: "mentor",
        mode: "Part-time · On-site",
        period: "Oct 2024 – Feb 2026",
        start: 9,
        end: 26,
      },
      {
        id: "cyber-specters",
        role: "Problem Setter",
        org: "CYBER SPECTERS",
        kind: "ctf",
        mode: "Part-time · Remote",
        period: "Jun 2024 – Aug 2025",
        start: 5,
        end: 20,
      },
      {
        id: "sni",
        role: "CTF Player",
        org: "Serikat Newbie Indonesia",
        kind: "ctf",
        mode: "Part-time · Remote",
        period: "Jan 2024 – Aug 2025",
        start: 0,
        end: 20,
      },
      {
        id: "freelance",
        role: "Full Stack Developer",
        org: "Freelance",
        kind: "eng",
        mode: "Remote",
        period: "Jun 2024 – Jan 2025",
        start: 5,
        end: 13,
      },
    ] satisfies ExperienceItem[],
  },
  recognition: {
    id: "recognition",
    heading: "Competitions & CTF",
    awards: [
      {
        rank: "1st",
        tone: "acid" as const,
        event: "Cyber Jawara International 2024",
        meta: "CSIRT ID · TCP1P × SNI × Mager · 6 solves, 4 first bloods",
      },
      {
        rank: "1st",
        tone: "cobalt" as const,
        event: "COMPFEST 16 CTF 2024",
        meta: "University of Indonesia",
      },
      {
        rank: "Best Defender",
        tone: "ink" as const,
        event: "GEMASTIK XVII CTF 2024",
        meta: "Puspresnas",
      },
      {
        rank: "3rd",
        tone: "ink" as const,
        event: "NETCOMP 3.0 CTF 2025",
        meta: "UGM",
      },
      {
        rank: "Nat’l Selection",
        tone: "ink" as const,
        event: "14th WorldSkills ASEAN 2024",
        meta: "Kemnaker · 2nd rank in Regional Selection",
      },
    ],
    proofs: [
      {
        label: "Cyber Jawara writeup",
        caption: "6 solves",
        href: "/writing/cyber-jawara-internationals-2024/",
      },
      {
        label: "TCP1P writeup",
        caption: "5 solves · 10th overall, 4th in Indonesia",
        href: "/writing/tcp1p-international-2024/",
      },
    ],
    footnote:
      "Also: Polinema vulnerability report appreciation (2024) · Finalist at Hacktoday, ACE CTF, and Find-IT CTF (2024).",
  },
  credentials: {
    id: "education",
    heading: "Education & cert",
    items: [
      {
        kind: "Education",
        title: "Politeknik Negeri Malang",
        detail: "Information Technology",
        period: "Jun 2023 – Jul 2027",
      },
      {
        kind: "Education",
        title: "SMK Negeri 4 Malang",
        detail: "Software Engineering (RPL)",
        period: "2020 – 2023",
      },
      {
        kind: "Certification",
        title: "Pearson IT Specialist",
        detail: "Cybersecurity",
        period: "Aug 2026 – Aug 2031",
      },
    ],
  },
  workflow: {
    id: "how-i-work",
    heading: "Stack & how I work",
    groups: [
      {
        label: "Web & Backend",
        primary: "TypeScript · Go · Python",
        secondary: "Bun, Elysia, SolidJS, Node.js, SQLite, Drizzle",
      },
      {
        label: "Security & CTF",
        primary: "Reverse engineering",
        secondary: "Binary & VM bytecode, Solidity",
      },
      {
        label: "Tooling",
        primary: "MCP servers · Agent harnesses",
        secondary: "Chrome MV3, Docker",
      },
    ],
    note:
      "I decide how the pieces fit, hand most of the coding to agents, then check the result with real inputs. Lately I’ve been working on what happens when an agent stops too early.",
    link: { label: "See dsh-turn-guard", href: "/work/#turn-guard" },
    loop: ["Spec", "Agent", "Verify"],
  },
  outside: {
    id: "outside",
    heading: "Outside work",
    teaser: {
      lede: "Mostly J-pop, manga and manhwa.",
      body: "For CS2, I still go to a warnet.",
      link: { label: "Music, books & games", href: "/outside/" },
    },
    thumbs: {
      music: [
        { src: "/art/outside/subtitle.webp", alt: "Album cover: Subtitle" },
        { src: "/art/outside/multo.webp", alt: "Album cover: Multo" },
        { src: "/art/outside/mata.webp", alt: "Album cover: Matasaburo" },
      ],
      books: [
        { src: "/art/outside/frieren.webp", alt: "Manga cover: Frieren", w: 362, h: 540 },
        { src: "/art/outside/omn.webp", alt: "Manhwa cover: Omniscient Reader's Viewpoint", w: 377, h: 540 },
      ],
    },
  },
};

export const work = {
  heading: "Selected work",
  metaDescription:
    "Five projects — bingung.id, dsh-turn-guard, discord-mcp, Caption Translator, and WordyChain — plus CTF tools and archive.",
  chapters: [
    { num: "01", id: "bingung", name: "bingung.id", kind: "Concept maps" },
    { num: "02", id: "turn-guard", name: "dsh-turn-guard", kind: "Agent harness" },
    { num: "03", id: "discord-mcp", name: "discord-mcp", kind: "Discord tools" },
    { num: "04", id: "translator", name: "Caption Translator", kind: "Chrome MV3" },
    { num: "05", id: "wordychain", name: "WordyChain", kind: "Sambung Kata" },
  ],
  bingung: {
    meta: "2026 · Paguyuban Lara Ati · Team of 4 · Bun, Elysia, SQLite, SolidJS",
    summary:
      "Students rebuild a lecturer’s concept map. We compare the links and flag wrong answers they felt sure about.",
    detail:
      "I worked on the web app and the checks for AI-generated drafts. The server scores each map with fixed rules.",
    toggle: {
      before: {
        label: "Before",
        outcome: "3 drafts rejected · 0 concepts · status “ok”",
        note: "In a SQL lecture, our checker mistook a subtype for a duplicate. Verification ran too late to help.",
      },
      after: {
        label: "After",
        outcome: "Separate concepts · feedback on each draft",
        note: "I moved verification inside the loop. If the feedback repeats, we stop retrying.",
      },
    },
    links: [
      { label: "GitHub", href: "https://github.com/FlaBBB/bingung-id" },
      { label: "PR #23 (duplicate check)", href: "https://github.com/FlaBBB/bingung-id/pull/23" },
      {
        label: "Verifier commit",
        href: "https://github.com/FlaBBB/bingung-id/commit/860ca1f36a6be666a2cbcc495ba2ac40d786aa49",
      },
    ],
  },
  turnGuard: {
    meta: "2026 · Solo · Shipped · JavaScript · DeepSeek Harness plugin",
    summary:
      "DeepSeek Harness could end a turn with unfinished tasks. I built a plugin that checks the todo list before the agent stops.",
    detail:
      "The plugin sets the delivery rules up front. At agent/turn-stopping, it sends a reminder if tasks are still open. A cap keeps it from looping forever.",
    links: [
      { label: "GitHub", href: "https://github.com/FlaBBB/dsh-turn-guard" },
      { label: "dsh-f5-retry", href: "https://github.com/FlaBBB/dsh-f5-retry" },
      { label: "dsh-dotfiles", href: "https://github.com/FlaBBB/dsh-dotfiles" },
    ],
  },
  discordMcp: {
    meta: "2026 · Solo · Shipped · Go · Python MCP · SQLite",
    summary:
      "I wanted to read Discord from an MCP client without copying entire servers. The bridge fetches messages on demand and keeps a separate cache for each account.",
    detail:
      "The Go bridge ships as one binary. The CLI stores credentials separately, so they stay out of the prompt.",
    flowLine: "MCP client → Python → Go bridge → Discord REST",
    cacheStats: [
      { value: "50k", label: "messages per account" },
      { value: "200", label: "messages per channel" },
      { value: "7d", label: "retention" },
    ],
    links: [
      { label: "GitHub", href: "https://github.com/FlaBBB/discord-mcp" },
      {
        label: "Architecture docs",
        href: "https://github.com/FlaBBB/discord-mcp/blob/HEAD/docs/architecture.md",
      },
    ],
  },
  translator: {
    meta: "2026 · Solo · v0.2.0 (MIT) · TypeScript · Chrome MV3 · Bergamot WASM · NLLB-200",
    summary:
      "I wrote a Chrome extension that translates incoming TwoStrangers messages right under the original.",
    detail:
      "Translation runs on your device. I mask links, handles and code before translation, then put them back in the caption.",
    note: "Unofficial · Install from ZIP · Chrome 111+ · 39 languages",
    sample: [
      { original: "こんにちは", caption: "Hello there" },
      { original: "元気ですか？", caption: "How are you?" },
    ],
    path: {
      label: "Local message pipeline",
      steps: [
        { name: "chat DOM", note: "observer on thread", kind: "dom" },
        { name: "gate", note: "country & language", kind: "gate" },
        { name: "offscreen", note: "Bergamot · NLLB", kind: "engine" },
        { name: "caption", note: "shadow root · dir=auto", kind: "caption" },
      ],
      end: "No request carries chat text.",
    },
    links: [
      { label: "GitHub", href: "https://github.com/FlaBBB/twostrangers-translator" },
      { label: "Original screenshot", href: "/images/work/translator-chat.webp" },
      {
        label: "v0.2.0 release",
        href: "https://github.com/FlaBBB/twostrangers-translator/releases/tag/v0.2.0",
      },
      {
        label: "Architecture",
        href: "https://github.com/FlaBBB/twostrangers-translator/blob/HEAD/docs/ARCHITECTURE.md",
      },
    ],
  },
  wordychain: {
    meta: "2026 · Solo · Playable MVP · TypeScript monorepo · WebSockets · Vitest",
    summary:
      "Roblox ran badly on my laptop, so I built a browser version of Sambung Kata for 2–8 players. Start your word with the ending the game picks.",
    detail:
      "The server checks every turn. I keep the rules in game-core so I can test them without sockets. The dictionary still rejects some valid Indonesian words.",
    example: {
      heading: "Two turns on Medium",
      caption: "{0} → {first} → {1} → {second}",
    },
    links: [
      { label: "GitHub", href: "https://github.com/FlaBBB/WordyChain" },
      {
        label: "suffix.ts",
        href: "https://github.com/FlaBBB/WordyChain/blob/0e68f87d18b90efc183d77eb4a6f89ea0bae913f/packages/game-core/src/suffix.ts",
      },
    ],
  },
  more: {
    heading: "Tools & archive",
    items: [
      {
        name: "CTF Challenges",
        meta: "22 authored · 8 events (2024–2026)",
        tag: "Archive",
        href: "/challenges/",
        external: false,
      },
      {
        name: "Writeups",
        meta: "Cyber Jawara '24 · TCP1P '24 (hosted in full)",
        tag: "Writing",
        href: "/writing/",
        external: false,
      },
      {
        name: "CTFDump",
        meta: "Offline CTF dumper · Python (fork of realgam3/CTFDump)",
        tag: "Fork",
        href: "https://github.com/FlaBBB/CTFDump",
        external: true,
      },
      {
        name: "hbctool",
        meta: "Hermes bytecode assemble/disassemble · Python (fork)",
        tag: "Fork",
        href: "https://github.com/FlaBBB/hbctool",
        external: true,
      },
    ],
  },
};

export const challenges = {
  heading: "CTF challenges",
  body: "I wrote these for {events} events between {span}. {most} are reverse engineering challenges.",
  spanPhrase: (first: string, last: string) => (first && last ? `${first} and ${last}` : last || first),
  repo: { label: "Browse the repository", href: "https://github.com/FlaBBB/ctf-challenges" },
  selectedHeading: "Selected challenges",
  archiveHeading: "All 22 challenges",
};
