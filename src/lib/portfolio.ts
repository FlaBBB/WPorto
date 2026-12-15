/**
 * The Portfolio Site's content.
 *
 * Everything a visitor reads, and every address they can follow, lives here so
 * the page composes markup instead of restating copy. The section list comes from
 * `sections`, because it is also the header navigation's data.
 */

import { SECTIONS } from "./sections";

export const ownerName = "Fikri Muhammad Abdillah";

export const githubProfile = "https://github.com/FlaBBB";
export const linkedInProfile = "https://www.linkedin.com/in/fikri-flab/";
export const email = "f12345ff67@gmail.com";

export const description =
  "Fikri Muhammad Abdillah’s Portfolio Site: explore TypeScript web and realtime projects, agentic SDLC tooling, and a security-learning archive through public source material.";

/** The page's sections, shared with the header's section links. */
export const sections = SECTIONS;

export const profileRecords = [
  {
    capability: "TypeScript web applications",
    observedEvidence:
      "TypeScript web and realtime application structure is publicly visible across WordyChain, JMC, and the harness-agentic-sdlc workflow tooling.",
    qualification:
      "Public repositories establish hosted project material, not individual proficiency level, employment history, or sole authorship.",
    sources: [
      { name: "WordyChain", href: "https://github.com/FlaBBB/WordyChain" },
      { name: "JMC", href: "https://github.com/FlaBBB/JMC" },
      {
        name: "harness-agentic-sdlc",
        href: "https://github.com/FlaBBB/harness-agentic-sdlc",
      },
    ],
  },
  {
    capability: "Modular application design with automated tests",
    observedEvidence:
      "WordyChain visibly separates realtime and web applications from shared, dictionary, and game-core packages, with unit-flow, end-to-end, and package-level tests; OOT-AI-Agent-Practice pairs a Java store with JUnit 5 tests and a business-rule verifier.",
    qualification:
      "Visible project structure and tests do not establish authorship of every component.",
    sources: [
      { name: "WordyChain", href: "https://github.com/FlaBBB/WordyChain" },
      {
        name: "OOT-AI-Agent-Practice",
        href: "https://github.com/FlaBBB/OOT-AI-Agent-Practice",
      },
    ],
  },
  {
    capability: "Project-specific web-stack exposure",
    observedEvidence:
      "JMC documents Next.js App Router, TypeScript, PostgreSQL/Prisma, NextAuth.js v5, Tailwind CSS v4, Bun, Docker, Piston-backed code execution, and multiple submission languages.",
    qualification:
      "This is JMC’s documented stack, not a personal proficiency claim; the README says the project was written by AI.",
    sources: [{ name: "JMC", href: "https://github.com/FlaBBB/JMC" }],
  },
  {
    capability: "Agentic SDLC workflow tooling",
    observedEvidence:
      "harness-agentic-sdlc publishes a TypeScript CLI and repository-local governance: a request-to-deploy lifecycle, structured YAML workflows, approval and CI evidence, a Mission Control projection, and machine-readable JSON output.",
    qualification:
      "This describes the project’s documented capabilities, not verified personal authorship, adoption, or production use.",
    sources: [
      {
        name: "harness-agentic-sdlc",
        href: "https://github.com/FlaBBB/harness-agentic-sdlc",
      },
    ],
  },
  {
    capability: "Security-learning archive",
    observedEvidence:
      "A public cybersecurity archive spans cryptography, digital forensics, reverse engineering, binary exploitation, and smart-contract security, drawn from many CTF platforms and paired with supporting tools and cheatsheets.",
    qualification:
      "A learning archive, not professional security work, a certification, or production security responsibility.",
    sources: [
      {
        name: "Cybers_security",
        href: "https://github.com/FlaBBB/Cybers_security",
      },
    ],
  },
  {
    capability: "Reconciled professional and competition profile",
    observedEvidence:
      "The LinkedIn Source Profile lists an engineering role at Six Zenith Digital, study at Politeknik Negeri Malang, and active Capture The Flag participation; the linked CTFtime profile records competition teams and published writeups since 2023.",
    qualification:
      "Profile-stated and self-reported; not independently verified, and not a claim of seniority, employment terms, or professional security responsibility.",
    sources: [
      { name: "LinkedIn", href: linkedInProfile },
      { name: "CTFtime", href: "https://ctftime.org/user/156246" },
    ],
  },
];

