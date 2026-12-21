---
title: "Writeup RE TCP1P International 2024"
deck: "Five reverse-engineering solves from TCP1P International 2024, in the order I solved them: a license check, a chunked binary breaking IDA, two custom VMs, and an SEH trap."
kind: "Reverse engineering"
language: "English"
platform: "Medium"
dateLabel: "Oct 15, 2024"
year: "2024"
order: 1
event: "TCP1P International 2024"
result: "10th overall · 4th Indonesian team"
contribution: "5 reverse-engineering solves with team SNI"
cover: "/images/writing/tcp1p-cover.webp"
coverAlt: "The TCP1P CTF 2024 scoreboard: Reverse category selected, five challenge cards listed with their points, and team ada SNI coyy at 10th overall and 4th in the Indonesian ranking."
coverCaption: "The event scoreboard at the close, with the Reverse category open."
coverWidth: 1324
coverHeight: 660
chapters:
  - id: serial
    name: "Rev / Serial"
    label: "Serial"
    points: "100 pts"
  - id: ida-ghidra-me
    name: "Rev / IDA Ghidra Me"
    label: "Chunks"
    points: "321 pts"
  - id: nyann
    name: "Rev / Nyann"
    label: "NekoVM"
    points: "431 pts"
  - id: average-flag-checker
    name: "Rev / Average Flag Checker"
    label: "Bytecode VM"
    points: "504 pts"
  - id: wannaflag
    name: "Rev / WannaFlag"
    label: "SEH"
    points: "593 pts · 3rd blood"
---

*First published on Medium in Indonesian on October 15, 2024; rewritten here in English. Quick search is on :kbd[Ctrl K].*

TCP1P International 2024 ran for two days in October. I played with team SNI, and we finished 10th overall and 4th among Indonesian teams. Here are the five reverse-engineering challenges I solved, in the order I solved them.

<h2 id="serial">Rev / Serial (43 ~ 100 pts)</h2>

:::challenge{name="Rev / Serial" category="Reverse engineering" points="100" solves="43" result="Solved" author="Marc" solver="flab · ada SNI coyy" files="Serial.exe"}
A C++/CLI `.NET` GUI checker asks for `name` and `serial`, rebuilds the expected serial from two hash constants, and decrypts the flag with AES-128-CBC when `name` is `Administrator`.

Flag: TCP1P{C3rt1fied_S3r14l_Cr4ck3r!}
:::

:::figure{src="/images/writing/tcp1p/serial-01.webp" alt="Rev / Serial challenge description on the TCP1P CTF 2024 platform." caption="Challenge description for Rev / Serial (100 pts) showing the serial format." credit="TCP1P CTF 2024" width=538 height=232}
:::

In this challenge, we got a Windows PE executable (`Serial.exe`). When we run it, a GUI window pops up asking for a `name` and a `serial`.

Firstly, let's check the binary using `file` in Linux. It reports `x86-64 Mono/.Net assembly`, meaning this is a .NET binary. Usually when we hit a .NET program, we can inspect it with a dedicated disassembler/decompiler like [dnSpy](https://github.com/dnSpy/dnSpy) or [ILSpy](https://github.com/icsharpcode/ILSpy). Here we'll use dnSpy.

```console title="file Serial.exe" caption="Checking the binary type with file in Linux."
> file Serial.exe
Serial.exe: PE32+ executable (GUI) x86-64 Mono/.Net assembly, for MS Windows, 7 sections
```

### Finding `WinMain()` in dnSpy

When we open the binary in dnSpy, there's a huge list of native/CRT functions (because it's a mixed-mode C++/CLI binary). Fortunately, dnSpy has a shortcut to jump straight to the entry point. After jumping, though, it lands on `WinMainCRTStartup()`, which is technically the runtime entry point, just not the actual logic we're looking for.

:::tip{title="Shortcut to land on WinMain via the debugger"}
Instead of digging through hundreds of C++/CLI wrappers manually, run the binary inside dnSpy (:kbd[F5]), hit Break once the window pops up, and walk up the Call Stack (:kbd[Ctrl+Alt+C]) directly to `WinMain()`.
:::

1. Start debugging inside dnSpy.
2. Once the window pops up asking for input, hit pause/break so it halts inside the Windows Forms message loop.
3. Open the Call Stack panel (:kbd[Ctrl+Alt+C]) and double-click the frame calling `Application.Run`, in this case `WinMain()`.

And just like that, we've got the real `WinMain()`, which initializes and launches `MainForm`.

::::figrow{cols=2}
:::figure{src="/images/writing/tcp1p/serial-03.webp" alt="dnSpy Call Stack pointing back to WinMain() in Serial.exe." caption="Jumping from the Call Stack straight to WinMain() while the window awaits input." credit="dnSpy v6.1.8" width=1024 height=552 pins="32.6,28.85,19.8,3.2:WinMain() instantiating MainForm;95,80:Serial.exe!<Module>.WinMain() frame in Call Stack"}
:::

:::figure{src="/images/writing/tcp1p/serial-04.webp" alt="CheckLicenseButton_Click inside MainForm calling checkSerial and DecryptFlag." caption="Inside CheckLicenseButton_Click: validating checkSerial() and checking Administrator before DecryptFlag()." credit="dnSpy v6.1.8" width=1024 height=552 pins="32,13,21,7:Reads nameTextBox and serialTextBox;37,74,59,7:Calls checkSerial() on user input;37,84,58,10:Checks Administrator -> DecryptFlag()"}
:::
::::

Inside `MainForm`, the button click callback reads `nameTextBox.Text` and `serialTextBox.Text`, then passes both into `<Module>.checkSerial()`. If valid and `name` is :mark[Administrator], it decrypts the flag ciphertext using the serial we entered.

:::data{label="Flag decryption parameters in MainForm"}
| Parameter | Value / Source | Notes |
| --- | --- | --- |
| Target `name` | `"Administrator"` | Checked via `text.Equals("Administrator")` |
| Cipher | `AES-128-CBC` | PKCS7 padding |
| Key (16 bytes) | `MD5(serial)` | Full serial string including `-` dashes |
| IV (16 bytes) | `serial.replace("-", "")` | 16 hex ASCII chars without `-` |

:::

### Reading `checkSerial` & Solver

`checkSerial` has a pretty massive decompiled function, so I trimmed it down to 3 main parts:

1. Our `name` input goes through a hash-like routine and produces two constants: `num` and `num6`.
2. Both values are used to construct an 8-byte serial array.
3. The array is formatted as `XXXX-XXXX-XXXX-XXXX` and compared against our input serial.

My solve is straightforward: just grab `num` and `num6` for `"Administrator"`, rebuild the serial in Python, and decrypt the flag.

```python title="solve.py" {42-44} collapse={1-27} annotations={43:"num6 fills the last 4 bytes of the serial; num recovers bytes 1 and 2 via XOR"} caption="Rebuilding the valid serial from num & num6 and decrypting the AES-CBC flag."
import hashlib
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

def decrypt_flag(serial, flag):
    # Remove hyphens from the serial and encode it
    serial_bytes = serial.replace("-", "").encode("ascii")
    # Create the key using MD5 hash of the serial
    key = hashlib.md5(serial.encode("ascii")).digest()
    # Convert the flag from hex string to bytes
    flag_bytes = bytes.fromhex(flag)
    # Create AES cipher
    cipher = AES.new(key, AES.MODE_CBC, iv=serial_bytes)
    # Decrypt the flag
    decrypted = cipher.decrypt(flag_bytes)
    # Remove padding and convert to string
    try:
        unpadded = unpad(decrypted, AES.block_size)
        # Find the last occurrence of '}'
        last_brace = unpadded.rfind(b"}")
        if last_brace != -1:
            result = unpadded[: last_brace + 1].decode("utf-8")
        else:
            result = unpadded.decode("utf-8")
    except ValueError:
        # If unpadding fails, just decode as is
        result = decrypted.decode("utf-8", errors="ignore")
    return result
    
num6 = 0xF8809629
serial = [
    0,# 0~0
    0,# 4~1
    0,# 8~2
    156,# 12~3
    num6 % 256,# 16~4
    (num6 >> 8) % 256,# 20~5
    (num6 >> 16) % 256,# 24~6
    (num6 >> 24) % 256,# 28~7
]
num = 0x0000BFFD
serial[2] = (num % 256) ^ serial[5]
serial[1] = (num >> 8) ^ serial[7]
serial[0] = (serial[6] ^ serial[1] ^ 85) % 256 ^ 167
serial = "-".join([bytes(serial[i:i+2]).hex() for i in range(0,len(serial), 2)]).upper()
print(f"Serial: {serial}")
c = "6a2b68f955d492a677f3bd5d22a078a39ca10936ef89cb12823617a1e1bc4d1c"
flag = decrypt_flag(serial, c)
print(f"Flag: {flag}")
```

:::flag{label="Flag"}
TCP1P{C3rt1fied_S3r14l_Cr4ck3r!}
:::

<h2 id="ida-ghidra-me">Rev / IDA Ghidra Me (8 ~ 321 pts)</h2>

:::challenge{name="Rev / IDA Ghidra Me" category="Reverse engineering" points="321" solves="8" result="Solved" author="rui" solver="flab · ada SNI coyy" files="chall"}
`main` and `encrypt` are split into chunks using a `lea rax; push rax; retn` gadget; NOPping out the separators lets IDA analyze and decompile the functions cleanly.

Flag: TCP1P{i_made_this_chall_at_the_middle_of_competition}
:::

:::figure{src="/images/writing/tcp1p/ida-ghidra-me-01.webp" alt="Rev / IDA Ghidra Me challenge description on the TCP1P CTF 2024 platform." caption="Challenge card for Rev / IDA Ghidra Me (321 pts)." credit="TCP1P CTF 2024" width=541 height=233}
:::

In this challenge, we got an ELF binary (`chall`). Running it without arguments outputs nothing, so let's open it up in IDA and see what's inside.

:::margin{id="gadget-9-byte" label="9-byte gadget"}
`lea rax, [rip+2]` points directly to the byte right after `push rax; retn`, so at runtime execution just falls straight through.
:::

Looking at the disassembly, the binary's functions are lightly obfuscated. In `main` and other functions, instead of returning normally, they push the next address and `retn` straight into the code below it. In IDA, `main` looks like it stops early at `0x401A84` (`sp-analysis failed`) even though the actual function continues way further down.

When we debug it, right after hitting the first `retn`:ref[gadget-9-byte], execution just moves straight onto the very next instruction below it, all the way until the end. Basically `main` and the other routines were chopped up into fake separate chunks to break the decompiler.

:::figure{src="/images/writing/tcp1p/ida-ghidra-me-02.webp" alt="IDA disassembly showing the lea rax, push rax, retn gadget breaking main into chunks." caption="Chunk main ending early at 0x401A84 right on lea rax, sub_401A85; push rax; retn." credit="IDA Pro" width=1024 height=546 wide="true" note="gadget-9-byte" pins="46,40,14,7:9-byte chunk separator (48 8D 05 02 00 00 00 50 C3);38,58,33,7:Following bytes parsed as separate function sub_401A85"}
:::

