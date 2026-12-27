/**
 * Displayed copy and structured page data for flab.my.id.
 *
 * Grounded in public repositories (`github.com/FlaBBB`), published writeups,
 * the owner's LinkedIn profile (`linkedin.com/in/fikri-flab`), and CV.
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
    "I work across application security, penetration testing, and full-stack engineering, building web, backend, and CLI tools in TypeScript, Go, and Python, and playing or authoring CTF challenges.",
  /** The short opener line on the mobile CUT cover. */
  mobileRole: "I work in application security and full-stack engineering. I also play and write CTFs.",
  /** Two direct routes, same typographic weight. `to` is resolved against the build base. */
  doors: [
    { label: "About me", note: "Experience, awards and stack", to: "about" },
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

export type EarlierExperienceItem = {
  id: string;
  role: string;
  org: string;
  mode: string;
  period: string;
  note?: string;
};

export type AwardEntry = {
  rank: string;
  event: string;
  meta?: string;
};

export type AwardYear = {
  year: string;
  items: AwardEntry[];
};

export const about = {
  metaDescription:
    "Fikri Muhammad Abdillah (flab), IT student in Malang working across application security, penetration testing, full-stack engineering, and CTFs.",
  name: {
    id: "name",
    alias: "FlaB",
    intro:
      "Final-year IT student at Politeknik Negeri Malang working across application security, penetration testing, and full-stack engineering. I build systems and tools in TypeScript, Go and Python, and play or author CTFs.",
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
        id: "intelix",
        role: "Fullstack Engineer Intern",
        org: "PT Intelix Global Crossing",
        kind: "eng",
        mode: "Internship · Malang",
        period: "Jan 2026 – Present",
        start: 24,
        end: 36,
        note: "Built full-stack payment, licensing, and tenant-provisioning features and verified the Telephony API suite (31/31). Audited and remediated a live resource-management platform (23 attack cases reproduced, 18 findings fixed, 34/34 SQLi probes clean after verification).",
      },
      {
        id: "six-zenith",
        role: "Engineer",
        org: "Six Zenith Digital",
        kind: "eng",
        mode: "Part-time · Remote",
        period: "Apr – Aug 2026",
        start: 27,
        end: 32,
        note: "PT Langit Jaya Digital: built and released the SPMB admissions system (registration, selection, and announcement flows) for a junior high school in Mataram, now in production.",
      },
      {
        id: "kavida",
        role: "Penetration Tester",
        org: "Kavida",
        kind: "eng",
        mode: "Part-time · Malang",
        period: "Jun 2025 – Apr 2026",
        start: 17,
        end: 28,
        note: "Tested public-sector web applications under NDA (recon, auth/authz, injection, business logic); delivered reproducible PoC reports, remediation guidance, and retests.",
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
        note: "Mentored students to 2nd place at provincial LKS 2024 (Cyber Security) and 2nd place in JCC JATIM 2024.",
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
        period: "Jun 2024 – Present",
        start: 5,
        end: 36,
        note: "Designed a C#/.NET reverse-engineering challenge (overlapping instructions, self-modifying code) and an ERC721 reentrancy challenge.",
      },
      {
        id: "sni",
        role: "CTF Player",
        org: "SNI & Sembarang Wes",
        kind: "ctf",
        mode: "International & Malang",
        period: "Jan 2024 – Present",
        start: 0,
        end: 36,
        note: "Serikat Newbie Indonesia & Sembarang Wes: 60+ solves across reverse engineering (IDA Pro, Ghidra) and Solidity auditing (Foundry), with public writeups.",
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
    earlier: [
      {
        id: "retgoo",
        role: "Web Developer",
        org: "PT. Retgoo Sentris Informa",
        mode: "Malang, Indonesia",
        period: "Feb – Nov 2021",
        note: "Developed a guest-reception website in PHP and CodeIgniter 4, delivering 80% of the required feature set.",
      },
    ] satisfies EarlierExperienceItem[],
  },
  recognition: {
    id: "recognition",
    heading: "Competitions & CTF",
    lead: {
      year: "2026",
      rank: "1st",
      event: "KMIPN VIII 2026",
      meta: "Cyber Security",
    },
    byYear: [
      {
        year: "2026",
        items: [
          { rank: "1st", event: "KMIPN VIII", meta: "Cyber Security" },
          { rank: "Best Attacker", event: "GEMASTIK XIX", meta: "Cyber Security, national" },
        ],
      },
      {
        year: "2025",
        items: [
          { rank: "1st", event: "TAMU CTF" },
          { rank: "1st", event: "Breach CTF" },
          { rank: "3rd", event: "KMIPN Cyber Security" },
          { rank: "3rd", event: "NETCOMP 3.0 CTF", meta: "UGM" },
          { rank: "9th", event: "Cyber Apocalypse CTF" },
        ],
      },
      {
        year: "2024",
        items: [
          {
            rank: "1st",
            event: "Cyber Jawara International",
            meta: "CSIRT ID · TCP1P × SNI × Mager · 6 solves, 4 first bloods",
          },
          { rank: "1st", event: "COMPFEST 16 CTF", meta: "University of Indonesia" },
          { rank: "Best Defender", event: "GEMASTIK XVII CTF", meta: "Puspresnas" },
          { rank: "2nd", event: "Shakti CTF" },
          { rank: "2nd", event: "Space Heroes CTF" },
          { rank: "6th", event: "SECCON CTF" },
          {
            rank: "4/5th",
            event: "14th WorldSkills ASEAN",
            meta: "Kemnaker · National Selection · 2nd in Regional Selection",
          },
        ],
      },
      {
        year: "2023",
        items: [
          { rank: "1st", event: "WRI Hackathon", meta: "Technical" },
          { rank: "3rd", event: "Technology Euphoria" },
          { rank: "2nd & 3rd", event: "LKS Cyber Security", meta: "City / Provincial" },
          { rank: "Finalist", event: "Cyber Jawara National" },
        ],
      },
    ] satisfies AwardYear[],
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
      "Finalists: Find-IT, ACE, Hacktoday & Techomfest CTF (2024). Recognition: Polinema vulnerability-disclosure appreciation (Jun 2024) · Kavida Cybersecurity Bootcamp (May 2025).",
  },
  credentials: {
    id: "education",
    heading: "Education & certs",
    items: [
      {
        kind: "Education",
        title: "Politeknik Negeri Malang",
        detail: "Information Technology (Undergraduate)",
        period: "Aug 2023 – Jul 2027 (Expected)",
      },
      {
        kind: "Education",
        title: "SMK Negeri 4 Malang",
        detail: "Software Engineering (RPL)",
        period: "Aug 2020 – Jun 2023",
      },
      {
        kind: "Certification",
        title: "Pearson IT Specialist",
        detail: "Cybersecurity",
        period: "Aug 2026 – Aug 2031",
      },
      {
        kind: "Certification",
        title: "Problem Solving (Intermediate)",
        detail: "HackerRank",
        period: "Aug 2023",
      },
      {
        kind: "Certification",
        title: "Problem Solving (Basic)",
        detail: "HackerRank",
        period: "Aug 2023",
      },
      {
        kind: "Certification",
        title: "Python (Basic)",
        detail: "HackerRank",
        period: "May 2023",
      },
    ],
    languages: "Languages: Indonesian (native) · English (intermediate).",
  },
  workflow: {
    id: "how-i-work",
    heading: "Stack & how I work",
    groups: [
      {
        label: "Security & CTF",
        primary: "AppSec · Pentesting · Reverse engineering",
        secondary:
          "Secure code review, threat modeling, auth/authz design, IDA Pro, Ghidra, Solidity (Foundry), cryptography",
      },
      {
        label: "Web & Full-Stack",
        primary: "TypeScript · Go · Python · PHP",
        secondary:
          "Next.js/React, Node.js/Express, Bun, Elysia, SolidJS, Laravel, CodeIgniter 4, Astro, Flutter, C, Dart, SQL",
      },
      {
        label: "Data & Tooling",
        primary: "PostgreSQL · SQLite · Docker · MCP",
        secondary:
          "MySQL, Prisma, Drizzle, GitHub Actions, Linux, Selenium, Chrome MV3, agent harnesses, Figma",
      },
    ],
    note:
      "I decide how the pieces fit, hand most of the coding to agents, then check the result with real inputs. Lately I’ve been working on what happens when an agent stops too early.",
    example: {
      label: "Example",
      name: "dsh-turn-guard",
      rows: [
        { actor: "Agent", action: "Tries to end the turn" },
        { actor: "Guard", action: "Sends a reminder → 2 tasks still open" },
        { actor: "Agent", action: "Resumes the next task" },
      ],
    },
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
    "Five projects (bingung.id, dsh-turn-guard, discord-mcp, Caption Translator, and WordyChain), plus CTF tools and archive.",
  chapters: [
    { num: "01", id: "bingung", name: "bingung.id", kind: "Concept maps" },
    { num: "02", id: "turn-guard", name: "dsh-turn-guard", kind: "Agent harness" },
    { num: "03", id: "discord-mcp", name: "discord-mcp", kind: "Discord tools" },
    { num: "04", id: "translator", name: "Caption Translator", kind: "Chrome MV3" },
    { num: "05", id: "wordychain", name: "WordyChain", kind: "Sambung Kata" },
  ],
  bingung: {
    meta: "2026 · Paguyuban Lara Ati · Team of 4 · Bun, Elysia, SQLite, SolidJS",
    mobileSummary: "Helps students spot misconceptions by comparing their concept maps with a lecturer’s.",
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
    mobileSummary: "Catches unfinished tasks before a coding agent ends its turn.",
    summary:
      "DeepSeek Harness could end a turn with unfinished tasks. I built a plugin that checks the todo list before the agent stops.",
    detail:
      "The plugin sets the delivery rules up front. At agent/turn-stopping, it sends a reminder if tasks are still open. A cap keeps it from looping forever.",
    /** The two-step turn check used by the mobile Work demo. */
    checklist: [
      { label: "Write the plugin", done: true },
      { label: "Verify the change", done: false },
    ],
    links: [
      { label: "GitHub", href: "https://github.com/FlaBBB/dsh-turn-guard" },
      { label: "dsh-f5-retry", href: "https://github.com/FlaBBB/dsh-f5-retry" },
      { label: "dsh-dotfiles", href: "https://github.com/FlaBBB/dsh-dotfiles" },
    ],
  },
  discordMcp: {
    meta: "2026 · Solo · Shipped · Go · Python MCP · SQLite",
    mobileSummary: "Fetches Discord messages on demand without copying entire servers.",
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
    mobileSummary: "Translates TwoStrangers chats locally in Chrome.",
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
    mobileSummary: "An Indonesian word chain game for 2–8 players in a browser.",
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
        meta: "22 authored · 9 events (2024–2026)",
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
