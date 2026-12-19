/**
 * Phase 2C · the copy that is displayed.
 *
 * Source: `agent/WPorto-Master-Content.md` in the Phase 2C package, which Fikri
 * reviewed and approved for implementation. Text is reproduced from its English
 * blockquotes; the Indonesian speaker notes are not content and never appear.
 *
 * Editorial changes made here are listed in `notes/phase-2c-report.md`. Facts
 * that could not be verified were left out of the build rather than softened.
 */

export const person = {
  name: "Fikri Muhammad Abdillah",
  alias: "flab",
  email: "f12345ff67@gmail.com",
  github: "https://github.com/FlaBBB",
  linkedin: "https://www.linkedin.com/in/fikri-flab/",
};

/** Shared contact, one source for all five pages. */
export const contact = {
  heading: "Say hello",
  body: "If you’re putting a team together or just want to send me a song, email me.",
  links: [
    { label: "GitHub", href: person.github },
    { label: "LinkedIn", href: person.linkedin },
  ],
};

export const home = {
  alias: "You can call me flab.",
  intro:
    "I write CTF challenges, mostly in reverse engineering, and build web apps in TypeScript. I’m especially interested in systems and security.",
  /** Two direct routes, same typographic weight. `to` is resolved against the build base. */
  doors: [
    { label: "About me", note: "TAMUctf, CS2 and music", to: "about" },
    { label: "Selected work", note: "A concept map and a word game", to: "work" },
  ],
  feature: {
    name: "bingung.id",
    body: "The app was supposed to turn a SQL lecture into a concept map. It returned zero concepts and marked the run “ok”.",
    link: { label: "What went wrong", to: "work", hash: "bingung" },
  },
  /** Counts are filled from the archive data on the page; these are the sentences. */
  challenges: {
    title: "Challenges",
    link: { label: "Browse challenges", to: "challenges" },
  },
  writing: {
    title: "Writing",
    body: "Two CTF writeups, one in Indonesian and one in English.",
    link: { label: "Read the writeups", to: "writing" },
  },
  /** The short story that replaced the Phase 2A quote panel. */
  tease: {
    body: "People kept misreading my PUBG Mobile username. Eventually, I went with their version.",
    link: { label: "How I became flab", to: "about", hash: "name" },
  },
};

export const about = {
  name: {
    id: "name",
    heading: "flab",
    body: "My PUBG Mobile username was FIaB. People read the capital I as a lowercase L and started calling me flab. By the time I was playing CS:GO, I’d stopped correcting them.",
    /** The pair drawn as type; I and l are the glyphs that differ. */
    pair: { typed: "FIaB", read: "FlaB", differs: 1 },
  },
  team: {
    id: "team",
    heading: "Four or five hours of Python bytecode",
    paragraphs: [
      "At TAMUctf, two teammates and I got a challenge where we couldn’t use some of the usual Python instructions. We spent four or five hours reading the CPython source and putting the bytecode together by hand.",
      "We never assigned roles. Someone would be reading the source, someone else would be writing bytecode, and all three of us kept throwing out ideas.",
      "I like working with people I can learn from and joke around with. I want to know who’s taking care of what, then have room to try things.",
    ],
  },
  agents: {
    id: "agents",
    heading: "When an agent gets stuck",
    paragraphs: [
      "I usually start by talking the problem through with an AI agent. I tell it where I suspect things are going wrong. These days it does most of the implementation, and I check the result with real inputs.",
      "On bingung.id, I kept asking for a better concept map. After a few rounds, I had a different question. What feedback was the model actually getting between attempts?",
    ],
    link: { label: "What went wrong with the map", to: "work", hash: "bingung" },
  },
  outside: {
    id: "outside",
    heading: "Outside work",
    /*
     * A teaser, not the archive. The songs, the shelf and the warnet story all
     * live on /outside/, which is where the lists want to be edited; About says
     * enough to be worth following the link and no more.
     */
    teaser: {
      lede: "I keep my Linux setup simple. The one thing I’ll happily spend time on is finding the right wallpaper on Wallhaven.",
      body: "I can spend way too long picking a wallpaper for a laptop I barely bother to customize. John Kafka and Mai Yoneyama are the two I keep going back to. Off the screen, I’m at a warnet for Counter-Strike, or with J-pop and Javanese music playing while I read.",
      link: { label: "Music, books & games", href: "/outside/" },
    },
  },
};

