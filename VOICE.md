# VOICE.md — editorial context for flab.my.id

Working document. Not published. Assembled from a 2026-12-17 interview with
Fikri, plus the public repositories, the published writeups, and the site's own
content files. It separates what Fikri actually said from what I infer as an
editor. When the two disagree, the confirmed facts win.

The English site should sound like Fikri talking to another engineer: plain,
specific, a little self-deprecating, never grander than the work.

---

## 1. Confirmed facts

### Background and path into programming

- Started coding because he entered SMK (vocational high school); his mother
  recommended it after watching him spend time on phones and laptops — changing
  settings, playing games, taking things apart.
- As a child he once factory-reset his mother's phone while fiddling with
  settings. He also tried to speed up a slow laptop and office Wi-Fi, looked for
  "tools to make it faster," and once tried to break Wi-Fi with Wireshark
  following a YouTube tutorial. He did not understand Wireshark and did not
  succeed.
- At SMK he mostly followed teachers' assignments. He says he did not really
  research on his own until an internship, where a friend introduced him to
  Node.js and LeetCode.
- The first project he remembers genuinely enjoying was a desktop application
  built with NetBeans before the internship. He understood objects and parameter
  passing at a basic level. He does not remember what the application did.
- He describes himself as competitive, especially in games. When introduced to
  LeetCode, he pushed through problems such as median-of-two-sorted-arrays and
  zigzag-conversion, using paper to visualize the algorithms.
- He admits he is motivated by validation and by being good at something. This
  is a tone note, not a website claim.

### What he enjoys technically

- Reverse engineering, originally because he was interested in viruses and how
  computers work.
- Algorithms and logic-heavy problems.
- A difficulty band that is challenging but not stressful, and not so easy that
  it becomes boring.
- Currently: understanding harnesses — how they send data, run loops, enforce
  guards — and comparing designs across OMP, amp, DSH, and others.

### CTF work

- He played CTFs for a long time before a friend invited him to author
  challenges. The first authored set was for a high-school event; later work went
  to campus and public events.
- He authors reverse-engineering and blockchain challenges. The public record is
  22 challenges across 8 events (2024–2026), in `FlaBBB/ctf-challenges`.
- `Intorvert` (Wreck-It 6.0 2025) was designed to look like an ordinary binary in
  IDA. He used anti-disassembly techniques and many indirect address accesses,
  compiling repeatedly because an address, index, or offset was wrong. The
  challenge looks like a simple XOR check; under a debugger it changes the key
  and ciphertext, so a naive XOR produces garbage. Some players thought he had
  shipped the wrong file.
- TAMU CTF: a Python bytecode challenge (pyjail-adjacent) with upload and
  bytecode restrictions; common bytecodes were banned, so he had to use
  specialized instructions. He assembled bytecode by hand while reading CPython
  source, with two teammates, and solved it after roughly 4–6 hours. The team
  worked together rather than splitting fixed roles: someone read source,
  someone assembled bytecode, everyone threw ideas.
- Cyber Jawara Internationals 2024: played with team SNI merged with TCP1P and
  MAGER (TCP1P × SNI × MAGER), finished 1st. He solved six challenges (1 crypto,
  2 reverse, 3 blockchain) and got four First Bloods. He wrote the entire HackMD
  writeup himself (`hackmd.io/@FlaBBB/WU-CJ-International-24`, in English).
- TCP1P International 2024: played with team SNI, finished 10th overall and 4th
  among Indonesian teams. He solved five reverse-engineering challenges. The
  Medium writeup is in Indonesian because the event had an award for Indonesian
  writeups. He says he probably would not have written it otherwise.
- Proudest moments are solving challenges and winning competitions, not the
  artefacts themselves.
- He does not remember a specific development failure worth telling; he says he
  has forgotten the bad incidents, mostly from SMK.

### Projects

- **WordyChain** — a web version of a word-chain game he played on Roblox,
  built so people without Roblox could play it. He says it was complete after
  1–2 days of active work (not full-time), and that the dictionary still needs
  filling, some rules need enforcement, and there are bugs.
  Repository: `FlaBBB/WordyChain`. `AGENTS.md` documents a desktop-only
  multiplayer Indonesian word-chain game, 2–8 players, server-authoritative
  rules, separate `game-core`, `dictionary`, `shared`, `web`, and `realtime`
  packages, and tests at package, end-to-end, and realtime-room level.
- **JMC (JudgeMyCode)** — a code judge with Piston-backed execution for
  JavaScript, Python, PHP, C++, and C. Fikri did not remember the details during
  the interview. The public README says: "everything writen by AI." Do not imply
  hand-written authorship.
  Repository: `FlaBBB/JMC`.
