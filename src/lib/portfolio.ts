/**
 * The Portfolio Site's content.
 *
 * Everything a visitor reads, and every address they can follow, lives here so
 * the page composes markup instead of restating copy.
 */

export const ownerName = "Fikri Muhammad Abdillah";

export const githubProfile = "https://github.com/FlaBBB";
export const linkedInProfile = "https://www.linkedin.com/in/fikri-flab/";
export const email = "f12345ff67@gmail.com";

export const description =
  "I build TypeScript web and realtime applications, agentic development tooling, and CTF challenges. This is where I keep the public parts.";

/**
 * The Profile interlude's copy.
 *
 * It is the short human statement between the work and the writing: the
 * statement itself, one paragraph of first-person context, and three habits
 * drawn from the projects rather than a list of capabilities.
 */
export const profileStatement = "I like systems that explain themselves.";

export const profileIntro =
  "I’m Fikri, also known as flab. I work in TypeScript: web apps, realtime rooms, and tooling for agent-driven development. I also write CTF challenges, mostly reverse engineering.";

export const profilePrinciples = [
  {
    index: "01",
    title: "Read the layer underneath",
    note: "A decompiler gives you a clean story. It isn’t always the whole one. My reverse-engineering writeups are mostly about finding the layer the tool skipped.",
  },
  {
    index: "02",
    title: "Keep the boundaries visible",
    note: "WordyChain keeps the rules, dictionary, and protocol in separate packages, and the server decides which moves count. In harness-agentic-sdlc, approvals are recorded steps rather than assumptions. Both are easier to check because the boundary is visible.",
  },
  {
    index: "03",
    title: "Leave a trail",
    note: "I add logs, error context, and telemetry because I don’t want to guess why something failed. When I first tried Node.js, the logs told me almost nothing; I’ve been trying to write better ones since.",
  },
];

/**
 * The About page's four destinations.
 *
 * These replace the old evidence ledger: each row points at public material and
 * says, in one sentence, what a reader will find there. Limitations live inside
 * the relevant sentence instead of a separate disclaimer column.
 */
export const elsewhere = [
  {
    label: "GitHub",
    note: "WordyChain, JMC, harness-agentic-sdlc, and the challenge repository.",
    links: [{ name: "github.com/FlaBBB", href: githubProfile }],
  },
  {
    label: "Challenges",
    note: "22 challenges across 8 events, with source and the file players received.",
    links: [
      {
        name: "ctf-challenges",
        href: "https://github.com/FlaBBB/ctf-challenges",
      },
    ],
  },
  {
    label: "Writing",
    note: "TCP1P International 2024 on Medium, in Indonesian; Cyber Jawara Internationals 2024 on HackMD, in English.",
    links: [
      { name: "Medium", href: "https://medium.com/@f12345ff67" },
      {
        name: "HackMD",
        href: "https://hackmd.io/@FlaBBB/WU-CJ-International-24",
      },
    ],
  },
  {
    label: "Profiles",
    note: "LinkedIn for the timeline, CTFtime for the competitions. The first is self-reported; the second is the platform’s record.",
    links: [
      { name: "LinkedIn", href: linkedInProfile },
      { name: "CTFtime", href: "https://ctftime.org/user/156246" },
    ],
  },
];

/**
 * Project previews describe public source material, not invented product screens.
 * The source references and the evidence they describe stay together here.
 *
 * `kind` is the short label the Work index prints beside a project, and
 * `narrative` is the paragraph the reel reveals: what the project is, what is
 * interesting about it, and what its public structure actually shows.
 */
