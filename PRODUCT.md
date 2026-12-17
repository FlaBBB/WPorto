# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Peer engineers and hiring engineers — the "Technical Collaborator" that `CONTEXT.md` defines — deciding whether Fikri Muhammad Abdillah is worth a conversation. They arrive from a GitHub profile, a CTF writeup, or a shared link, often with a specific repository open in another tab, and they check claims against public source rather than trusting the page. Recruiters and clients are not who the site is written for (confirmed 2026-12-16).

## Product Purpose

Give a technical reader a concrete sense of how Fikri works and a reason to start a conversation. Success is an inbound technical conversation, not a page view: the reader leaves knowing what he builds, how he approaches a problem, and where the public work lives.

## Positioning

A small public record of real work: three repositories, 22 authored CTF challenges, and two published writeups. The site explains the products first, then the decisions behind them; links to source and full posts let a reader check the details. The writing does not spend its time defending its own credibility.

## Operating Context

- One maintainer. Content lives in TypeScript data (`src/lib/portfolio.ts`, `src/lib/writing.ts`), not a CMS; a content change is a commit to `main`.
- Static deploy through Cloudflare Pages' GitHub integration to `https://flab.my.id`; every pull request gets a preview URL, and GitHub Actions runs browser acceptance against production after each `main` push.
- The full writeups stay on their hosts — Medium (`@f12345ff67`) and HackMD — because they carry the screenshots and listings. The site holds the structure and each challenge's approach, then links out.
- The audience verifies in public repositories, so the repositories are part of the product surface: six are cited from the site today.

## Capabilities and Constraints

- Static site: Astro 7 with Svelte 5 islands and Three.js/GSAP for the opening. No backend, forms, accounts, database, or runtime secrets. Contact is three ordinary links: GitHub, LinkedIn, email.
- Routes: `/` (the Opening), `/about/`, `/work/`, `/challenges/`, `/writing/`, `/writing/<slug>/`, and a 404. `/constellation/` and `/monolith/` are `noindex` prototypes outside the navigation; their fate is undecided.
- Copy is English only.
- Content rule (confirmed 2026-12-16): a claim may appear only when public source supports it. Private, lost, or unverifiable material is not presented as a claim — e.g. `ctf-agent`'s claimed BSidesSF placement is not stated because no public result page exists.
- Current record: 22 authored challenges across 8 events, 2 published writeups, 3 public repositories on the Work page, and 3 tools (CTFDump is a fork of `realgam3/CTFDump`).
- Undecided: whether the tools (CTFDump, hbctool) get a surface of their own; whether the prototype routes are promoted or removed.

## Brand Commitments

- The owner appears as "flab"; the filled `flab` glyph is the site's mark and the Opening's subject.
- Voice is plain, technical, first person, and specific. It states limits where they belong and admits what is unfinished or abandoned. "I like systems that explain themselves" is the About page's starting point, grounded in logs, errors, and telemetry rather than presented as a philosophy.
- Existing copy is a draft, not binding. The public record and the owner's interview set the facts.
- No invented testimonials, employers, certifications, or awards.

## Evidence on Hand

- `content-inventory.md` and `docs/content/proof-inventory.md`: row-by-row records of what the site may claim and what it may not, each traceable to a file or public repository.
- `VOICE.md`: interview-derived editorial context. Confirmed facts, personal voice, engineering preferences, and material that is explicitly not for publication are kept separate.
- Public repositories cited: WordyChain, JMC, harness-agentic-sdlc, ctf-challenges, Seleksi-Internal-LKS, Cybers_security.
- Published writing: TCP1P International 2024 on Medium (10th overall, 4th Indonesian team) and Cyber Jawara Internationals 2024 on HackMD (team's 1st place, four First Bloods).
- Artwork: `public/images/work/*.webp` are source-derived visuals, not product screenshots; they must not be presented as UI captures.
- Absences that must not be fabricated: BSidesSF placement, certifications, client testimonials, employer logos.

## Product Principles

1. Show the work first, then the mechanism. Introduce the product before its implementation and the problem before its solution.
2. State a limit once, where it belongs. Do not turn every section into a disclaimer.
3. Link the source and trust the reader to inspect it.
4. The site is itself evidence of craft, but decoration never gates content.
5. Keep the surface small: one Opening, four routes, one contact path.

## Accessibility & Inclusion

- Content, links, and navigation work without JavaScript and under `prefers-reduced-motion`; motion is never required to reach content, and the Opening has a static entry for both cases.
- Keyboard operation is required of every interactive element.
- No formal conformance level has been agreed yet.
