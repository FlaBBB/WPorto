# Proof Inventory — Fikri Muhammad Abdillah

Working document. Every row is traceable to a file on disk or a public repo.
Status: **verified** = I read the source myself. **unconfirmed** = needs Fikri's answer.

---

## A. Problemsetting — `Seleksi-Internal-LKS` (public repo)

Repo: https://github.com/FlaBBB/Seleksi-Internal-LKS
Author of all commits: FlaBBB <f12345ff67@gmail.com>. Last commit 2024-12-21.
Flag format: `GRFLKS24{...}` (16 occurrences), plus `hacktoday{...}` in aoace.
Event: internal selection CTF for LKS (Lomba Kompetensi Siswa). **Year unconfirmed.**

| # | Challenge | Category | Technique (from source) | Status |
|---|---|---|---|---|
| 1 | AES | Crypto | Double AES-CBC with shared IV; key = 4 digits repeated ×4; IV leaked in output | verified |
| 2 | The Return of Ex | Crypto | Repeating-key XOR (`LUBANGSAT`) over the flag | verified |
| 3 | [Hyperlink Blocked] | Crypto | RSA, e=0x13, small message (0x82 bytes); n and p−q given → recover p,q | verified |
| 4 | bibit | Rev | Obfuscated bitwise helpers (`a`,`b`,`c`,`d`); one assert per flag index | verified |
| 5 | book-a-flight | Rev | Byte-shift encode; key derived from strlen(name)+strlen(destination) | verified |
| 6 | your-passcode-sir | Rev | Per-character comparison chain | verified |
| 7 | Baby game | Pwn | Signed/unsigned compare in shop balance; negative amount bypass | verified |
| 8 | Ez game | Pwn | Stack overflow (`fgets` 120 into `char[80]`); `strncmp` dead-branch bypass | verified |
| 9 | The game | Pwn | Buffer overflow + ROP to `printf_something_wrong(0x19b6da8f2bdcb1ee)`; `-no-pie -fno-stack-protector` | verified |
| 10 | aoace | Web | Apache misconfiguration / index defacement | verified |
| 11 | rrec | Web | Arbitrary file upload; `.fff` appended to filename; MIME checked but extension not | verified |
| 12 | titik-akhir | Web | Session role escalation via `api.php` | verified |
| 13 | MyLogger | Forensic | USB HID pcapng → keystroke reconstruction (pyshark) | verified |
| 14 | basic-file-signature | Forensic | File signature / magic-byte recovery | verified |
| 15 | basic-info | Forensic | EXIF metadata | verified |

Note: `Cryptography/*/README.md` credits "Author: `Myra`". **Unconfirmed** whether that is
Fikri's handle or a co-author. Repo commits are all Fikri's.

---

## B. Problemsetting — `Cybers_security` → `CTF/My-CTF`

Repo: https://github.com/FlaBBB/Cybers_security (public, 3.6 GB)

| Item | Category | Content | Status |
|---|---|---|---|
| My-CTF/Binary Exploitation/1 | Pwn | chall.c | verified |
| My-CTF/Cryptography/1 | Crypto | encode.py + encoded.enc | verified |
| My-CTF/Cryptography/2 | Crypto | encode.py | verified |
| My-CTF/Cryptography/3 | Crypto | encode.py + cipher.txt | verified |

Technique in My-CTF/Cryptography/1: combination-enumeration seed encoding (not a standard
cipher) — custom index→permutation mapping.

---

## C. `CTF/LKSN SMK 30 Cybersecurity` — NOT authored work

**Correction: this is a CTFd dump, not Fikri's problemsetting.**

Evidence: `challs.json` is a CTFd export. Its own challenge description reads
"Selamat datang di Hari Pertama **LKSN SMK XXX** Cyber Security. Batas pengumpulan
laporan / POC adalah pada tanggal **25 Oktober 2022**" — a national LKS competition
event, held 2022. All 32 challenges carry `solves` counts from the live event.

Fikri's relationship to it: he dumped it with his own tool (CTFDump) and kept it as an
offline archive. That is a **tooling** story, not a problemsetting story.

Do NOT present the solve counts (e.g. "0 solves", "1750 pts") as any kind of
achievement. They are another event's statistics.

Scale for reference: 32 challenges, 9 categories, flag format LKSN{...}.

---

## D. Problemsetting — WRECKIT (2025 and 2026)