export const work = {
  heading: "Selected work",
  chapters: [
    { num: "01", id: "bingung", name: "bingung.id" },
    { num: "02", id: "wordychain", name: "WordyChain" },
    { num: "03", id: "harness", name: "harness-agentic-sdlc" },
  ],
  bingung: {
    intro: [
      "I handled all the web development for our team, Paguyuban Lara Ati. I also worked with a coding agent to build the AI pipeline and evaluate the maps it produced.",
      "The app turns lecture material into a concept map. Students rebuild the map to see which connections they missed.",
    ],
    empty: {
      heading: "An empty map marked “ok”",
      paragraphs: [
        "I kept asking the coding agent to improve the maps, but they weren’t getting any better. So I asked it to record each step of a run. I wanted to see what the model drafted, what the app rejected, and what feedback reached the model before it tried again.",
        "One run made the problem clear. A SQL lecture covered JOIN and its different kinds. The model included both JOIN and INNER JOIN, just as the lecture did. The app’s duplicate check treated them as the same concept and rejected all three drafts. The app marked the run “ok” with zero concepts.",
      ],
      /** The two concepts drawn side by side in the margin. */
      diagram: { category: "JOIN", subtype: "INNER JOIN" },
    },
    changed: {
      heading: "What I changed",
      paragraphs: [
        "Working with the coding agent, I changed the duplicate check to allow a category and its subtypes to appear together. I also stopped the loop whenever two attempts in a row got identical feedback.",
        "A separate verifier ran only after the last attempt. By then, the model had no chance to act on its feedback. I moved that check inside the loop so the model could use it on the next draft.",
      ],
      links: [
        { label: "The duplicate check and retry fix", href: "https://github.com/FlaBBB/bingung-id/pull/23" },
        { label: "The verifier change", href: "https://github.com/FlaBBB/bingung-id/commit/860ca1f36a6be666a2cbcc495ba2ac40d786aa49" },
        { label: "Project on GitHub", href: "https://github.com/FlaBBB/bingung-id" },
      ],
    },
  },
  wordychain: {
    intro: [
      "A friend invited me to play Sambung Kata on Roblox. I liked the game, but my laptop struggled to run it, so I made a browser version.",
      "Two to eight people take turns typing Indonesian words. The game picks an ending from the previous word. Your word has to start with those letters.",
    ],
    example: {
      heading: "Two turns on Medium",
      /*
       * The one paragraph under the chain, at body size. The words and the
       * letters are taken from the chain data (see `chainSentences`), and the
       * words are marked with emphasis in the template: the braces are markup,
       * not characters, so they add no spaces to the sentence. The template is
       * "The game picked {first} from {0}, then {second} from {1}. The number of
       * letters can change each turn." — {0} is the first word, {1} the second.
       */
      caption:
        "The game picked {first} from {0}, then {second} from {1}. The number of letters can change each turn.",
    },
    rest: [
      "The server checks each word against a dictionary. The rules live in a separate package, so I can test a sequence of turns without connecting any players. The dictionary is still small, so the game can reject perfectly good words.",
    ],
    links: [
      { label: "WordyChain on GitHub", href: "https://github.com/FlaBBB/WordyChain" },
      {
        label: "How the game picks an ending",
        href: "https://github.com/FlaBBB/WordyChain/blob/0e68f87d18b90efc183d77eb4a6f89ea0bae913f/packages/game-core/src/suffix.ts",
      },
    ],
  },
  harness: {
    paragraphs: [
      "I wanted a way to coordinate several coding agents on the same task. I built the experiment around OMP, which ran one agent in my setup. I never put it into use.",
    ],
    link: { label: "Read the experiment on GitHub", href: "https://github.com/FlaBBB/harness-agentic-sdlc" },
  },
};

export const challenges = {
  heading: "CTF challenges",
  /*
   * Both counts are tokens: `{events}` is worded from the event data and
   * `{span}` is the span of the event years. The page and the meta description
   * use this one sentence, so they cannot drift apart. With the current data it
   * renders exactly as the master content wrote it: "I wrote these for eight
   * events between 2024 and 2026. Most are reverse engineering challenges."
   */
  body: "I wrote these for {events} events between {span}. {most} are reverse engineering challenges.",
  /** With the current data this is exactly "…between 2024 and 2026…", as written. */
  spanPhrase: (first: string, last: string) => (first && last ? `${first} and ${last}` : last || first),
  repo: { label: "Browse the repository", href: "https://github.com/FlaBBB/ctf-challenges" },
  selectedHeading: "Selected challenges",
  archiveHeading: "All 22 challenges",
};

export const writing = {
  heading: "CTF writeups",
  entries: [
    {
      id: "tcp1p",
      name: "TCP1P International 2024",
      with: "With SNI · 10th overall, 4th among Indonesian teams",
      body: "I wrote up five reverse engineering challenges in Indonesian.",
      link: { label: "Read on Medium", href: "https://medium.com/@f12345ff67/writeup-re-tcp1p-international-2024-b1d925a2dd4c" },
      /*
       * A second way in, kept as a secondary link: the full writeup lives on
       * Medium, while the five English summaries already on this site are their
       * own article. The label says which is which; the href stays local.
       */
      local: { label: "Read the five summaries", href: "/writing/tcp1p-international-2024/" },
    },
    {
      id: "cyber-jawara",
      name: "Cyber Jawara Internationals 2024",
      with: "With TCP1P × SNI × MAGER · 1st place",
      body: "I wrote about six solves in English.",
      link: { label: "Read on HackMD", href: "https://hackmd.io/@FlaBBB/WU-CJ-International-24" },
    },
  ],
};