:::note{title="Why these 9 bytes can be patched with NOP"}
The byte sequence :mark[48 8D 05 02 00 00 00 50 C3] encodes `lea rax, [rip+2]`, `push rax`, `retn`. Because its target is literally the byte right after `C3`, replacing those 9 bytes with :spoiler[9 bytes of NOP (0x90)] doesn't change program behavior at all, and IDA recognizes the full function right away.
:::

### Patching & Decompilation

:::tabs{title="patch.py and decompiled result"}
```python title="patch.py" del={5} ins={8} annotations={5:"Replacing every 9-byte lea rax, [rip+2]; push rax; retn separator with 0x90"}
# from
# lea       rax, ...
# push      rax
# retn
original = [0x48,0x8D, 0x05, 0x02, 0x00, 0x00, 0x00, 0x50, 0xC3]
original = bytes(original)
# to nop
patch = [0x90] * len(original)
patch = bytes(patch)
elf = open("chall", "rb").read()
patched_elf = elf.replace(original, patch)
open("chall_patched", "wb").write(patched_elf)
```

```c title="chall_patched.c" {52-53} collapse={1-40} annotations={52:"__int64 constants in x86-64 are little-endian, so we reverse the byte order before decoding"} caption="Decompiled encrypt() and main() after NOPping all chunk separators."
unsigned __int64 __fastcall encrypt(char *key, char *input, char *output, unsigned __int64 len_input)
{
  unsigned __int64 result; // rax
  unsigned __int8 __i; // [rsp+2Ch] [rbp-124h]
  unsigned __int8 k; // [rsp+2Dh] [rbp-123h]
  unsigned __int8 _j; // [rsp+2Dh] [rbp-123h]
  char temp; // [rsp+2Eh] [rbp-122h]
  char t; // [rsp+2Eh] [rbp-122h]
  int i; // [rsp+30h] [rbp-120h]
  int j; // [rsp+34h] [rbp-11Ch]
  unsigned __int64 l; // [rsp+38h] [rbp-118h]
  char sbox[264]; // [rsp+40h] [rbp-110h]
  unsigned __int64 v14; // [rsp+148h] [rbp-8h]

  v14 = __readfsqword(0x28u);
  k = 0;
  for ( i = 0; i <= 255; ++i )
    sbox[i] = i;
  for ( j = 0; j <= 255; ++j )
  {
    k += sbox[j] + key[j % 8];
    temp = sbox[j];
    sbox[j] = sbox[k];
    sbox[k] = temp;
  }
  _j = 0;
  __i = 0;
  for ( l = 0LL; l < len_input; ++l )
  {
    _j += sbox[++__i];
    t = sbox[__i];
    sbox[__i] = sbox[_j];
    sbox[_j] = t;
    output[l] = sbox[(unsigned __int8)(sbox[__i] + sbox[_j])] ^ input[l];
  }
  result = v14 - __readfsqword(0x28u);
  if ( result )
    sub_44A2F0();
  return result;
}

int __fastcall main(int argc, const char **argv, const char **envp)
{
  int result; // eax
  unsigned __int64 len_input; // [rsp+10h] [rbp-160h]
  __int64 key; // [rsp+18h] [rbp-158h] BYREF
  char ciphertext[53]; // [rsp+20h] [rbp-150h] BYREF
  char output[256]; // [rsp+60h] [rbp-110h] BYREF
  unsigned __int64 canary; // [rsp+168h] [rbp-8h]

  canary = __readfsqword(0x28u);
  key = '\xE8\x14n\x13\x9B\xDAY\x9D';
  *(_QWORD *)ciphertext = '\xC6]\x8C\xE9\xE4Ih\x8F';
  *(_QWORD *)&ciphertext[8] = 'al\x1A!\x01\xF8\x85`';
  *(_QWORD *)&ciphertext[16] = 'f_\x81CXo|H';
  *(_QWORD *)&ciphertext[24] = '{\xB3\\[j\xBBQ\x12';
  *(_QWORD *)&ciphertext[32] = '\xF1\xA2R?\x19\x93\x17\x01';
  *(_QWORD *)&ciphertext[40] = '\x98\0a\xA0\x1D\xFB&\xE6';
  *(_DWORD *)&ciphertext[48] = '\xC8\x11\x9E\xB7';
  ciphertext[52] = 93;
  memset(output, 0, sizeof(output));
  if ( argc <= 1 )
    sub_40B070(1LL);
  len_input = strlen(argv[1]);
  encrypt((char *)&key, (char *)argv[1], output, len_input);
  if ( (unsigned int)strcmp(output, ciphertext, 53LL) )
    puts(&unk_498009);
  else
    puts(&unk_498004);
  result = 0;
  if ( canary != __readfsqword(0x28u) )
    sub_44A2F0();
  return result;
}
```
:::

After patching, `main` and `encrypt` look normal again. As shown above, the program takes our input from `argv[1]`, runs standard RC4 using an :math[8\ \text{byte}] key, and checks the output against the :math[53\ \text{byte}] `ciphertext`. Since RC4 is symmetric (:math[P_i = C_i \oplus K_i]), we can just decrypt `ciphertext` directly with the hardcoded key.

### Solver

```python title="solve.py" {16,29} annotations={29:"Each hex chunk needs its bytes reversed before XORing with the RC4 keystream"} caption="Reversing endianness of each __int64 / __int32 constant and decrypting the RC4 stream."
def rc4_stream(key):
    sbox = list(range(256))
    k = 0
    for i in range(256):
        k = (k + sbox[i] + key[i % len(key)]) % 256
        sbox[i], sbox[k] = sbox[k], sbox[i]

    i = 0
    j = 0
    while True:
        i = (i + 1) % 256
        j = (j + sbox[i]) % 256
        sbox[i], sbox[j] = sbox[j], sbox[i]
        yield sbox[((sbox[i] + sbox[j]) % 256) % 256]

key = b'\xE8\x14n\x13\x9B\xDAY\x9D'[::-1]
stream = rc4_stream(key)

ciphertext = [
    'C65D8CE9E449688F',
    '616C1A2101F88560',
    '665F8143586F7C48',
    '7BB35C5B6ABB5112',
    'F1A2523F19931701',
    '980061A01DFB26E6',
    '5DC8119EB7',
]

ciphertext = b"".join(map(lambda x: bytes.fromhex(x)[::-1], ciphertext))
plain = b""
for ks, x in zip(stream, ciphertext):
    plain += bytes([ks ^ x])
    
print(plain)
```

:::flag{label="Flag"}
TCP1P{i_made_this_chall_at_the_middle_of_competition}
:::

<h2 id="nyann">Rev / Nyann (6 ~ 431 pts)</h2>

:::challenge{name="Rev / Nyann" category="Reverse engineering" points="431" solves="6" result="Solved" author="aseng" solver="flab · ada SNI coyy" files="nyann"}
The `nyann` binary embeds a NekoVM (`.n`) bytecode module straight inside the ELF; extracting and dumping it with `nekoc` reveals a two-stage character substitution on `food.txt`.

Flag: TCP1P{miamaow_c4t_1s_lyf3_n3k0_chan_is_4ever}
:::

:::figure{src="/images/writing/tcp1p/nyann-01.webp" alt="Rev / Nyann challenge description on the TCP1P CTF 2024 platform." caption="Challenge description for Nyann (431 pts) hinting at NekoVM." credit="TCP1P CTF 2024" width=542 height=257}
:::

In this challenge, we get a binary `nyann`. Looking at the description, we need [NekoVM](https://nekovm.org/) to solve it. NekoVM is the compiler and VM for the Neko language, which executes `.n` bytecode files.

> *The compiler converts a source `.neko` file into a bytecode `.n` file that can be executed using the Virtual Machine. The compiler is written in Neko itself, and is still very fast.*

The problem is there's no `.n` file anywhere in the attachments, just one ELF binary. Running it prints `Usage: ./nyann food.txt`, meaning it expects a file argument that probably holds our flag. Let's open it in IDA.

:::figure{src="/images/writing/tcp1p/nyann-02.webp" alt="Executing ./nyann with no arguments prints Usage: ./nyann food.txt." caption="Running ./nyann prints the expected input filename food.txt." credit="Author terminal" width=335 height=62}
:::

### Finding the Embedded Bytecode

::::figrow{cols=2}
:::figure{src="/images/writing/tcp1p/nyann-03.webp" alt="Pseudocode of main in IDA showing the NekoVM 2.3.0 Haxe Foundation banner." caption="main matches the standard neko (NekoVM 2.3.0) interpreter runtime." credit="IDA Pro" width=1024 height=546 pins="24,33,27,14:Returns after -version banner;25,73,56,5:NekoVM 2.3.0 usage string"}
:::

:::figure{src="/images/writing/tcp1p/nyann-04.webp" alt="neko_has_embedded_module checking for NEKO magic bytes." caption="neko_has_embedded_module() scans the ELF for embedded .n bytecode via elf_find_embedded_bytecode()." credit="IDA Pro" width=1024 height=546 pins="76,33:elf_find_embedded_bytecode() lookup;24,54,24,10:Checks 4-byte 'NEKO' header"}
:::
::::

After poking around in IDA, `main` looks identical to the standard `neko` interpreter, calling `neko_has_embedded_module()` and `elf_find_embedded_bytecode()`. It looks for a 4-byte `NEKO` header inside the ELF, meaning the compiled `.n` bytecode is embedded right at the tail starting with `4E 45 4B 4F`.

We can find that `NEKO` header offset (`0x5890`) and carve the module out using [ImHex](https://github.com/WerWolv/ImHex), then dump the instructions with `nekoc -d`.

:::figure{src="/images/writing/tcp1p/nyann-05.webp" alt="ImHex highlighting NEKO magic bytes 4E 45 4B 4F at offset 0x00005890." caption="Found the embedded NEKO bytecode header at 0x00005890 in ImHex." credit="ImHex" width=1024 height=546 wide="true" pins="6,38,7,4:Hex 4E 45 4B 4F (NEKO) at 0x5890;35,40:ASCII NEKO signature"}
:::

```console title="nekoc" caption="Using nekoc -d to dump bytecode from the extracted .n module."
> ./nekoc --help
Neko Compiler v2.3.0 - (c)2005-2013 Haxe Foundation
 Usage : neko [options] files...
 Options :
  -d <file> : dump bytecode
