// Edit the lists here. The first song supplies the initial record sleeve.
export const songs = [
  {
    title: "Multo",
    artist: "Cup of Joe",
    cover: "/art/outside/multo.webp",
    href: "https://music.apple.com/ph/album/multo-single/1766905823",
  },
  {
    title: "Subtitle",
    artist: "Official HIGE DANdism",
    cover: "/art/outside/subtitle.webp",
    href: "https://music.apple.com/us/album/subtitle-single/1648108987",
  },
  {
    title: "Matasaburo",
    artist: "Yorushika",
    cover: "/art/outside/mata.webp",
    href: "https://music.apple.com/us/album/matasaburo-single/1568980595",
  },
  {
    title: "JANE DOE",
    artist: "Kenshi Yonezu & Hikaru Utada",
    cover: "/art/outside/jane.webp",
    href: "https://music.apple.com/us/song/1840081736",
  },
];

export const books = [
  {
    title: "SSS-Class Revival Hunter",
    kind: "Manhwa",
    cover: "/art/outside/sss.webp",
    href: "https://yenpress.com/titles/9798400902376-sss-class-revival-hunter-vol-1",
  },
  {
    title: "Omniscient Reader’s Viewpoint",
    kind: "Manhwa",
    cover: "/art/outside/omn.webp",
    href: "https://yenpress.com/titles/9798400901065-omniscient-reader-s-viewpoint-vol-1",
  },
  {
    title: "Frieren",
    kind: "Manga",
    cover: "/art/outside/frieren.webp",
    href: "https://shop.viz.com/products/frieren-beyond-journey-s-end-vol-1",
  },
  {
    title: "Chainsaw Man",
    kind: "Manga",
    cover: "/art/outside/chainsaw.webp",
    href: "https://www.viz.com/manga-books/manga/chainsaw-man-volume-1/product/6419",
  },
  {
    title: "Atomic Habits",
    kind: "Book",
    cover: "/art/outside/atomic.webp",
    href: "https://jamesclear.com/atomic-habits",
  },
  {
    title: "Blue Box",
    kind: "Manga",
    cover: "/art/outside/blue.webp",
    href: "https://www.viz.com/manga-books/manga/blue-box-volume-1/product/7252",
  },
];

type Game = {
  title: string;
  story: string;
  links?: { label: string; href: string }[];
  note?: string;
};

// Tambahkan objek di akhir daftar untuk game berikutnya. Cukup isi title dan story.
export const games: Game[] = [
  {
    title: "Counter-Strike",
    story:
      "This laptop ran CS:GO just fine. CS2, though? I have to go to a warnet to play now. I rarely go, but when I do, there go three to five hours.",
    links: [
      {
        label: "Clips",
        href: "https://allstar.gg/u/FlaBBB",
      },
      {
        label: "Match stats",
        href: "https://leetify.com/app/profile/76561198928875428",
      },
    ],
    note: "I need a PC.\nI'm broke :(",
  },
];