/**
 * The Profile interlude's copy.
 *
 * It is the short human statement between the work and the writing: the
 * statement itself, one paragraph of first-person context drawn from the
 * introduction, and three working principles. The evidence records below stay
 * the factual layer and are reached through their own disclosure.
 */
export const profileStatement = "I like systems that explain themselves.";

export const profileIntro =
  "I work in TypeScript across web and realtime applications, and on the tooling that carries a change from request to deploy. The parts I care about are the ones a stranger can check: the boundary, the workflow, the note left behind.";

export const profilePrinciples = [
  {
    index: "01",
    title: "Make boundaries visible",
    note: "Packages, protocols and responsibilities named where they can be read.",
  },
  {
    index: "02",
    title: "Show the workflow",
    note: "The path from request to deploy, with its approvals kept as steps.",
  },
  {
    index: "03",
    title: "Keep learning in public",
    note: "CTF notes and writeups in the open, as notes rather than credentials.",
  },
];

/**
 * The Archive's five learning topics.
 *
 * These are the subjects the archive's own copy names, kept as plain labels:
 * no counts, achievements or links, because the archive states none. The Archive
 * constellation gathers a star over each of them.
 */
export const archiveTopics = [
  "Cryptography",
  "Digital forensics",
  "Reverse engineering",
  "Binary exploitation",
  "Smart-contract security",
];

/**
 * Project previews describe public source material, not invented product screens.
 * The source references and the evidence they describe stay together here.
 *
 * `kind` is the short label the Work index prints beside a project, and
 * `narrative` is the paragraph the selected project reveals: what the project is
 * and what its public structure argues, without claims the source cannot carry.
 */
export const projects = [
  {
    id: "wordychain",
    index: "01",
    name: "WordyChain",
    kind: "Realtime / TypeScript",
    narrative:
      "Realtime, web, shared, dictionary and game-core are separate packages with their own tests. The split is the argument: each boundary names what it owns, so the protocol and the rules can be read without the rest of the application.",
    deck: "Realtime and web boundaries, kept visible.",
    structureLabel: "Visible WordyChain packages",
    structure: ["web", "realtime", "shared", "dictionary", "game-core"],
    copy: "Public project structure separates realtime, web, shared, dictionary, and game-core packages; unit-flow, end-to-end, and package-level test directories are visible.",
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
    kind: "Web application",
    narrative:
      "A judged code-execution platform: a Next.js application, PostgreSQL through Prisma, and a sandboxed runner for several submission languages. The Compose file is the shortest true description of its shape — an application container and a database, wired together locally.",
    deck: "A documented web application stack.",
    structureLabel: "Documented JMC stack",
    structure: ["Next.js", "TypeScript", "PostgreSQL", "Prisma", "Docker"],
    copy: "JMC documents a Next.js and TypeScript application with PostgreSQL/Prisma, NextAuth.js, Tailwind CSS, Bun, Docker, and sandboxed multi-language code execution.",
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
    kind: "Workflow tooling",
    narrative:
      "A repository-local harness for agent-driven delivery. The workflow is the product: request, plan, approve, implement, validate, review, deploy, verify — each step visible, with its approvals recorded rather than assumed.",
    deck: "Workflow governance for agent-driven delivery.",
    structureLabel: "Documented harness-agentic-sdlc surface",
    structure: ["TypeScript", "CLI", "YAML workflows", "Mission Control", "JSON output"],
    copy: "A repository-local harness publishes a request-to-deploy lifecycle with structured workflows, approval and CI evidence, a Mission Control projection for multi-feature work, and machine-readable output.",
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