```

### Reversing the Two-Stage Substitution

Dumping it with `nekoc -d` gives us a massive `.dump` file with over 11,000 lines of instructions. That looks intimidating, but the core logic actually boils down to something pretty short:

1. Read the contents of the file passed in `food.txt`.
2. Initialize three substitution string arrays (`a1`, `a2`, `a3`).
3. Substitute characters in two passes: `a1 -> a2`, then `a2 -> a3`.
4. Check the output against the target integer array `r` (the ciphertext).

:::note{title="Why those three string arrays stood out"}
I checked the lengths of those three arrays on a whim and noticed they all had the exact same length (:math[68] chars). I had also solved a very similar chall before at IFEST (`Rev/LinkedIn`) built with Haxe/NekoVM, so I recognized the substitution pattern immediately without having to read through all 11k+ lines.
:::

```python title="solve.py" wrap {8-9,12} annotations={12:"Invert both substitution maps backwards: a3 -> a2, then a2 -> a1"} caption="Reversing the two-stage substitution over array r."
a1 = [ "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o", "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "!", "?", "{", "}", "@", "_" ]
a2 = [ "_", "F", "C", "I", "{", "B", "6", "m", "R", "9", "S", "k", "@", "E", "T", "W", "J", "f", "2", "u", "H", "N", "K", "1", "0", "g", "Z", "h", "U", "Q", "G", "Y", "i", "j", "L", "}", "D", "M", "n", "!", "q", "P", "3", "O", "8", "w", "4", "d", "r", "a", "x", "p", "s", "A", "7", "b", "V", "v", "l", "5", "t", "y", "?", "c", "o", "X", "z", "e" ]
a3 = [ "8", "T", "S", "W", "L", "s", "}", "t", "d", "P", "m", "0", "r", "a", "6", "w", "D", "C", "Z", "B", "4", "9", "h", "U", "3", "I", "n", "z", "5", "f", "Y", "{", "2", "e", "O", "Q", "i", "p", "K", "_", "V", "!", "@", "R", "?", "1", "7", "j", "l", "o", "N", "H", "b", "X", "q", "k", "E", "x", "M", "y", "F", "G", "g", "u", "v", "J", "A", "c" ]

r = [ 104, 90, 109, 104, 109, 51, 50, 99, 114, 76, 102, 99, 84, 53, 99, 57, 79, 119, 87, 99, 85, 87, 52, 56, 99, 114, 67, 109, 85, 99, 90, 53, 99, 76, 54, 123, 54, 122 ]
r = [ x for x in bytes(r).decode() ]

sub1 = {x: y for x, y in zip(a3, a2)}
sub2 = {x: y for x, y in zip(a2, a1)}

for i in range(len(r)):
    r[i] = sub2[sub1[r[i]]]
    
r = "".join(r)
print(r)
```

:::flag{label="Flag"}
TCP1P{miamaow_c4t_1s_lyf3_n3k0_chan_is_4ever}
:::

<h2 id="average-flag-checker">Rev / Average Flag Checker (5 ~ 504 pts)</h2>

:::challenge{name="Rev / Average Flag Checker" category="Reverse engineering" points="504" solves="5" result="Solved" author="ryuk" solver="flab · ada SNI coyy" files="chall"}
A custom VM runs a huge stack-allocated bytecode array while two `ptrace` anti-debug checks corrupt `[rbp+valid_count]`; patching both out and dumping from GDB reveals chained RC4 plus an index permutation.

Flag: TCP1P{h0w_d1d_y0u_50lv3_th1s_ch4ll?_9b14fa}
:::

:::figure{src="/images/writing/tcp1p/average-flag-checker-01.webp" alt="Rev / Average Flag Checker challenge description on the TCP1P CTF 2024 platform." caption="Challenge description for Average Flag Checker (504 pts, 5 solves)." credit="TCP1P CTF 2024" width=538 height=234}
:::

In this chall, we get a binary `chall`. When we run it, it asks for an input (probably the flag, so it's a flag checker). As usual, let's disassemble and analyze it first.

When we open it in IDA, it refuses to decompile `main` because there are just way too many instructions. That means we have to read the assembly directly; fortunately, most of `main` is just pushing constants into a huge array.

We can break `main` down into 5 parts:

1. Some setup at the start, including creating `kosong.txt` and stuffing its bytes into the array too (didn't dig too deep into this part).
2. Asking for user input and storing it.
3. The biggest part: filling the huge stack array with constants, mixing our input right into the middle of it.
4. Passing that giant array into a VM executor function (`vm`).
5. Checking if one of the resulting values equals 1 at the end.

:::figure{src="/images/writing/tcp1p/average-flag-checker-02.webp" alt="Disassembly of main calling vm and checking register 1 afterwards." caption="Calling vm right after filling the giant stack bytecode array in main." credit="IDA Pro" width=1024 height=546 wide="true" pins="46,46,16,7:call vm with rdi = bytecode"}
:::

### Anti-Debug `ptrace` & VM Layout

Before we dump that bytecode array straight from memory, there's an anti-debugger trap: two `ptrace` calls that mutate `[rbp+valid_count]` and ruin the dump unless patched first.

:::gotcha{title="Double ptrace skews valid_count"}
When running normally without a debugger, the first `ptrace` returns `0` and sets `[rbp+valid_count] = 2`, then the second multiplies it by `3` so it ends up as `6`. Under GDB, the first `ptrace` returns `-1` and skips the setup, leaving `valid_count == 0 != 6` so the check/bytecode goes wrong. Patch both checks out before dumping in GDB.
:::

::::figrow{cols=2}
:::figure{src="/images/writing/tcp1p/average-flag-checker-03.webp" alt="First ptrace check setting valid_count to 2." caption="First ptrace check: sets [rbp+valid_count] = 2 if not debugged." credit="IDA Pro" width=1024 height=546}
:::

:::figure{src="/images/writing/tcp1p/average-flag-checker-04.webp" alt="Second ptrace check multiplying valid_count by 3." caption="Second ptrace check: multiplies [rbp+valid_count] by 3." credit="IDA Pro" width=1024 height=546}
:::
::::

:::figure{src="/images/writing/tcp1p/average-flag-checker-05.webp" alt="Cross-references to valid_count in IDA." caption="All references to valid_count: 0 -> 2 -> 6, then cmp [rbp+valid_count], 6." credit="IDA Pro" width=688 height=245}
:::

Next, let's check `instruction_runner` inside the VM executor to map out what each opcode and register does.

```c title="vm.c" folded {169,199,202,239} collapse={26-84} annotations={202:"JNE checks the low byte of ACC and moves the VM stack pointer at bytecode[0x26]"} caption="get_register, next_byte, and instruction_runner from chall (collapsed by default; expand to inspect all opcodes)."
__int64 __fastcall get_register(int *base_stack, int idx)
{
  return (unsigned int)base_stack[idx + 5];
}

int *__fastcall set_register(int *bytecode, int a2, int a3)
{
  int *result; // rax

  result = bytecode;
  bytecode[a2 + 5] = a3;
  return result;
}

__int64 __fastcall next_byte(int *stack)
{
  int v1; // eax
  unsigned int res; // [rsp+14h] [rbp-4h]

  res = stack[(int)get_register(stack, 33) + 41];
  v1 = get_register(stack, 33);
  set_register(stack, 33, v1 + 1);
  return res;
}

__int64 __fastcall instruction_runner(int *bytecode, int instruction)
{
  __int64 result; // rax
  int v3; // eax
  unsigned int v4; // eax
  int v5; // eax
  int v6; // [rsp+10h] [rbp-E0h]
  int v7; // [rsp+14h] [rbp-DCh]
  int v8; // [rsp+18h] [rbp-D8h]
  int v9; // [rsp+1Ch] [rbp-D4h]
  int v10; // [rsp+20h] [rbp-D0h]
  unsigned int r0; // [rsp+24h] [rbp-CCh]
  int v12; // [rsp+28h] [rbp-C8h]
  int v13; // [rsp+2Ch] [rbp-C4h]
  char v14; // [rsp+30h] [rbp-C0h]
  int v15; // [rsp+38h] [rbp-B8h]
  int v16; // [rsp+3Ch] [rbp-B4h]
  char v17; // [rsp+40h] [rbp-B0h]
  int r0_3; // [rsp+44h] [rbp-ACh]
  int r1_2; // [rsp+48h] [rbp-A8h]
  int r0_2; // [rsp+4Ch] [rbp-A4h]
  int r1_1; // [rsp+50h] [rbp-A0h]
  int r_r0; // [rsp+54h] [rbp-9Ch]
  int m_r1; // [rsp+58h] [rbp-98h]
  int v24; // [rsp+60h] [rbp-90h]
  int v25; // [rsp+64h] [rbp-8Ch]
  unsigned int v26; // [rsp+68h] [rbp-88h]
  int v27; // [rsp+6Ch] [rbp-84h]
  int v28; // [rsp+70h] [rbp-80h]
  int v29; // [rsp+74h] [rbp-7Ch]
  int v30; // [rsp+78h] [rbp-78h]
  int v31; // [rsp+7Ch] [rbp-74h]
  int v32; // [rsp+80h] [rbp-70h]
  int v33; // [rsp+84h] [rbp-6Ch]
  int v34; // [rsp+88h] [rbp-68h]
  int v35; // [rsp+8Ch] [rbp-64h]
  int v36; // [rsp+90h] [rbp-60h]
  int v37; // [rsp+94h] [rbp-5Ch]
  int v38; // [rsp+98h] [rbp-58h]
  unsigned int v39; // [rsp+9Ch] [rbp-54h]
  int v40; // [rsp+A0h] [rbp-50h]
  int v41; // [rsp+A4h] [rbp-4Ch]
  int v42; // [rsp+A8h] [rbp-48h]
  int v43; // [rsp+ACh] [rbp-44h]
  int v44; // [rsp+B0h] [rbp-40h]
  int v45; // [rsp+B4h] [rbp-3Ch]
  int v46; // [rsp+B8h] [rbp-38h]
  int v47; // [rsp+BCh] [rbp-34h]
  char v48; // [rsp+C0h] [rbp-30h]
  int v49; // [rsp+C8h] [rbp-28h]
  int v50; // [rsp+CCh] [rbp-24h]
  int v51; // [rsp+D0h] [rbp-20h]
  int v52; // [rsp+D4h] [rbp-1Ch]
  int v53; // [rsp+D8h] [rbp-18h]
  int byte; // [rsp+DCh] [rbp-14h]
  int v55; // [rsp+E0h] [rbp-10h]
  int v56; // [rsp+E4h] [rbp-Ch]
  int r0_1; // [rsp+E8h] [rbp-8h]
  int r1; // [rsp+ECh] [rbp-4h]

  result = (unsigned int)(instruction - 0x10);
  switch ( instruction )
  {
    case 0x10:                                  // ldi (load immediate)
      r0_1 = next_byte(bytecode);
      r1 = next_byte(bytecode);
      result = (__int64)set_register(bytecode, r1, r0_1);
      break;
    case 0x11:                                  // ldr (load register)
      byte = next_byte(bytecode);
      v55 = next_byte(bytecode);
      v56 = get_register(bytecode, byte);
      result = (__int64)set_register(bytecode, v55, v56);
      break;
    case 0x12:                                  // str (store register - code stack)
      v51 = next_byte(bytecode);
      v52 = next_byte(bytecode);
      v53 = get_register(bytecode, v51);
      result = (__int64)bytecode;
      bytecode[v52 + 41] = v53;
      break;
    case 0x13:                                  // lea (load effective address - code stack)
      v49 = next_byte(bytecode);
      v50 = next_byte(bytecode);
      result = (__int64)set_register(bytecode, v50, bytecode[v49 + 41]);
      break;
    case 0x14:                                  // movabs (move value from constant to safe memmory)
      v48 = next_byte(bytecode);
      result = *((_QWORD *)bytecode + 0x8015) + (int)next_byte(bytecode);
      *(_BYTE *)result = v48;
      break;
    case 0x15:                                  // ld (load - code stack)
      v45 = next_byte(bytecode);
      v46 = next_byte(bytecode);
      v47 = get_register(bytecode, v45);
      result = (__int64)set_register(bytecode, v46, bytecode[v47 + 41]);
      break;
    case 0x16:                                  // add
      v41 = next_byte(bytecode);
      v42 = next_byte(bytecode);
      v43 = get_register(bytecode, v41);
      v44 = get_register(bytecode, v42);
      result = (__int64)set_register(bytecode, 32, v44 + v43);
      break;
    case 0x17:                                  // xor
      v37 = next_byte(bytecode);
      v38 = next_byte(bytecode);
      v39 = get_register(bytecode, v37);
      v40 = get_register(bytecode, v38);
      result = (__int64)set_register(bytecode, 32, v40 ^ v39);
      break;
    case 0x18:                                  // add immediate
      v34 = next_byte(bytecode);
      v35 = next_byte(bytecode);
      v36 = get_register(bytecode, v35);
      result = (__int64)set_register(bytecode, 32, v34 + v36);
      break;
    case 0x19:                                  // sub immediate
      v31 = next_byte(bytecode);
      v32 = next_byte(bytecode);
      v33 = get_register(bytecode, v32);
      result = (__int64)set_register(bytecode, 32, v33 - v31);
      break;
    case 0x1A:                                  // sub
      v27 = next_byte(bytecode);
      v28 = next_byte(bytecode);
      v29 = get_register(bytecode, v27);
      v30 = get_register(bytecode, v28);
      result = (__int64)set_register(bytecode, 32, v29 - v30);
      break;
    case 0x1B:
      result = (__int64)set_register(bytecode, 32, 33);
      break;
    case 0x1C:                                  // dec
      v3 = get_register(bytecode, 32);
      result = (__int64)set_register(bytecode, 32, v3 - 1);
      break;
    case 0x1F:                                  // and immediate
      v24 = next_byte(bytecode);
      v25 = next_byte(bytecode);
      v26 = get_register(bytecode, v24);
      result = (__int64)set_register(bytecode, 32, v25 & v26);
      break;
    case 0x20:                                  // swap
      r0_2 = next_byte(bytecode);
      r1_1 = next_byte(bytecode);
      r_r0 = get_register(bytecode, r0_2);
      m_r1 = bytecode[r1_1 + 41];
      bytecode[r1_1 + 41] = bytecode[r_r0 + 41];
      result = (__int64)bytecode;
      bytecode[r_r0 + 41] = m_r1;
      break;
    case 0x21:                                  // lea (load effective address - safe memmory)
      r0_3 = next_byte(bytecode);
      r1_2 = next_byte(bytecode);
      result = (__int64)set_register(bytecode, r1_2, *(char *)(*((_QWORD *)bytecode + 0x8015) + r0_3));
      break;
    case 0x22:                                  // str (store register - safe memory)
      v15 = next_byte(bytecode);
      v16 = next_byte(bytecode);
      v17 = get_register(bytecode, v15);
      result = *((_QWORD *)bytecode + 0x8015) + v16;
      *(_BYTE *)result = v17;
      break;
    case 0x23:                                  // movabs (move value from constant to safe memmory)
      v14 = next_byte(bytecode);
      result = *((_QWORD *)bytecode + 0x8015) + (int)next_byte(bytecode);
      *(_BYTE *)result = v14;
      break;
    case 0x24:                                  // jne
      v12 = next_byte(bytecode);
      v13 = next_byte(bytecode);
      result = (unsigned __int8)get_register(bytecode, 32);
      if ( v12 != (unsigned __int8)result )
      {
        result = (__int64)bytecode;
        bytecode[0x26] = v13;                   // set stack pointer
      }
      break;
    case 0x25:
      r0 = next_byte(bytecode);
      sub_95075(*((int **)bytecode + 1), r0);
      result = (__int64)bytecode;
      ++bytecode[4];
      break;
    case 0x26:
      v10 = next_byte(bytecode);
      v4 = get_register(bytecode, v10);
      sub_95075(*((int **)bytecode + 1), v4);
      result = (__int64)bytecode;
      ++bytecode[4];
      break;
    case 0x27:
      v9 = next_byte(bytecode);
      v5 = sub_950C9(*((int ***)bytecode + 1));
      set_register(bytecode, v9, v5);
      result = (__int64)bytecode;
      --bytecode[4];
      break;
    case 0x28:                                  // call
      v8 = next_byte(bytecode);
      store_reg((int **)bytecode);
      result = (__int64)set_register(bytecode, 33, v8);
      break;
    case 0x29:                                  // call reg
      v6 = next_byte(bytecode);
      v7 = get_register(bytecode, v6);
      store_reg((int **)bytecode);
      result = (__int64)set_register(bytecode, 33, v7);
      break;
    case 0x2A:
      result = (__int64)restore_reg(bytecode);
      break;
    case 0x2B:                                  // halt
      result = (__int64)bytecode;
      *(_BYTE *)bytecode = 1;
      break;
    default:
      return result;
  }
  return result;
}

__int64 __fastcall go(int *bytecode)
{
  int instruction; // [rsp+1Ch] [rbp-4h]

  instruction = next_byte(bytecode);
  return instruction_runner(bytecode, instruction);
}

__int64 __fastcall vm(int *bytecode)
{
  __int64 bytecode_1; // rax

  go(bytecode);
  bytecode_1 = *(unsigned __int8 *)bytecode;
  if ( !(_BYTE)bytecode_1 )
    return vm(bytecode);
  return bytecode_1;
}
```

:::data{label="Core VM registers and opcodes"}
| Index | Symbol | Purpose |
| --- | --- | --- |
| `0..7` | `R0`–`R7` | General-purpose registers |
| `32` | `ACC` | ALU result accumulator (`0x16`–`0x1F`) |
| `33` (`0x26`) | `SP` | VM program counter / instruction pointer (`+41`) |
| `0x10`–`0x15` | `LDI / MOVR / STR / LEA / LD` | Moves values between registers and the VM stack |
| `0x20` | `SWAP` | Swaps `[Stack+reg]` and `[Stack+idx]` (used in RC4 KSA & PRGA) |
| `0x24` / `0x2B` | `JNE / HALT` | Branches when `ACC & 0xff != imm`, and halts |

:::

### Dumping, Disassembler & Solver

With the opcodes mapped out, we can just dump the bytecode buffer right before `call vm` in GDB, then write a small disassembler/simplifier to read the logic (sorry, a bit messy).

:::tabs{title="extract_gdb.py, disasm.py, and solve.py"}
```python title="extract_gdb.py" {5,8}
flag = b"abcdf{aaaabaaacaaadaaaeaaafaaagaaah}"
open("flag.txt", "wb").write(flag)
gdb.execute("init-gef")
gdb.execute("file chall")
gdb.Breakpoint("*0x00005555555e8e0a")
gdb.execute("r < flag.txt")
# execute and check the output
bytecode = gdb.execute("x/50000wx $rdi", to_string=True)
open("bytecode.txt", "w").write(bytecode)
gdb.execute("exit")
```

```python title="disasm.py" {169,173} collapse={1-44} annotations={169:"simplify() folds ALU -> MOVR -> STR and consecutive SUB patterns into single readable lines"}
from enum import Enum

class Register(Enum):
    R0 = 0
    R1 = 1
    R2 = 2
    R3 = 3
    R4 = 4
    R5 = 5
    R6 = 6
    R7 = 7
    # Accumulator, in code this is used to return of arithmetic operations
    ACC = 32
    SP = 33
    LR = 34 # Link Register, used to store the return address of a subroutine call

class Instruction(Enum):
    LDI = 0x10 # Load Immediate 
    MOVR = 0x11 # Move Register (REG -> REG)
    STRS = 0x12 # Store Register (REG -> stack)
    LEAS = 0x13 # Load Effective Address
    MOVABS1 = 0x14 # Move Absolute (cons -> smem)
    LD  = 0x15 # Load - Code stack
    ADD = 0x16 # Add (-> ACC)
    XOR = 0x17 # XOR (-> ACC)
    ADDI = 0x18 # Add Immediate (-> ACC)
    SUBI = 0x19 # Subtract Immediate (-> ACC)
    SUB = 0x1A # Subtract (-> ACC)
    SET = 0x1B # Set (33 -> ACC), dont know what this does
    DEC = 0x1C # Decrement (-> ACC)
    ANDI = 0x1F # AND Immediate (-> ACC)
    SWAP = 0x20 # Swap (reg <> smem)
    LEAM = 0x21 # Load Effective Address (smem -> REG)
    STRM = 0x22 # Store Register (REG -> smem)
    MOVABS2 = 0x23 # Move Absolute (cons -> smem)
    JNE = 0x24 # Jump if not equal, if (a != ACC) jump to b
    UNK1 = 0x25 # Unknown, no idea
    UNK2 = 0x26 # Unknown, no idea
    UNK3 = 0x27 # Unknown, no idea
    CALLI = 0x28 # Call immediate
    CALL = 0x29 # Call subroutine
    RET = 0x2A # Return from subroutine
    HALT = 0x2B # Halt

poped = []
line = 0
def dump_bytecode(bytecode):
    global line
    def next_byte():
        global line
        r = bytecode.pop(0)
        poped.append(r)
        line += 1
        return r

    def pop_poped():
        global poped
        r = " ".join([hex(x)[2:] for x in poped])
        poped = []

    def get_line():
        global poped, line
        return line - len(poped)
    
    res = []
    while bytecode:
        instr = next_byte()
        if instr == Instruction.LDI.value:
            val = next_byte()
            reg = next_byte()
            res.append(f"{hex(get_line())}:\tLDI({hex(instr)}),\t\t{Register(reg).name} <- {hex(val)}\t\t\t\t\t\t\t\t\t")
        elif instr == Instruction.MOVR.value:
            src = next_byte()
            dst = next_byte()
            res.append(f"{hex(get_line())}:\tMOVR({hex(instr)}),\t\t{Register(dst).name} <- {Register(src).name}\t\t\t\t\t\t\t\t\t")
        elif instr == Instruction.STRS.value:
            src = next_byte()
            to = next_byte()
            res.append(f"{hex(get_line())}:\tSTR({hex(instr)}),\t\t{Register(src).name} -> [Stack+{hex(to)}]\t\t\t\t\t\t\t")
        elif instr == Instruction.LEAS.value:
            to = next_byte()
            val = next_byte()
            res.append(f"{hex(get_line())}:\tLEA({hex(instr)}),\t\t{Register(val).name} <- [Stack+{hex(to)}]\t\t\t\t\t\t\t")
        elif instr in [Instruction.MOVABS1.value, Instruction.MOVABS2.value]:
            val = next_byte()
            to = next_byte()
            res.append(f"{hex(get_line())}:\tMOVABS({hex(instr)}),\t\t[SMem+{hex(to)}] <- {hex(val)}\t\t\t\t\t\t\t\t")
        elif instr == Instruction.LD.value:
            to = next_byte()
            val = next_byte()
            res.append(f"{hex(get_line())}:\tLD({hex(instr)}),\t\t{Register(val).name} <- [Stack+R{to}]\t\t\t\t\t\t\t\t")
        elif instr == Instruction.ADD.value:
            r0 = next_byte()
            r1 = next_byte()
            res.append(f"{hex(get_line())}:\tADD({hex(instr)}),\t\tACC <- {Register(r0).name} + {Register(r1).name}\t\t\t\t\t\t\t\t")
        elif instr == Instruction.XOR.value:
            r0 = next_byte()
            r1 = next_byte()
            res.append(f"{hex(get_line())}:\tXOR({hex(instr)}),\t\tACC <- {Register(r0).name} ^ {Register(r1).name}\t\t\t\t\t\t\t\t")
        elif instr == Instruction.ADDI.value:
            val = next_byte()
            val = next_byte()
            res.append(f"{hex(get_line())}:\tADDI({hex(instr)}),\t\tACC <- {Register(val).name} + {hex(val)}\t\t\t\t\t\t\t\t")
        elif instr == Instruction.SUBI.value:
            val = next_byte()
            val = next_byte()
            res.append(f"{hex(get_line())}:\tSUBI({hex(instr)}),\t\tACC <- {Register(val).name} - {hex(val)}\t\t\t\t\t\t\t\t")
        elif instr == Instruction.SUB.value:
            r0 = next_byte()
            r1 = next_byte()
            res.append(f"{hex(get_line())}:\tSUB({hex(instr)}),\t\tACC <- {Register(r0).name} - {Register(r1).name}\t\t\t\t\t\t\t\t")
        elif instr == Instruction.SET.value:
            res.append(f"{hex(get_line())}:\tSET({hex(instr)}),\t\tACC <- 33 (<SPACE>)\t\t\t\t\t\t\t\t")
        elif instr == Instruction.DEC.value:
            res.append(f"{hex(get_line())}:\tDEC({hex(instr)}),\t\tACC--\t\t\t\t\t\t\t\t")
        elif instr == Instruction.ANDI.value:
            reg = next_byte()
            val = next_byte()
            res.append(f"{hex(get_line())}:\tANDI({hex(instr)}),\t\tACC <- {Register(reg).name} & {hex(val)}\t\t\t\t\t\t\t")
        elif instr == Instruction.SWAP.value:
            r0 = next_byte()
            r1 = next_byte()
            res.append(f"{hex(get_line())}:\tSWAP({hex(instr)}),\t\t[Stack+{Register(r0).name}] <-> [Stack+{hex(r1)}]\t\t\t\t\t")
        elif instr == Instruction.LEAM.value:
            to = next_byte()
            val = next_byte()
            res.append(f"{hex(get_line())}:\tLEA({hex(instr)}),\t\t{Register(val).name} <- [SMem+{hex(to)}]\t\t\t\t\t\t\t\t")
        elif instr == Instruction.STRM.value:
            src = next_byte()
            to = next_byte()
            res.append(f"{hex(get_line())}:\tSTR({hex(instr)}),\t\t[SMem+{hex(to)}] <- {Register(src).name}\t\t\t\t\t\t\t\t")
        elif instr == Instruction.JNE.value:
            val = next_byte()
            to = next_byte()
            res.append(f"{hex(get_line())}:\tJNE({hex(instr)}),\t\tIf {Register(32).name} != {hex(val)} then jump to {hex(to)}\t\t\t")
        elif instr == Instruction.UNK1.value:
            v = next_byte()
            res.append(f"{hex(get_line())}:\tUNK1({hex(instr)}),\t\t\t\t\t\t\t\t")
        elif instr == Instruction.UNK2.value:
            v = next_byte()
            res.append(f"{hex(get_line())}:\tUNK2({hex(instr)}),\t\t\t\t\t\t\t\t")
        elif instr == Instruction.UNK3.value:
            v = next_byte()
            res.append(f"{hex(get_line())}:\tUNK3({hex(instr)}),\t\t\t\t\t\t\t\t")
        elif instr == Instruction.CALLI.value:
            val = next_byte()
            res.append(f"{hex(get_line())}:\tCALLI({hex(instr)}),\t\tCall immediate {hex(val)}\t\t\t\t\t\t\t\t")
        elif instr == Instruction.CALL.value:
            val = next_byte()
            res.append(f"{hex(get_line())}:\tCALL({hex(instr)}),\t\tCall {Register(val).name}\t\t\t\t\t\t\t\t")
        elif instr == Instruction.RET.value:
            res.append(f"{hex(get_line())}:\tRET({hex(instr)}),\t\tReturn from subroutine\t\t\t\t\t\t\t\t")
        elif instr == Instruction.HALT.value:
            res.append(f"{hex(get_line())}:\tHALT({hex(instr)}),\t\tHalt\t\t\t\t\t\t\t\t\t\t")
        else:
            break
        pop_poped()
    return map(lambda x: x.strip(), res)

def load_bytecode(filename):
    bytecode = open(filename, 'r').readlines()
    bytecode = map(lambda x: x.split(':')[-1].strip(), bytecode)
    bytecode = ' '.join(bytecode)
    bytecode = bytecode.split()
    bytecode = list(map(lambda x: int(x, 16), bytecode))
    return bytecode[41:]

import regex as re
def simplify(dump: str):
    # 0x213c: XOR(0x17),  ACC <- R3 ^ R5
    # 0x213f: MOVR(0x11),  R6 <- ACC
    # 0x2142: STR(0x12),  ACC -> [Stack+0x100]
    r = re.compile(r"(0x[0-9a-fA-F]+):\t([A-Z]+)\((0x[0-9a-fA-F]+)\),\t\tACC <- R([0-9]+) ([\+\-&\^]) (R[0-9]+|0x[0-9a-fA-F]+)\n(0x[0-9a-fA-F]+):\tMOVR\(0x11\),\t\tR([0-9]+) <- ACC\n(0x[0-9a-fA-F]+):\tSTR\(0x12\),\t\tACC ->")
    m = r.findall(dump)
    while m:
        for x in m:
            old = f"{x[0]}:\t{x[1]}({x[2]}),\t\tACC <- R{x[3]} {x[4]} {x[5]}\n{x[6]}:\tMOVR(0x11),\t\tR{x[7]} <- ACC\n{x[8]}:\tSTR(0x12),\t\tACC ->"
            new = f"{x[0]}:\t{x[1]}({x[2]}),\t\tR{x[7]} <- R{x[3]} {x[4]} {x[5]}\n{x[8]}:\tSTR(0x12),\t\tR{x[7]} ->"
            assert old in dump, f"\n{old}\nnot in dump\n{x}"
            dump = dump.replace(old, new)
        m = r.findall(dump)
    
    # 0x2991: SUB(0x1a),  ACC <- R1 - R2
    # 0x2994: MOVR(0x11),  R1 <- ACC
    r = re.compile(r"(0x[0-9a-fA-F]+):\t([A-Z]+)\((0x[0-9a-fA-F]+)\),\t\tACC <- R([0-9]+) ([\+\-&\^]) (R[0-9]+|0x[0-9a-fA-F]+)\n(0x[0-9a-fA-F]+):\tMOVR\(0x11\),\t\tR([0-9]+) <- ACC")
    m = r.findall(dump)
    while m:
        for x in m:
            old = f"{x[0]}:\t{x[1]}({x[2]}),\t\tACC <- R{x[3]} {x[4]} {x[5]}\n{x[6]}:\tMOVR(0x11),\t\tR{x[7]} <- ACC"
            new = f"{x[0]}:\t{x[1]}({x[2]}),\t\tR{x[7]} <- R{x[3]} {x[4]} {x[5]}"
            assert old in dump, f"\n{old}\nnot in dump\n{x}"
            dump = dump.replace(old, new)
        m = r.findall(dump)
        
    # 0x0: LDI(0x10),  R1 <- 0x1
    # 0x3: STR(0x12),  R1 -> [Stack+0x0]
    # 0x6: LDI(0x10),  R1 <- 0x1
    r = re.compile(r"(0x[0-9a-fA-F]+):\tLDI\(0x10\),\t\tR([0-9]+) <- (0x[0-9a-fA-F]+)\n(0x[0-9a-fA-F]+):\tSTR\(0x12\),\t\tR([0-9]+) -> \[Stack\+(0x[0-9a-fA-F]+)\]\n(0x[0-9a-fA-F]+):\tLDI\(0x10\),\t\tR([0-9]+) <- (0x[0-9a-fA-F]+)")
    
    m = r.search(dump)
    while m:
        m = m.groups()
        old = f"{m[0]}:\tLDI(0x10),\t\tR{m[1]} <- {m[2]}\n{m[3]}:\tSTR(0x12),\t\tR{m[4]} -> [Stack+{m[5]}]"
        new = f"{m[0]}:\tSTR(0x12),\t\t{m[2]} -> [Stack+{m[5]}]"
        assert old in dump, f"\n{old}\nnot in dump\n{x}"
        dump = dump.replace(old, new)
        m = r.search(dump)
        
    # 0x2f01: LDI(0x10),  R2 <- 0x2
    # 0x2f04: SUB(0x1a),  R1 <- R1 - R2
    # 0x2f0a: LDI(0x10),  R2 <- 0x2
    r = re.compile(r"(0x[0-9a-fA-F]+):\tLDI\(0x10\),\t\tR([0-9]+) <- (0x[0-9a-fA-F]+)\n(0x[0-9a-fA-F]+):\tSUB\(0x1a\),\t\tR([0-9]+) <- R([0-9]+) \- R([0-9]+)\n(0x[0-9a-fA-F]+):\tLDI\(0x10\),\t\tR([0-9]+) <- (0x[0-9a-fA-F]+)")
    m = r.search(dump)
    while m:
        m = m.groups()
        old = f"{m[0]}:\tLDI(0x10),\t\tR{m[1]} <- {m[2]}\n{m[3]}:\tSUB(0x1a),\t\tR{m[4]} <- R{m[5]} - R{m[6]}"
        new = f"{m[0]}:\tSUB(0x1a),\t\tR{m[4]} <- R{m[5]} - {m[2]}"
        assert m[1] == m[6] and m[1] == m[8], f"{m[1]} != {m[6]} and {m[1]} != {m[8]}"
        assert old in dump, f"\n{old}\nnot in dump\n{x}"
        dump = dump.replace(old, new)
        m = r.search(dump)
    
    # 0x3dd4: SUB(0x1a),  R1 <- R1 - 0x1
    # 0x3ddd: SUB(0x1a),  R1 <- R1 - 0x1
    r = re.compile(r"(0x[0-9a-fA-F]+):\tSUB\(0x1a\),\t\tR([0-9]+) <- R([0-9]+) \- 0x([0-9a-fA-F]+)\n(0x[0-9a-fA-F]+):\tSUB\(0x1a\),\t\tR([0-9]+) <- R([0-9]+) \- 0x([0-9a-fA-F]+)")
    m = r.findall(dump)
    while m:
        for x in m:
            assert x[1] == x[5] and x[2] == x[6], f"{x[1]} != {x[5]} and {x[2]} != {x[6]}"
            totals = int(x[3], 16) + int(x[7], 16)
            old = f"{x[0]}:\tSUB(0x1a),\t\tR{x[1]} <- R{x[2]} - 0x{x[3]}\n{x[4]}:\tSUB(0x1a),\t\tR{x[5]} <- R{x[6]} - 0x{x[7]}"
            new = f"{x[0]}:\tSUB(0x1a),\t\tR{x[1]} <- R{x[2]} - {hex(totals)}"
            dump = dump.replace(old, new)
        m = r.findall(dump)
        
    # 0x2916: SUB(0x1a),  R1 <- R1 - 0x9
    # 0x2967: LDI(0x10),  R2 <- 0x1
    # 0x296a: SUB(0x1a),  R1 <- R1 - R2
    r = re.compile(r"(0x[0-9a-fA-F]+):\tSUB\(0x1a\),\t\tR([0-9]+) <- R([0-9]+) \- 0x([0-9a-fA-F]+)\n(0x[0-9a-fA-F]+):\tLDI\(0x10\),\t\tR([0-9]+) <- 0x([0-9a-fA-F]+)\n(0x[0-9a-fA-F]+):\tSUB\(0x1a\),\t\tR([0-9]+) <- R([0-9]+) \- R([0-9]+)")
    m = r.findall(dump)
    while m:
        for x in m:
            assert x[1] == x[2] and x[5] == x[10] and x[8] == x[9] and x[1] == x[8], f"{x[1]} != {x[2]} and {x[5]} != {x[10]} and {x[8]} != {x[9]} and {x[1]} != {x[8]}"

            totals = int(x[3], 16) + int(x[10], 16)
            old = f"{x[0]}:\tSUB(0x1a),\t\tR{x[1]} <- R{x[2]} - {hex(int(x[3], 16))}\n{x[4]}:\tLDI(0x10),\t\tR{x[5]} <- 0x{x[6]}\n{x[7]}:\tSUB(0x1a),\t\tR{x[8]} <- R{x[9]} - R{x[10]}"
            new = f"{x[0]}:\tSUB(0x1a),\t\tR{x[1]} <- R{x[2]} - {hex(totals)}"
            dump = dump.replace(old, new)
            m = r.findall(dump)
        
    return dump

bytecode = load_bytecode("bytecode.txt")

dump = dump_bytecode(bytecode)
dump = "\n".join(dump)

dump = simplify(dump)

open("dump.txt", "w").write(dump)
```

```python title="solve.py" wrap {36,44-45} annotations={44:"Chaining XOR recovers plaintext directly using keystream and the previous encrypted byte k"}
SBOX = [0xb2, 0xd8, 0x78, 0x69, 0x93, 0xfc, 0xc1, 0x2a, 0x5f, 0xdd, 0x42, 0xab, 0x17, 0xb, 0xc5, 0x25, 0x3b, 0x91, 0xc7, 0x21, 0xaa, 0x96, 0xf2, 0xe, 0x48, 0xd, 0x1, 0xc4, 0x10, 0x81, 0x57, 0x50, 0xad, 0x70, 0x9c, 0xa1, 0xba, 0xc9, 0x5b, 0x3c, 0x12, 0xa3, 0xed, 0xf, 0xe4, 0x3e, 0xb4, 0xaf, 0xc, 0x8c, 0x5, 0x7a, 0x92, 0x73, 0x28, 0x23, 0x7f, 0x4, 0xa7, 0xfe, 0xc3, 0xbc, 0x22, 0xd1, 0xd4, 0x86, 0xf5, 0x8f, 0x19, 0x67, 0x83, 0x51, 0x97, 0x6b, 0xda, 0x8b, 0x4c, 0xf0, 0xf9, 0xa9, 0xae, 0x84, 0x7c, 0x54, 0x82, 0xe6, 0x7e, 0x32, 0xd7, 0x85, 0xb9, 0x34, 0xbf, 0x38, 0xcc, 0xdb, 0x6, 0x4a, 0x20, 0xf4, 0xb1, 0x46, 0xe0, 0x74, 0x18, 0x1a, 0x77, 0xe7, 0x99, 0xcf, 0x9e, 0xf8, 0x44, 0xe9, 0x7, 0xc2, 0xfb, 0x66, 0x79, 0x3, 0x89, 0x27, 0x59, 0x4f, 0x47, 0x1d, 0xa4, 0xb8, 0xd9, 0x76, 0x31, 0xb6, 0x8, 0xfd, 0x35, 0x2d, 0xa0, 0x6f, 0xa, 0xc0, 0xc6, 0x36, 0x49, 0x98, 0xbb, 0x8d, 0xeb, 0x95, 0xb7, 0x5c, 0xa8, 0x90, 0x39, 0x72, 0x24, 0xac, 0x6a, 0x71, 0xf6, 0x2b, 0xee, 0xf1, 0x3a, 0x68, 0x1e, 0x2e, 0xe1, 0x41, 0x4e, 0xef, 0x14, 0x7b, 0x61, 0x30, 0x37, 0xff, 0x2f, 0xdf, 0xce, 0x6e, 0xd6, 0xd5, 0x9, 0x5d, 0xd0, 0x15, 0xe2, 0x65, 0x60, 0x87, 0x80, 0x2, 0x6d, 0x13, 0x88, 0x0, 0x62, 0xc8, 0xbd, 0x29, 0x64, 0x3f, 0x8e, 0xe8, 0xcb, 0x2c, 0xbe, 0x9a, 0xb5, 0x40, 0xb3, 0x3d, 0x94, 0x1f, 0x45, 0xf7, 0x58, 0x26, 0x4b, 0x8a, 0xf3, 0x56, 0xca, 0x1b, 0x53, 0xfa, 0xec, 0xa5, 0xdc, 0x7d, 0xb0, 0xcd, 0x52, 0x43, 0xe5, 0xa2, 0xd2, 0xde, 0x63, 0xd3, 0x9b, 0x9f, 0x1c, 0x9d, 0x55, 0xe3, 0x4d, 0x75, 0x33, 0xa6, 0x11, 0x6c, 0x5a, 0x16, 0xea, 0x5e]
key = [0xeb, 0x27, 0xf0, 0xdc, 0xcb, 0x7e, 0x95, 0x16, 0x26, 0xae, 0x2c, 0x43, 0xc3, 0x14, 0x95, 0xc7, 0x39, 0x2a, 0x30, 0x5c, 0x55, 0x60, 0x6, 0xaa, 0xd4, 0x9a, 0xdd, 0xa4, 0xa7, 0xac, 0x5b, 0x6e, 0x5, 0x8e, 0x25, 0x79, 0x3e, 0xb7, 0x7f, 0x82, 0x43, 0xeb, 0x2f, 0x4b, 0x78, 0x68, 0xd1, 0xe4, 0x6c, 0x3, 0x9, 0x6, 0x72, 0xd, 0xc1, 0x52, 0x84, 0x94, 0xa7, 0xe3, 0x96, 0x28, 0x38, 0x46, 0xd, 0x4a, 0xd1, 0x34, 0xd1, 0x92, 0x32, 0xdf, 0xce, 0x22, 0xb1, 0x5c, 0xc7, 0x65, 0xa4, 0xc0, 0x99, 0xd3, 0x3d, 0x46, 0xc6, 0xe1, 0x53, 0xbe, 0x55, 0xbd, 0x70, 0xc3, 0x9f, 0x39, 0xef, 0x22, 0x8a, 0xa5, 0x7c, 0xf9, 0x3b, 0xc4, 0x79, 0x7f, 0x1b, 0xe3, 0xe1, 0x6e, 0x47, 0x86, 0x28, 0xc6, 0x5d, 0x41, 0x14, 0xc, 0x16, 0x78, 0x6b, 0x62, 0xf8, 0xa5, 0xad, 0x40, 0xae, 0x20, 0xfa, 0x9e, 0xe7, 0x2, 0xda, 0x6, 0xab, 0x46, 0x71, 0x9c, 0x3a, 0xd1, 0x60, 0x3b, 0x28, 0xde, 0x11, 0x91, 0xf5, 0x12, 0x78, 0x26, 0xb2, 0xed, 0x10, 0xc8, 0x96, 0xa0, 0x0, 0xb8, 0x5a, 0x2a, 0x68, 0x1f, 0x3d, 0x1b, 0x1b, 0xa5, 0x5d, 0x81, 0xf7, 0x45, 0x57, 0xe6, 0xa3, 0xd1, 0xf4, 0x7e, 0x6e, 0xc7, 0x1e, 0x7b, 0xa2, 0xc9, 0x55, 0xe1, 0x0, 0xfe, 0x6d, 0xfe, 0x5f, 0xc0, 0x6c, 0xb8, 0x8e, 0x23, 0xc6, 0x2a, 0x21, 0xd8, 0x4d, 0x31, 0x41, 0xdb, 0xf6, 0x0, 0x32, 0x97, 0x16, 0x0, 0x60, 0x2a, 0xb1, 0x9f, 0xcd, 0x39, 0xc3, 0x6b, 0xa2, 0x30, 0x8e, 0xf6, 0x81, 0x81, 0x84, 0xb2, 0xb1, 0xbb, 0x5d, 0x19, 0x3f, 0x46, 0xda, 0xc1, 0x40, 0xa9, 0x4, 0xc3, 0x69, 0x1a, 0xb1, 0x93, 0xe5, 0x6c, 0x86, 0x7, 0xf7, 0x1f, 0x71, 0xea, 0x40, 0xcf, 0x73, 0xbc, 0x76, 0xb2, 0xae, 0x9b, 0xa7, 0x7b]
subs = [(0x05, 0xb), (0x18, 0x3), (0x1c, 0x10), (0x1e, 0x12), (0x1b, 0xc), (0x04, 0x1f), (0x0e, 0x7), (0x03, 0x13), (0x06, 0x17), (0x00, 0x1c), (0x09, 0x4), (0x16, 0x22), (0x07, 0x5), (0x08, 0xf), (0x21, 0x21), (0x22, 0x19), (0x0d, 0x14), (0x1a, 0xd), (0x0a, 0x1b), (0x14, 0x8), (0x0b, 0x00), (0x13, 0x15), (0x12, 0x9), (0x17, 0x18), (0x01, 0xe), (0x19, 0x6), (0x11, 0x24), (0x20, 0x11), (0x10, 0x1e), (0x0c, 0x16), (0x23, 0x23), (0x1d, 0x20), (0x02, 0x1), (0x15, 0x1a), (0x0f, 0x1d), (0x1f, 0xa)]

def encrypt(message: bytes):
    sbox = SBOX.copy()
    j = 0
    for i in range(0x100):
        j = (j + sbox[i] + key[i]) & 0xff
        sbox[i], sbox[j] = sbox[j], sbox[i]
    
    res = [None] * len(message)
    j = 0
    k = 0
    for i, x in enumerate(message):
        j = (j + sbox[i + 1]) & 0xff
        sbox[i + 1], sbox[j] = sbox[j], sbox[i + 1]
        k ^= sbox[(sbox[j] + sbox[i + 1]) & 0xff] ^ x
        res[i] = k

    _res = [None] * len(message)
    for i, x in enumerate(subs):
        _res[i] = (res[x[0]] - x[1] + 1) & 0xff
    
    return bytes(_res)

def decrypt(ct: bytes):
    sbox = SBOX.copy()
    j = 0
    for i in range(0x100):
        j = (j + sbox[i] + key[i]) & 0xff
        sbox[i], sbox[j] = sbox[j], sbox[i]
    
    res = [None] * len(ct)
    for i, x in enumerate(subs):
        res[x[0]] = (ct[i] + x[1] - 1) & 0xff
    
    _res = [None] * len(ct)
    j = 0
    k = 0
    for i, x in enumerate(res):
        j = (j + sbox[i + 1]) & 0xff
        sbox[i + 1], sbox[j] = sbox[j], sbox[i + 1]
        _res[i] = sbox[(sbox[j] + sbox[i + 1]) & 0xff] ^ x ^ k
        k = x
    
    return bytes(_res)

ct = [0x33, 0xfd, 0xa7, 0xa6, 0xa3, 0xca, 0xd9, 0x8f, 0x83, 0x2e, 0x5b, 0x47, 0x6f, 0xbb, 0x11, 0x87, 0x30, 0xbd, 0xe8, 0x4f, 0xd9, 0x1a, 0x5f, 0x43, 0x4, 0x87, 0x8b, 0xf2, 0xf1, 0x20, 0xdf, 0x54, 0x30, 0x89, 0x8f, 0x4]
ct = bytes(ct)
pt = decrypt(ct)
print(pt)
```
:::

### Five Phases of the VM Bytecode

Reading through the simplified `dump.txt`, the VM encrypts our input with a chained RC4 variant split into 5 parts:

1. Initialize a constant 256-byte `SBOX` array.
2. Run key scheduling (KSA) with the embedded 256-byte `key`.
3. Encrypt the input with chained XOR (`k ^= keystream ^ x`) into `[Stack+0x100]`.
4. Permute the indices and subtract constant offsets (`subs`).
5. Validate every resulting byte with a series of `JNE` checks.

::::figrow{cols=2}
:::figure{src="/images/writing/tcp1p/average-flag-checker-06.webp" alt="Part 1 of the bytecode dump: initializing the 256-byte S-Box." caption="Part 1: initializing the SBOX array at the top of the VM stack." credit="dump.txt" width=398 height=457}
:::

:::figure{src="/images/writing/tcp1p/average-flag-checker-07.webp" alt="Part 2 of the bytecode dump: key scheduling using SWAP." caption="Parts 1 & 2: key scheduling using SWAP(0x20) over SBOX." credit="dump.txt" width=398 height=548}
:::
::::

::::figrow{cols=2}
:::figure{src="/images/writing/tcp1p/average-flag-checker-08.webp" alt="Part 3 of the bytecode dump: chained RC4 encryption." caption="Part 3: PRGA and chained XOR stored at [Stack+0x100]." credit="dump.txt" width=398 height=507}
:::

:::figure{src="/images/writing/tcp1p/average-flag-checker-09.webp" alt="Part 4 of the bytecode dump: index permutation and offset subtraction." caption="Parts 3 & 4: permuting indices and subtracting constant offsets." credit="dump.txt" width=398 height=451}
:::
::::

:::figure{src="/images/writing/tcp1p/average-flag-checker-10.webp" alt="Part 5 of the bytecode dump: final byte comparisons with JNE." caption="Part 5: checking all 36 encrypted bytes with JNE(0x24)." credit="dump.txt" width=463 height=510}
:::

:::theorem{title="Inverting Chained RC4 in the VM"}
Once the index permutation and offset are reversed (:math[C'_i = (\text{ct}_k + \text{off}_k - 1) \bmod 256]), each plaintext byte :math[i] recovers cleanly without brute force using just the previous ciphertext byte :math[C'_{i-1}].
:::

:::proof{title="Chaining only XORs the previous encrypted byte"}
During encryption, :math[C'_i = C'_{i-1} \oplus \text{KS}_i \oplus P_i] with :math[C'_{-1} = 0]. XORing both sides by :math[C'_{i-1} \oplus \text{KS}_i] gives :math[P_i] back directly:
:::

:::math
P_i = \text{SBOX}\!\left[(\text{SBOX}[i+1] + \text{SBOX}[j]) \bmod 256\right] \oplus C'_i \oplus C'_{i-1}
:::

:::flag{label="Flag"}
TCP1P{h0w_d1d_y0u_50lv3_th1s_ch4ll?_9b14fa}
:::

<h2 id="wannaflag">Rev / WannaFlag (4 ~ 593 pts)</h2>

:::challenge{name="Rev / WannaFlag" category="Reverse engineering" points="593" solves="4" result="Third blood" author="ryuk" solver="flab · ada SNI coyy" files="WannaFlag.exe,flag.tcp1p"}
`WannaFlag.exe` wraps two visible layers (AES-ECB with a tweaked key schedule and a 32-byte XOR) inside hundreds of chunks that deliberately fault with access violation `0xC0000005` so a hidden SEH `Handler()` mutates the buffer byte-by-byte.

Flag: TCP1P{wh4t_4_r3v3rs3_3ng1neEr!_76ad1fea}
:::

:::figure{src="/images/writing/tcp1p/wannaflag-01.webp" alt="Rev / WannaFlag challenge description on the TCP1P CTF 2024 platform." caption="Challenge description for WannaFlag (593 pts, 4 solves)." credit="TCP1P CTF 2024" width=540 height=233}
:::

:::figure{src="/images/writing/tcp1p/wannaflag-02.webp" alt="Discord Hackerika bot announcing Third Blood for team ada SNI coyy." caption="Secured Third Blood on WannaFlag." credit="TCP1P CTF Discord" width=461 height=131}
:::

In this challenge, we get `WannaFlag.exe` and `flag.tcp1p`, where `flag.tcp1p` is the encrypted flag. As usual, let's disassemble the `.exe` in IDA.

### Two Outer Encryption Layers

Right away we can see the binary reads `fl4g_f0r_y0u.txt` and pads it to a multiple of 16 bytes. Then it runs two encryption steps over the buffer: AES-ECB using a modified `expand_key` routine, followed by XORing with a 32-byte key.

::::figrow{cols=2}
:::figure{src="/images/writing/tcp1p/wannaflag-03.webp" alt="Pseudocode of WannaFlag padding input and calling expand_key." caption="32-byte key setup and modified expand_key() call." credit="IDA Pro" width=1024 height=546}
:::

:::figure{src="/images/writing/tcp1p/wannaflag-04.webp" alt="AES-ECB and 32-byte XOR loops followed by MEMORY[0] = 0." caption="Both outer encryption passes ending at MEMORY[0] = 0 on line 88." credit="IDA Pro" width=1024 height=546}
:::
::::

Normally once you spot both layers you just write a quick solver and call it a day, except it's not that easy. Trying to decrypt `flag.tcp1p` with just those two layers gives pure garbage, which means something else is still touching the buffer outside `main`'s pseudocode.

### Anti-Debug Traps & Exception Handler (SEH)

Scrolling further down the disassembly right past the last XOR loop shows a strange pattern: dozens of tiny blocks that set `ebx`, zero `ecx`, set `edx`, and execute `mov [ecx], ecx` before `retn`, similar to the chunking trick in `IDA Ghidra Me`, just without rewriting targets cleanly.

:::figure{src="/images/writing/tcp1p/wannaflag-05.webp" alt="Repeated assembly chunks in IDA zeroing ecx and executing mov [ecx], ecx." caption="Chunks starting at 0x401850: each small block writes to null [ecx] before retn." credit="IDA Pro" width=1024 height=546 wide="true" pins="40,32,11,14:Sets ebx/edx, zeros ecx, then faults via mov [ecx], ecx;40,51,13,13+40,69,11,14:Repeated SEH chunks before retn"}
:::

::::figrow{cols=2}
:::figure{src="/images/writing/tcp1p/wannaflag-06.webp" alt="Repeated IsDebuggerPresent calls at the top of main." caption="Early IsDebuggerPresent() checks before reading the input file." credit="IDA Pro" width=1024 height=576}
:::

:::figure{src="/images/writing/tcp1p/wannaflag-07.webp" alt="Three consecutive IsDebuggerPresent calls right before the SEH chunks." caption="Three IsDebuggerPresent() guards sitting right before the SEH chunks." credit="IDA Pro" width=1024 height=546}
:::
::::

Before debugging, we have to NOP out all those `IsDebuggerPresent()` checks. Once we run it under a debugger, execution immediately crashes at `mov [ecx], ecx` trying to dereference zero.

:::hint{title="Hint: where does execution go when mov [ecx], ecx faults?"}
Notice how `ebx`, `ecx`, and `edx` always get specific values right before crashing. Those are arguments read by a custom exception handler registered earlier.
:::

:::spoiler{title="What SEH actually does behind the scenes"}
Writing to `0x0` raises access violation `0xC0000005` on Windows and invokes `Handler()`. The handler mutates `file_buffer` (`Eax`) at index `Ebx` depending on opcode `Edx`, advances `Eip` past the crash and `retn`, and returns `-1` (`EXCEPTION_CONTINUE_EXECUTION`).
:::

When I asked ChatGPT about `mov [ecx], ecx`, it brought up **SEH (Structured Exception Handling)**. That was like clicking in my head, so I checked imports and functions in IDA until I found `Handler()`.

:::figure{src="/images/writing/tcp1p/wannaflag-08.webp" alt="ChatGPT explanation mentioning SEH and intentional mov [ecx], ecx faults." caption="ChatGPT hint on SEH that pointed straight to Handler()." credit="ChatGPT" width=736 height=210}
:::

```c title="handler.c" note="reverse-order" {14,20,23-24} collapse={49-95} annotations={14:"Catches 0xC0000005, mutates buf[Ebx] by Edx, and skips Eip past retn"} caption="Exception handler implementing the third encryption layer in WannaFlag.exe."
LONG __stdcall Handler(struct _EXCEPTION_POINTERS *ExceptionInfo)
{
  PCONTEXT ContextRecord; // ecx
  PCONTEXT *p_ContextRecord; // edi
  DWORD Edx; // eax
  unsigned int Ebx; // esi
  unsigned int v6; // eax
  DWORD Eax; // edx
  DWORD *p_Eax; // ebx
  unsigned int v9; // ecx
  DWORD v10; // ebx
  struct _EXCEPTION_POINTERS *ExceptionInfoa; // [esp+Ch] [ebp+8h]

  if ( ExceptionInfo->ExceptionRecord->ExceptionCode == 0xC0000005 )
  {
    ContextRecord = ExceptionInfo->ContextRecord;
    p_ContextRecord = &ExceptionInfo->ContextRecord;
    Edx = ContextRecord->Edx;
    Ebx = ContextRecord->Ebx;
    switch ( Edx )
    {
      case 0u:
        *(_BYTE *)(ContextRecord->Eax + Ebx) ^= 0xDu;
        (*p_ContextRecord)->Eip += 3;
        return -1;
      case 1u:
        *(_BYTE *)(ContextRecord->Eax + Ebx) += 37;
        (*p_ContextRecord)->Eip += 4;
        return -1;
      case 2u:
        *(_BYTE *)(ContextRecord->Eax + Ebx) -= 37;
        (*p_ContextRecord)->Eip += 5;
        return -1;
      case 3u:
        *(_BYTE *)(ContextRecord->Eax + Ebx) ^= 0x25u;
        (*p_ContextRecord)->Eip += 3;
        return -1;
      case 4u:
        *(_BYTE *)(ContextRecord->Eax + Ebx) += 13;
        (*p_ContextRecord)->Eip += 4;
        return -1;
      case 5u:
        *(_BYTE *)(ContextRecord->Eax + Ebx) -= 13;
        (*p_ContextRecord)->Eip += 5;
        return -1;
    }
    if ( Edx != 6 )
      return -1;
    v6 = 0;
    if ( !Ebx )
      goto LABEL_30;
    if ( Ebx < 8 )
      goto LABEL_29;
    Eax = ContextRecord->Eax;
    ExceptionInfoa = (struct _EXCEPTION_POINTERS *)(Eax + Ebx - 1);
    p_Eax = &ContextRecord->Eax;
    if ( Eax <= (unsigned int)p_ContextRecord && ExceptionInfoa >= (struct _EXCEPTION_POINTERS *)p_ContextRecord )
      goto LABEL_29;
    if ( Eax <= (unsigned int)p_Eax && ExceptionInfoa >= (struct _EXCEPTION_POINTERS *)p_Eax )
      goto LABEL_29;
    if ( Ebx >= 0x40 )
    {
      v9 = ContextRecord->Ebx & 0x3F;
      do
      {
        *(__m128i *)(Eax + v6) = _mm_andnot_si128(*(__m128i *)(Eax + v6), (__m128i)xmmword_407390);
        *(__m128i *)(Eax + v6 + 16) = _mm_andnot_si128(*(__m128i *)(Eax + v6 + 16), (__m128i)xmmword_407390);
        *(__m128i *)(Eax + v6 + 32) = _mm_andnot_si128(*(__m128i *)(Eax + v6 + 32), (__m128i)xmmword_407390);
        *(__m128i *)(Eax + v6 + 48) = _mm_andnot_si128(*(__m128i *)(Eax + v6 + 48), (__m128i)xmmword_407390);
        v6 += 64;
      }
      while ( v6 < Ebx - v9 );
      if ( v9 < 8 )
      {
LABEL_28:
        while ( v6 < Ebx )
        {
LABEL_29:
          *(_BYTE *)((*p_ContextRecord)->Eax + v6) = ~*(_BYTE *)((*p_ContextRecord)->Eax + v6);
          ++v6;
        }
LABEL_30:
        (*p_ContextRecord)->Eip += 4;
        return -1;
      }
      ContextRecord = *p_ContextRecord;
    }
    v10 = ContextRecord->Eax;
    do
    {
      *(_QWORD *)(v10 + v6) = _mm_andnot_si128(_mm_loadl_epi64((const __m128i *)(v10 + v6)), (__m128i)xmmword_407390).m128i_u64[0];
      v6 += 8;
    }
    while ( v6 < Ebx - (Ebx & 7) );
    goto LABEL_28;
  }
  return 0;
}
```

:::data{label="SEH Handler operation table (0xC0000005)" note="reverse-order"}
| `Edx` | Encryption op | `Eip +=` | Inverse decryption |
| --- | --- | --- | --- |
| `0` | `buf[ebx] ^= 0x0D` | `3` | `buf[ebx] ^= 0x0D` |
| `1` | `buf[ebx] += 37` | `4` | `buf[ebx] = (buf[ebx] - 37) & 0xFF` |
| `2` | `buf[ebx] -= 37` | `5` | `buf[ebx] = (buf[ebx] + 37) & 0xFF` |
| `3` | `buf[ebx] ^= 0x25` | `3` | `buf[ebx] ^= 0x25` |
| `4` | `buf[ebx] += 13` | `4` | `buf[ebx] = (buf[ebx] - 13) & 0xFF` |
| `5` | `buf[ebx] -= 13` | `5` | `buf[ebx] = (buf[ebx] + 13) & 0xFF` |
| `6` | `~buf[0..ebx-1]` | `4` | `buf[i] ^= 0xFF` (`0 <= i < ebx`) |

:::

:::margin{id="reverse-order" label="Reverse order"}
Because chunks run top to bottom at runtime, `dehandler()` has to walk the `(ebx, edx)` pairs backwards (`[::-1]`).
:::

:::warning{title="Don't reverse the layer order"}
Encryption runs in sequence: AES-ECB -> 32-byte XOR -> SEH chunks. So `dehandler()` has to run first, followed by `dec_l2()`, and finally AES-ECB (`decrypt()`).
:::

### Three-Layer Solver

So the SEH handler turned out to be the third encryption layer. All that's left is pulling every `(ebx, edx)` pair out of the disassembly, walking them backwards:ref[reverse-order] with `dehandler()`, running `dec_l2()`, and finishing with modified AES-ECB decryption.

```python title="solve.py" {1-3,166-170} collapse={44-158} annotations={166:"Reversing (ebx, edx) with [::-1] replays the SEH mutations in inverse order"} caption="Full 3-layer decryption: inverse SEH -> 32-byte XOR -> tweaked AES-128-ECB."
def dehandler(ebx: int, edx: int, eax: list):
    if edx == 0:
        eax[ebx] ^= 0xD
        return eax
    elif edx == 1:
        eax[ebx] = (eax[ebx] - 37) & 0xFF
        return eax
    elif edx == 2:
        eax[ebx] = (eax[ebx] + 37) & 0xFF
        return eax
    elif edx == 3:
        eax[ebx] ^= 0x25
        return eax
    elif edx == 4:
        eax[ebx] = (eax[ebx] - 13) & 0xFF
        return eax
    elif edx == 5:
        eax[ebx] = (eax[ebx] + 13) & 0xFF
        return eax
    elif edx == 6:
        for i in range(ebx):
            eax[i] ^= 0xff
        return eax
    else:
        return eax

def dec_l2(buff):
    key = [
        b"=_g\x8C",
        b"1\xEF>\xF1",
        b"\xD7R\xDE\xF0",
        b"\x94M\xAC\xC8",
        b"\xE0\xB7\x98\x16",
        b"\r*\xE62",
        b"\x9B\xCCSt",
        b":\x8A[\x06",
    ]
    key = b"".join(map(lambda x: x[::-1], key))
    buff = bytearray(buff)
    for i in range(len(buff)):
        buff[i] ^= key[i % 32]
    return buff
    
with open("WannaFlag.exe", "rb") as f:
    f.seek(0x5D38)
    S_BOX = [x for x in f.read(512)]
    INV_S_BOX = [0] * 256
    for i in range(256):
        INV_S_BOX[S_BOX[i]] = i
    byte_DE7338 = [x for x in f.read(12)]

def expand_key(key: bytes) -> bytes:
    if len(key) < 16:
        raise ValueError("Key must be at least 16 bytes long")

    out = bytearray(176)

    out[0] = key[0] ^ 0x42
    out[1] = key[1] ^ 0x4D
    out[2] = key[2] ^ 0x58
    out[3] = key[3] ^ 0x63
    out[4] = key[4] ^ 0x42
    out[5] = key[5] ^ 0x4D
    out[6] = key[6] ^ 0x58
    out[7] = key[7] ^ 0x63
    out[8] = key[8] ^ 0x42
    out[9] = key[9] ^ 0x4D
    out[10] = key[10] ^ 0x58
    out[11] = key[11] ^ 0x63
    out[12] = key[12] ^ 0x42
    out[13] = key[13] ^ 0x4D
    out[14] = key[14] ^ 0x58
    out[15] = key[15] ^ 0x63

    idx_out = 13
    k = out[idx_out]
    for i in range(4, 44):
        a = out[idx_out - 1]
        b = out[idx_out + 1]
        c = out[idx_out + 2]

        if i % 4 == 0:
            b = S_BOX[c]
            c = S_BOX[a]
            a = S_BOX[k] ^ byte_DE7338[i >> 2]
            k = S_BOX[out[idx_out + 1]]

        out[idx_out + 3] = a ^ out[idx_out - 13]
        k ^= out[idx_out - 12]
        out[idx_out + 4] = k
        out[idx_out + 5] = b ^ out[idx_out - 11]
        out[idx_out + 6] = c ^ out[idx_out - 10]
        idx_out += 4

    return bytes(out)

xtime = lambda a: (((a << 1) ^ 0x1B) & 0xFF) if (a & 0x80) else (a << 1)

def inv_shift_rows(x):
    x[1], x[5], x[9], x[13] = x[13], x[1], x[5], x[9]
    x[2], x[6], x[10], x[14] = x[10], x[14], x[2], x[6]
    x[3], x[7], x[11], x[15] = x[7], x[11], x[15], x[3]
    return x

def mix_columns(x):
    for j in range(0, 16, 4):
        t = x[j + 0] ^ x[j + 1] ^ x[j + 2] ^ x[j + 3]
        u = x[j + 0]
        x[j + 0] ^= t ^ xtime(x[j + 0] ^ x[j + 1])
        x[j + 1] ^= t ^ xtime(x[j + 1] ^ x[j + 2])
        x[j + 2] ^= t ^ xtime(x[j + 2] ^ x[j + 3])
        x[j + 3] ^= t ^ xtime(x[j + 3] ^ u)

def inv_mix_columns(x):
    for i in range(4):
        u = xtime(xtime(x[i*4+0] ^ x[i*4+2]))
        v = xtime(xtime(x[i*4+1] ^ x[i*4+3]))
        x[i*4+0] ^= u
        x[i*4+1] ^= v
        x[i*4+2] ^= u
        x[i*4+3] ^= v

    mix_columns(x)

def decrypt_block(buffer, key_round):
    x = bytearray(buffer)

    for j in range(16):
        x[j] ^= key_round[160 + j]

    for i in range(9, 0, -1): 
        if i != 9:
            inv_mix_columns(x)
        inv_shift_rows(x)

        for j in range(16):
            x[j] = INV_S_BOX[x[j]]

        for j in range(16):
            x[j] ^= key_round[16 * i + j]

    inv_mix_columns(x)
       
    inv_shift_rows(x)

    for j in range(16):
        x[j] = INV_S_BOX[x[j]]

    for j in range(16):
        x[j] ^= key_round[j]

    return bytes(x)

def decrypt(buffer, key_round):
    out = b""
    for i in range(0, len(buffer), 16):
        out += decrypt_block(buffer[i : i + 16], key_round)
    return out

ct = open("flag.tcp1p", "rb").read()

conv_ida_int = lambda x: (
    int(x.strip()[:-1], 16) if x.strip().endswith("h") else int(x.strip())
)

ebxs = list(map(conv_ida_int, open("ebxs.data", "r").readlines()))[::-1]
edxs = list(map(conv_ida_int, open("edxs.data", "r").readlines()))[::-1]
ct = bytearray(ct)
for ebx, edx in zip(ebxs, edxs):
    ct = dehandler(ebx, edx, ct)
ct = bytes(ct)

ct = dec_l2(ct)

key = [
    b"\xA9\xA5\x1F\r",
    b"\x80\xCFf\x9F",
    b"c\xE7\x17\\",
    b"\xBD\xCDUz",
    b"\xE6\x96\xF13",
    b"O\xCC%\x11",
    b"\xC2\x19\x03\xBA",
    b"\xD3\xFEE0",
]
key = b"".join(map(lambda x: x[::-1], key))
key_round = expand_key(key)

plain = decrypt(ct, key_round)
print(plain)
```

Once SEH, XOR, and AES-ECB are peeled back, the flag drops right out: :flag[TCP1P{wh4t_4_r3v3rs3_3ng1neEr!_76ad1fea}].

:::flag{label="Flag"}
TCP1P{wh4t_4_r3v3rs3_3ng1neEr!_76ad1fea}
:::