- **harness-agentic-sdlc** — a TypeScript CLI for repository-local workflow
  governance around OMP: request-to-deploy lifecycle, YAML workflows, approval
  and CI evidence, Mission Control, JSON output. It came from a weekly exercise
  at a new job where he worked fully agentically (directing "CEO" agents that
  triaged other agents on Paperclip), not from a product brief. He says it was
  never used and is now abandoned, because OMP is a single-agent CLI and does not
  have a layer for spawning and coordinating many agents. ADEs such as DSH, amp,
  and T3code own that orchestration layer.
  Repository: `FlaBBB/harness-agentic-sdlc`.

### How he uses AI

- Almost everything in day-to-day work is delegated to AI except validation.
  Validation stays with him because he is the one responsible.
- He keeps the high-level decisions, some technical judgment, and the
  communication with the AI. He considers the communication part important.
- Common failures: the AI fixes feature B when he meant feature A; it misses
  details such as overflow text; it does not know what real input will look like.
  "The one who knows is me."
- In the WannaFlag writeup, a ChatGPT answer about Structured Exception Handling
  triggered the idea that solved the final layer. This is a useful, honest
  example of AI as a hint rather than an author.

### "I like systems that explain themselves"

- The sentence was written by an agent, not by Fikri. He did not know what it
  meant at first.
- After it was explained, he agreed with the sentiment. His example: early
  Node.js logs were unreadable ("log nya kyk tai, engga bisa di pahamin").
- What he does about it: `try`/`catch`, a logging system, and telemetry such as
  Sentry when it is warranted.
- The sentence can stay if the site grounds it in a concrete example. It should
  not be presented as a philosophy he arrived at on his own.

### Personal interests and visual taste

- Games, music (J-pop and others), anime, manga/manhwa, and recently books
  (interested, not yet a devoted reader).
- The site's printed-poster/engraving direction came from an agent summarizing
  references to the artist John Kafka. Fikri likes John Kafka's work and wanted
  this direction; what he likes specifically is composition and dynamics, not the
  density of linework for its own sake.
- He would like to collaborate with people who share his interest in anime,
  music, games, and manga, and who can also talk technical work — especially
  people with the same technical interests.
- Name: `FlaB` came from `FIaB`, short for FIkri Muhammad ABdillah. He first used
  it in PUBG Mobile; people read the capital I as a lowercase L and said "FlaB."
  The misreading stuck through CSGO, so he changed it.

### Current curiosity / next build

- Understanding harness design across OMP, amp, DSH, and others; what makes a
  harness good; how to borrow ideas.
- A personal "life assistant" agent for social situations: a place to tell
  stories, keep a schedule, get examples, and receive feedback on mistakes. He
  describes it as parental or mentoring. Motivation: friends do not always have
  the context or relate; he can be embarrassed; a journal stores but does not
  answer back. Still planning; prompted in another agent. Not public work yet.
- A concrete opinion from experience: DSH is weak on loop guards and contracts;
  it often stops instead of pushing to the goal.

---

## 2. Personal voice

What he actually sounds like in Indonesian:

- Casual, conversational, self-deprecating. Laughs at himself (`wkwk`).
- Admits uncertainty and forgetting: "aku agak lupa," "belum banyak tahu sih."
- Cares about validation and competition, and says so plainly.
- Explains by example, not by abstraction. When asked about "systems that explain
  themselves," he answered with Node.js logs.
- Not philosophical. Does not reach for grand lessons.
- Technical when the topic is technical; comfortable saying "I don't know."
- Proud of results (wins, solves) more than of artefacts.

How that should sound in English:

- First person, plain verbs, concrete nouns.
- Short sentences with occasional fragments, not a steady rhythm of polished
  triads.
- Willing to say "I don't remember," "it didn't work," "it's abandoned," "the
  dictionary still needs work."
- Quiet confidence: state the result, then show the mechanism. Do not announce
  that the work is impressive.
- A little dry humor is fine. Do not force jokes.
- No corporate vocabulary, no manifesto voice, no "journey."

What to avoid in his voice:

- Making him sound like a conference speaker or a startup founder.
- Turning "I was motivated by validation" into a polished lesson about
  craftsmanship.
- Explaining why every detail matters. Let the detail sit.
- Overusing "I" as a brand ("I believe," "I'm passionate about").

---

## 3. Recurring interests

1. **How the thing underneath works.** Viruses → reverse engineering → VM
   bytecode → harness internals. The common thread is opening the layer that is
   supposed to be opaque.