**No source found locally.** The only WRECKIT artefact is a *solver* writeup:
`~/Downloads/hacker nasa - WRECKIT 2026 Quals_compressed.pdf`
(team "hacker nasa": PETIR, msfir, yes — not Fikri's team).
Needs: which challenges, which year, which category.

---

## E. Problemsetting — PLAYIT (inferred)

Four challenges in `~/backup/.../Prob/Set/Tabungan/Reverse Engineering` use `PLAYIT{...}`:
PSVM, SharpDataFlow. Plus `THE{...}` (SeeSharpKnife), `SNI{...}` (S_mall_oC, asdf),
`Meta4Sec{...}` (weee). Event names **unconfirmed**.

---

## F. Local challenge archive (13, unconfirmed event)

`~/backup/smth/Programming/Cysec/Prob/Set/Tabungan/Reverse Engineering/`

| Challenge | Category | Technique | Status |
|---|---|---|---|
| PCRS | Rev | Skipjack cipher; key unwrapped at runtime via `GuiGetStyle` exchange + anti-debug | verified |
| SharpDataFlow | Rev | NativeAOT; cipher encoded as AST graph topology in `uint[] Blueprint`; Z3-solvable | verified |
| PSVM | Rev | Rule 30 cellular automaton as mutation state; dispatch-table VM | verified |
| LocklessConcurrencyMaze | Rev | Lockless atomics + memory ordering; timing check anti-debug | verified |
| SeeSharpKnife | Rev | .NET AOT; custom AES S-box | verified |
| S_mall_oC | Pwn | Custom malloc implementation | verified |
| denasm | Rev | Deno/WASM bytecode + custom stream cipher | verified |
| Intorvert | Rev | ptrace self-trace, rdtsc, indirect return-pointer abuse | verified |
| OhNoo | Rev | Polymorphic assembly, `.byte` random instructions, mprotect | verified |
| asdf | Rev | Compile-time LCG encryption via constexpr | verified |
| weee | Rev | Bit-slice flag checker, 3 chained delegates (C# AOT) | verified |
| wleee | Rev | Variant of weee | verified |
| test/GBA | — | GBA/butano experiment | unconfirmed |

---

## G. Writeups

| Writeup | Event | Team | Content | Format |
|---|---|---|---|---|
| Writeup Quals Gemastik 2026 | GEMASTIK XIX Quals 2026 | Sembarang Wes (Fikri, Agus Prasetyo, Masando Fami Ramadhan) | 11 challenges: Misc (Aya's number 4, Sieve), Rev (Dot Matrix, wraith, hexlock), Pwn (Nimbus, mantra, undertow), Crypto (common-encoding), Forensics (cinder) | Typst → PDF |
| TCP1P International 2024 | TCP1P 2024 | SNI | 5 rev challenges | Medium |
| Write-Up CTF Nike Ardilla | GEMASTIK 2026 | — | Rev/Crypto/Forensics subset | PDF |
| hacker nasa — WRECKIT 2026 Quals | WRECKIT 2026 | hacker nasa | Pwn/Web/Foren/Cry | PDF |

Solver counts are printed in the Gemastik writeup (e.g. `hexlock (22 ~ 366 pts)`,
`undertow (4 ~ 495 pts)`) — these are hard numbers usable as evidence.

---

## H. Tools

| Repo | What | Status |
|---|---|---|
| CTFDump | CTFd/rCTF/Gzctf/AD/SiberLab dumper; Google Drive + Mediafire download; resume support. Fork of realgam3/CTFDump | verified |
| hbctool | Hermes Bytecode RE tool (assemble/disassemble) | verified (metadata) |
| ctf-agent | "Autonomous CTF solver that races multiple AI models in parallel. 1st place BSidesSF 2026." **Private.** | unconfirmed |
| forge-ctf-template | Foundry exploit template (blockchain) | verified |

---

## I. Other

- Ethernaut solutions (`Cybers_security/Ethernaut`): Coin Flip, Telephone, Delegation, Force,
  King, Reentrance, Elevator — blockchain/security learning.
- `CTF/` also holds Pico-CTF, ringzer0ctf, Root-Me, stembactf, w3challs, 2023, 2024 —
  solver archive, not authored work.

---

## Open questions for Fikri

1. WRECKIT 2025 & 2026 — which challenges did you author? (name + category + year)
2. `ctf-agent` — "1st place BSidesSF 2026": did the tool win, or did you win using it?
   Can the repo be public, or at least described?
3. Blockchain challenges — you mentioned them; not found locally. Where are they?
4. `CTF/LKSN SMK 30 Cybersecurity` — authored by you, or collected event material?
5. `Seleksi-Internal-LKS` — which year, and who is "Myra"?
6. Local `Tabungan/Reverse Engineering` — which events do PLAYIT/THE/SNI/Meta4Sec map to?
