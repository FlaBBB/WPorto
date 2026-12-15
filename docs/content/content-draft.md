# Content Draft — plain text, no layout

Read this as the page's copy before any markup exists. Sections marked
**[NEEDS INPUT]** are placeholders I will not invent.

---

## Proposed structure

The current one-pager hides the strongest material. Proposed:

1. **Opening** (keep as-is — hero + sculpture)
2. **Work** (keep — 3 repos)
3. **Problemsetting** ← NEW, the strongest section
4. **Writing** (expand: 2 writeups, not 1)
5. **Tools** ← NEW (CTFDump, hbctool)
6. **Profile** (compress — it is currently the weakest)
7. **Contact** (cut height in half)

Archive as a separate section should be **deleted**; its content moves into
Problemsetting, where it belongs.

---

## 3. Problemsetting

### Heading

I build the challenges, not just the solves.

### Intro (2 sentences)

Most of what I know about security comes from breaking things. The other half comes
from building the things other people break — and then watching where they get stuck.

### Entry 1 — Seleksi-Internal-LKS

**Label:** Internal selection CTF · LKS
**Year:** [NEEDS INPUT]
**Scale:** 15 challenges across 5 categories
**Repo:** https://github.com/FlaBBB/Seleksi-Internal-LKS

Fifteen challenges written for an internal LKS selection round, covering every
category a contestant would face: binary exploitation, cryptography, forensics,
reverse engineering, and web.

The cryptography set is deliberately unkind. One challenge encrypts the flag twice
under two keys drawn from four digits, and leaks the IV in the output — the solve is
recognising that the leak makes the first layer free. Another hands you `n` and `p−q`
for an RSA key with a small public exponent, which is enough to recover both primes
without factoring anything.

The pwn set escalates: a signed comparison that accepts a negative purchase, then a
stack overflow behind a `strncmp` that can never be true, then a real ROP chain into a
function that checks one 64-bit constant.

The forensics set ends on a pcapng of USB HID traffic — the flag is not in a file, it
is in what someone typed, and reconstructing it means decoding keycodes and cursor
movement by hand.

**Categories:** Binary Exploitation (3) · Cryptography (3) · Forensic (3) ·
Reverse Engineering (3) · Web Exploitation (3)

### Entry 2 — LKSN SMK 30 Cybersecurity

**Do not use as problemsetting.** This is a CTFd dump of LKSN SMK XXX 2022 (a national
event), collected with CTFDump. It belongs in the Tools story as evidence the dumper
handles a real 32-challenge, 9-category event — not as authored work.

### Entry 3 — Reverse engineering set

**Label:** Local archive, event [NEEDS INPUT]
**Scale:** 13 challenges

These are the ones I am least sure anyone else can solve, and that is the point.

`PCRS` ships a binary with no key in it. The Skipjack key is unwrapped at runtime from
three shares held inside a helper library, exchanged through four stateful calls to
`GuiGetStyle`, mixed with the library's own ELF fingerprint, and run through a
768-round ARX schedule. The intended path is to stop on the exchange and capture the
shares — not to read the binary.

`SharpDataFlow` has no verification logic in its instructions at all. The cipher is a
directed acyclic graph stored as a `uint[]` blueprint; the program hydrates thousands
of nodes at runtime and evaluates them. Static analysis sees a generic graph evaluator
and nothing else. The solve is to extract the blueprint, rebuild the topology in
Python, and let Z3 solve the resulting equations.

`PSVM` mutates its own state with Rule 30 cellular automata, so the state evolution is
non-linear and Z3 cannot model it. `LocklessConcurrencyMaze` makes the answer depend on
thread interleaving and then checks that you did not step through it in a debugger.

The recurring idea: attack the assumption the tool makes. Decompilers assume control
flow is contiguous. Solvers assume the transform is algebraic. Debuggers assume they
are invisible.

---

## 4. Writing

### Heading

Writeups, in full.

### Entry 1 — GEMASTIK XIX Quals 2026

**Team:** Sembarang Wes (Fikri Muhammad Abdillah, Agus Prasetyo, Masando Fami Ramadhan)
**Content:** 11 challenges across Misc, Reverse, Pwn, Crypto, Forensics
**Format:** Typst → PDF
**Signal:** solver counts are printed per challenge — `undertow` was solved by 4 teams
(495 pts), `hexlock` by 22 (366 pts)

### Entry 2 — TCP1P International 2024

**Team:** SNI · 10th overall, 4th Indonesian team
**Content:** 5 reverse-engineering challenges
**Format:** Medium
**Signal:** the 593-pt challenge hid its final layer in a Structured Exception Handler

---

## 5. Tools

### Heading

Tools I built because the existing ones stopped short.

**CTFDump** — an offline copy of a CTF. Forked and extended to five platforms (CTFd,
rCTF, Gzctf, attack-defense, SiberLab), with Google Drive and Mediafire download
sources and resumable state so a 200-challenge dump survives a dropped connection.

**hbctool** — assemble and disassemble Hermes bytecode.

[NEEDS INPUT — ctf-agent, if publishable]

---

## 6. Profile (compressed)

Current version is 848px tall and says less than any of the above. Proposed: one
statement, three principles, and the evidence ledger collapsed to a single line.

**Keep:** "I like systems that explain themselves."
**Cut:** the six `qualification` disclaimers. Replace with one line at the bottom of
the page: *Everything here is public and checkable; nothing here claims a credential
it does not have.*
**Why:** the current version undercuts every claim before the reader reaches it.

---

## 7. Contact

Currently 666px tall for 219px of content. Cut to ~360px: heading, one line, three
links. Nothing else.

---

## Deletions

- **Archive section** — 902px for five words and two links. Moves into Problemsetting.
- **Reading Instrument** — the Writing section's chart. It is decorative by its own
  definition in CONTEXT.md, and the list already carries the content.
- **SparseStars on every section** — if every section sparkles, none does.