2. **Tools that tell a smaller story than the system.** Decompilers that stop
   early; debuggers that change the key; logs that say nothing; harnesses that
   stop before the goal.
3. **Visible boundaries.** Separate packages, server-authoritative rules,
   explicit workflow steps, approvals as artefacts.
4. **A difficulty band that is interesting, not punishing.** He likes problems
   that are hard enough to require paper and patience, but not stress.
5. **Competition and validation.** LeetCode, CTFs, rankings. He is honest that
   recognition matters to him.
6. **Composition and dynamics.** His visual taste is closer to poster composition
   than to decorative detail.

---

## 4. Stories worth telling (with publication status)

| Story | Why it is good | Status |
|---|---|---|
| Intorvert looks like a simple XOR, then changes its key under a debugger | Concrete, funny, shows the design intent | Safe; already public in the challenge repo |
| Players thought Intorvert was the wrong file | Human detail, shows the trick worked | Safe; interview |
| TAMU bytecode challenge: banned opcodes, hand-assembled bytecode, CPython source, three people, 4–6 hours | Shows patience, collaboration, and reading source | Safe; interview. Team attribution: two teammates, unnamed |
| WordyChain built in 1–2 days as a Roblox alternative | Modest origin, explains the scope | Safe; interview |
| harness-agentic-sdlc built from a weekly work exercise and abandoned because OMP is single-agent | Honest failure; explains a real architectural limit | Safe if employer is not named |
| TCP1P writeup written in Indonesian for an event prize | Candid motivation; explains language choice | Safe; interview |
| Cyber Jawara: 1st place, six solves, four First Bloods, all written up by him | Strong result with attribution | Safe; public writeup |
| Early Node.js logs were unreadable | Grounds "systems that explain themselves" | Safe; interview |
| Factory-reset his mother's phone; failed Wi-Fi cracking | Charming origin, but personal | Ask before publishing |
| "Nolep" past and the personal mentor agent idea | Very personal; explains current curiosity | Do not publish without explicit approval |

---

## 5. Engineering preferences

- **The server decides.** In WordyChain, gameplay state transitions belong to
  `game-core`, and the realtime server is authoritative. Do not validate live
  gameplay words with AI.
- **Separate the parts that can be tested separately.** `game-core`,
  `dictionary`, `shared`, `web`, `realtime`; each has its own tests.
- **Keep the trail.** `try`/`catch`, structured logs, telemetry. He does not want
  to guess why something failed.
- **Human validation is non-negotiable.** AI can implement; he validates. This is
  a responsibility argument, not a taste argument.
- **Single-agent vs orchestration.** OMP is a single-agent CLI. Spawning and
  coordinating many agents is an ADE's job. Do not describe OMP as something it
  is not.
- **Read the source when the tool lies.** The decompiler, the debugger, the VM,
  the harness: the answer is usually in the layer the tool skipped.
- **Do not over-scope.** WordyChain deliberately excludes accounts, rewards,
  economy, public matchmaking, spectators, free chat, mobile gameplay, Redis, and
  PostgreSQL unless explicitly approved (`AGENTS.md`).

---

## 6. Verified personal contributions

- **22 authored CTF challenges** across 8 events, in `FlaBBB/ctf-challenges`;
  every entry has source, the shipped artifact, and a solver or written route.
- **TCP1P International 2024**: five reverse-engineering solves with team SNI;
  10th overall, 4th Indonesian team; five Medium posts in Indonesian.
- **Cyber Jawara Internationals 2024**: six solves (1 crypto, 2 reverse, 3
  blockchain), four First Bloods, 1st place with TCP1P × SNI × MAGER; the HackMD
  writeup is his.
- **WordyChain**: built it; complete enough to play; dictionary and rule edge
  cases still need work.
- **harness-agentic-sdlc**: built it as an experiment; it is not in use.
- **JMC**: public repository exists; README says the implementation was written
  by AI. Do not claim personal authorship of the code.

---

## 7. Distinctive opinions

- A harness is only as good as its loop guards and contracts. DSH stops too
  easily; that is a design failure, not a model failure.
- OMP is a single-agent CLI, not an ADE. Orchestration needs a layer that OMP
  does not have.
- AI is useful for execution and terrible at knowing what real input looks like.
  The human keeps validation.
- A system should tell you what it is doing. If you have to guess, the system is
  the problem.
- The interesting part of reverse engineering is not the trick; it is noticing
  which layer the tool left out.
- He is motivated by recognition. That is not a flaw to hide; it explains why he
  competes and why he writes some things up.

---

## 8. Editorial interpretations (not facts)

These are my judgments as editor. They are not claims about Fikri.

