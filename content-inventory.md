# Content inventory — what the Portfolio Site can actually claim

Working document. Not published. Every row below is traceable to a file, a
commit, or a public repository; nothing here is inferred from memory.

Last assembled: 2026-11-15.

## How to read this

- **A — public and inspectable.** Source is public on GitHub. A visitor can
  verify the claim without trusting the author.
- **B — public but not inspectable.** The writeup or result is public; the
  source is not.
- **C — not published.** Cannot be cited on the site.

The site may only make a claim from tier A or B.

---

## 1. Authored challenges — 22, all tier A

Everything below is in `github.com/FlaBBB/ctf-challenges` with source, the
shipped artifact, and a solver or written route. That repository is the single
citation the site needs.

| # | Challenge | Event | Category | Difficulty |
|---|---|---|---|---|
| 1 | OhNoo | SNI CTF 2024 | Reverse | Medium |
| 2 | wleee | SNI CTF 2024 | Reverse | Medium |
| 3 | Baby game | Seleksi Internal LKS 2024 | Binary Exploitation | Easy |
| 4 | Ez game | Seleksi Internal LKS 2024 | Binary Exploitation | Easy |
| 5 | The game | Seleksi Internal LKS 2024 | Binary Exploitation | Medium |
| 6 | bibit | Seleksi Internal LKS 2024 | Reverse | Easy |
| 7 | rrec | Seleksi Internal LKS 2024 | Web | Medium |
| 8 | titik-akhir | Seleksi Internal LKS 2024 | Web | Easy |
| 9 | your-passcode-sir | Seleksi Internal LKS 2024 | Reverse | Beginner |
| 10 | Need Architect for This | Cyber Sentrix 2024 | Reverse | Medium |
| 11 | SBasc | Perisai Aegis CTF 2025 | Blockchain | Medium |
| 12 | SMed | Perisai Aegis CTF 2025 | Blockchain | Hard |
| 13 | Denasm | META4SEC 2025 | Reverse | Hard |
| 14 | SeeSharpKnife | META4SEC 2025 | Reverse | Hard |
| 15 | Intorvert | Wreck-It 6.0 2025 | Reverse | Hard |
| 16 | Jajajaja | SNI CTF 2025 | Reverse | Medium |
| 17 | S_mall_oC | SNI CTF 2025 | Reverse / pwn | Hard |
| 18 | againN2 | SNI CTF 2025 | Reverse | Easy |
| 19 | oh pinst | SNI CTF 2025 | Reverse | Medium |
| 20 | LCM | PLAYIT CTF 2026 | Reverse | Medium |
| 21 | PSVM | PLAYIT CTF 2026 | Reverse | Medium |
| 22 | SharpDF | PLAYIT CTF 2026 | Reverse | Hard |

**By category:** Reverse 15 (14 pure + S_mall_oC as Reverse/pwn), Binary
Exploitation 3, Web 2, Blockchain 2.
**By difficulty:** Beginner 1, Easy 5, Medium 10, Hard 6.
**By event:** LKS 2024 (7), SNI 2025 (4), PLAYIT 2026 (3), SNI 2024 (2),
META4SEC 2025 (2), Perisai Aegis 2025 (2), Cyber Sentrix 2024 (1),
Wreck-It 6.0 2025 (1).

### What the set argues

Eight of the twenty-two are about making a tool lie rather than hiding a
secret:

- **Decompilers** — wleee (bit-sliced checkers), SeeSharpKnife (custom S-box),
  SharpDF (cipher as graph topology)
- **Solvers** — PSVM (Rule 30 state), S_mall_oC (custom allocator)
- **Debuggers** — Intorvert (ptrace + rdtsc), LCM (watchdog SIGKILL)
- **Disassemblers** — OhNoo (rogue bytes), Denasm (WASM layer)

**Editorial note (2026-12-17).** The site no longer leads with that sentence.
Only eight of the twenty-two fit it, so using it as a universal frame would
overclaim. The Challenges page now states the volume and variety and uses three
concrete examples from this table instead.

### Not counted

| Challenge | Why |
|---|---|
| PCRS | Deliberately withheld from the public repo |
| plz-join, Gun Roulette, its-show-time | Cyber Ops Clash 2024 blockchain; source lost |
| asdf | Written, never published |
| aoace, book-a-flight | Authored by someone else |
| AES, The Return of Ex, [Hyperlink Blocked] | Authored by Myra |

---

## 2. Published writing

### 2.1 Cyber Jawara Internationals 2024 — HackMD

`hackmd.io/@FlaBBB/WU-CJ-International-24`

Team TCP1P × SNI × MAGER, **1st place**. Six challenges solved, **four First
Blood**.

| # | Challenge | Category | First Blood |
|---|---|---|---|
| 1 | AESaaS | Crypto | yes |
| 2 | Python is Hard | Reverse | — |
| 3 | Javascript is Easy | Reverse | yes |
| 4 | Intro to ETH | Blockchain | — |
| 5 | Nusantara Fortune Pool | Blockchain | yes |
| 6 | The Brothers Exchange | Blockchain | yes |

The blockchain half is the interesting part: three challenges, three First
Bloods, all reentrancy-shaped — including one whose own flag says the guard did
not work (`s0_w31rdz_th4t_mY_r3enTranCy_gu4rdz_n0t_w0rk1ngzZz`).

### 2.2 TCP1P International 2024 — Medium

Six articles, all 15 Oct 2024. Verified against the account's RSS feed.

| Article | Link |
|---|---|
| Writeup RE TCP1P International 2024 | `/writeup-re-tcp1p-international-2024-b1d925a2dd4c` |
| Rev / Serial (43 ~ 100pts) | `/rev-serial-43-100pts-b499ced121cf` |
| Rev / IDA Ghidra Me (8 ~ 321pts) | `/rev-ida-ghidra-me-8-321pts-e9bd952aec1e` |
| Rev / Nyann (6 ~ 431pts) | `/rev-nyann-6-431pts-a0999364ace4` |
| Rev / Average Flag Checker (5 ~ 504) | `/rev-average-flag-checker-5-504-4b489b58bbda` |
| Rev / WannaFlag (4 ~ 593pts) | `/rev-wannaflag-4-593pts-f925bfc32f72` |

One writeup with five challenges as its contents. 10th overall, 4th Indonesian
team, with team SNI. Already on the site in `src/lib/writing.ts`.

---

## 3. Tools

| Project | What it is | Tier |
|---|---|---|
| CTFDump | Offline CTF dumper — CTFd, rCTF, GZctf, A/D, SiberLab; Drive/Mediafire; resume | A |
| hbctool | Hermes Bytecode reverse-engineering tool (assemble/disassemble) | A |
| ctf-agent | Autonomous CTF solver racing multiple models | A (private) |

CTFDump is a fork of `realgam3/CTFDump` and has to be described as one.

`ctf-agent`'s repo description claims "1st place BSidesSF 2026". No public
result page has been found, so the site should not repeat the placement.

---

## 4. Totals the site can state

- **22 authored challenges** across 8 events, all with public source
- **2 published writeups** — Cyber Jawara 2024 (6 challenges, 4 First Blood,
  1st place) and TCP1P 2024 (5 challenges)
- **3 tools**, one a fork

Nothing else is public.

---

## 5. Open decisions

1. `wlee` or `wleee` — the repo directory is `wlee`, the commit and the
   challenge repo say `wleee`. The public repo uses `wleee`.
2. Does the site link the challenges repo directly, or summarise and link?
3. `ctf-agent`'s BSidesSF placement: is there a public result page?