export const projects = [
  {
    id: "wordychain",
    index: "01",
    name: "WordyChain",
    kind: "Multiplayer word game",
    narrative:
      "WordyChain is a multiplayer Indonesian word-chain game for the desktop browser. A player answers with a word that ends in the suffix left by the previous word, and the server decides whether it counts. Rooms hold two to eight players; the last player with lives left wins. I built it in a couple of days so people without Roblox could play the game it’s based on. The rules, dictionary, and protocol are separate packages, which means I can test the rules without opening a socket. It’s playable, but the dictionary still needs filling and a few rule edge cases need work.",
    deck: "A multiplayer Indonesian word-chain game, built for the desktop browser.",
    structureLabel: "Packages in the repository",
    structure: ["game-core", "dictionary", "shared", "web", "realtime"],
    copy: "The repository separates gameplay state, dictionary loading, protocol schemas, the web client, and the realtime server; each package has tests.",
    href: "https://github.com/FlaBBB/WordyChain",
    image: "/images/work/wordychain.webp",
    preview: {
      kind: "boundaries" as const,
      label: "Documented package boundaries",
      source: "AGENTS.md",
      href: "https://github.com/FlaBBB/WordyChain/blob/HEAD/AGENTS.md#L9-L11",
      packages: [
        { name: "game-core", responsibility: "Gameplay state transitions" },
        { name: "dictionary", responsibility: "Loading & normalization" },
        { name: "shared", responsibility: "Client/server protocol schemas" },
      ],
    },
  },
  {
    id: "jmc",
    index: "02",
    name: "JMC",
    kind: "Code judge",
    narrative:
      "JMC is a small code judge. You submit JavaScript, Python, PHP, C++, or C; Piston runs it in a sandbox; the app gives you a verdict. The README is upfront that the implementation was written by AI. What’s public is the shape: a Next.js app, PostgreSQL through Prisma, and a two-service Compose file.",
    deck: "A code judge for five languages, with a sandboxed runner.",
    structureLabel: "Documented JMC stack",
    structure: ["Next.js", "TypeScript", "PostgreSQL", "Prisma", "Piston"],
    copy: "The README documents Next.js, TypeScript, PostgreSQL/Prisma, NextAuth, Tailwind, Bun, Docker, and Piston-backed execution. It also says the implementation was written by AI.",
    href: "https://github.com/FlaBBB/JMC",
    image: "/images/work/jmc.webp",
    preview: {
      kind: "compose" as const,
      label: "Documented local Compose stack",
      source: "docker-compose.yml",
      href: "https://github.com/FlaBBB/JMC/blob/HEAD/docker-compose.yml#L3-L23",
      port: "3000",
      services: ["judgemycode-app", "judgemycode-db"],
      database: "postgres:15-alpine",
    },
  },
  {
    id: "harness",
    index: "03",
    name: "harness-agentic-sdlc",
    kind: "Agent workflow tooling",
    narrative:
      "harness-agentic-sdlc is a CLI that wraps a request-to-deploy lifecycle around agent work: task state, approvals, CI results, deployment records, and a JSON view of all of it. I built it during a weekly exercise at work, while I was directing agents instead of editing files. It didn’t fit my setup: coordinating many agents belonged in an agent development environment (ADE), not a single-agent CLI. The repository is still the clearest description of the workflow I was after.",
    deck: "A lifecycle and approval layer for agent-driven work.",
    structureLabel: "Documented harness surface",
    structure: ["TypeScript", "CLI", "YAML workflows", "Mission Control", "JSON output"],
    copy: "The README documents a request-to-deploy lifecycle, structured YAML workflows, approval and CI evidence, a Mission Control projection, and JSON output. It was built as an experiment, not a product.",
    href: "https://github.com/FlaBBB/harness-agentic-sdlc",
    image: "/images/work/harness.webp",
    preview: {
      kind: "lifecycle" as const,
      label: "Documented delivery lifecycle",
      source: "README.md",
      href: "https://github.com/FlaBBB/harness-agentic-sdlc/blob/HEAD/README.md#L21-L28",
      steps: [
        "request",
        "classify",
        "workflow",
        "inspect",
        "plan/specify",
        "approve",
        "implement",
        "validate",
        "review",
        "CI",
        "deployment approval",
        "deploy",
        "verify",
        "complete",
      ],
    },
  },
];

/** A Work entry, including its source-derived visual rather than a mock UI. */
export type Project = (typeof projects)[number];