- The current site spends too much language on its own credibility: "public
  source," "evidence," "claim," "record," "what it does not prove." The work is
  stronger than the disclaimers. State limits once, specifically, and move on.
- The About page should not be a capability ledger. It should show three habits,
  each with a concrete example, then a short link hub.
- "I like systems that explain themselves" is usable only if it is grounded in
  logs, errors, and telemetry. On its own it sounds like a poster quote.
- WordyChain should be introduced as a game before it is introduced as a package
  diagram. The package split is interesting because the game is real.
- JMC should keep the README's AI attribution in the narrative. Hiding it would
  make the whole Work page less credible.
- harness-agentic-sdlc is more interesting as an honest experiment that failed
  because of an architectural mismatch than as a polished product. Say that.
- The Challenges page should not claim that all 22 attack the tool. Some do;
  many are straightforward reverse engineering. Volume and variety are the
  point.
- The Writing page should explain the Indonesian/English split and the prize
  motivation. That is more human than "kept in the open."
- The home page needs a real sentence about what he does. The name alone is not
  an introduction.
- The 404 can be playful, but it should not be a manifesto.

---

## 9. Not for publication without explicit approval

- The factory-reset story and the failed Wi-Fi cracking story. Charming, but
  personal and about family.
- "People pleaser" / "cari validasi" as a self-description. Use it to calibrate
  tone, not as copy.
- "Nolep" / social history / the personal mentor agent idea.
- Employer, boss, Paperclip, and the details of the day job.
- Any claim about JMC authorship beyond what the README says.
- Exact age or school-year memories (he is unsure).
- The names of teammates in the TAMU story.

---

## 10. Copy implications

- Home: add a plain description of the work; keep the name treatment; make the
  CTA say where it goes; keep the professional identity visible on mobile.
- About: keep the statement; replace the abstract lede with a concrete
  introduction; use three habits with examples; replace the six-record ledger
  with four plain destinations; end with a human invitation.
- Work: introduce each product before its architecture; give each project a
  different angle; keep JMC's AI attribution; present harness as an experiment;
  drop "the source is the argument."
- Challenges: state authorship clearly; lead with volume and variety; do not
  universalize the "attack the tool" idea; keep the counts.
- Writing: explain why the TCP1P writeup exists and what language it is in; add
  the Cyber Jawara writeup as a second, externally hosted publication; make the
  local-summary vs full-post distinction explicit.
- 404: short, playful, two clear ways back.
- Footer/nav: plain labels; no "public work, public sources."

---

## 11. Open questions for Fikri

1. **JMC**: what did you actually do on it? Can the site say "I built the UI" or
   "I set up the stack," or should it only describe the public repository?
2. **Cyber Jawara**: what date should the site print for the writeup? The HackMD
   page does not expose a publication date in the fetched text.
3. **Location**: the site says Jakarta. Is that still current and safe to print?
4. **WordyChain**: is "desktop-only" accurate for the current build? `AGENTS.md`
   says desktop-only; the site's role line says "web & realtime."
5. **Personal details**: the About page now uses the vocational-high-school and
   internship origin, but not the mother/factory-reset story or the "flab" name
   origin. Confirm the first should stay and whether the others may be used.
6. **harness-agentic-sdlc**: keep it on the Work page as an abandoned experiment,
   or move it to a smaller "experiments" mention?
7. **Challenge spelling**: the site uses `Intorvert`; is that the public spelling,
   or should it be `Introvert`?
8. **Cyber Jawara**: add a full local summary page, or keep the external HackMD
   link only? The current plan is the external link only, to avoid inventing a
   date and duplicating the writeup.

---

## 12. Final copy decisions (2026-12-17)

- Kept "I like systems that explain themselves" as the About statement. It was
  agent-written, but Fikri agrees with the sentiment; the page grounds it in
  logs, telemetry, WordyChain's package boundaries, and the harness experiment
  instead of presenting it as a philosophy he authored.
- Used the vocational-high-school and internship origin in About. Did not use
  the mother/factory-reset story or the personal mentor-agent idea.
- Added the Cyber Jawara writeup as an external HackMD block on the Writing
  index, not as a second local article. The TCP1P writeup remains the local
  summary with five chapters.
- Introduced each Work project before its architecture. Kept JMC's AI
  attribution in the visible narrative, and presented harness-agentic-sdlc as an
  experiment that did not fit the setup rather than as a product.
- Replaced the universal "challenges attack the tool" frame with the actual
  counts plus three concrete examples from the challenge repository.
- Removed the "claim/evidence/record" vocabulary from public copy. The About
  page now has four destinations, not six evidence rows.
