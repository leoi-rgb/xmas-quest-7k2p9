// ============================================================================
//  EVERYTHING you want to personalise lives in this file.
//  Search for "TODO" to find the things that still need your real answers.
//  Use {name} for her name and {from} for yours inside any text.
// ============================================================================
window.CONFIG = {
  herName: 'Amara',                // her real name ({real})
  herNick: 'Mars Bar',             // what {name} turns into
  nicknames: ['Mars', 'Mars Bar', 'Chizara'],   // {nick} picks a random one each time
  fromName: 'Agu',                 // what she calls him; shown on the music player

  titleLines: ['A CHRISTMAS', 'QUEST'],
  titleSub: 'for one fine gyal, no pimple',     // small line under the title
  titleName: 'Amarachii',                       // her name on the title screen

  // How the two of you look in the pixel art. TODO: match real skin, hair and coats.
  looks: {
    him: { skin: '#c68a5e', hair: '#2a1a12', beanie: '#d6303d', coat: '#25324f', scarf: '#3b9ed8', pants: '#2e4470' },
    her: { skin: '#e0a982', hair: '#3a2218', beanie: '#ff8fb1', coat: '#efe6d6', scarf: '#d6303d', pants: '#1d1d2b' },
  },

  // ---- The date -------------------------------------------------------------
  date: {
    label: 'THURSDAY, DEC 10',
    year: 2026, month: 12, day: 10,
    startTime: '17:30',            // 24h, used for the "Add to calendar" file
    endTime: '22:30',
    utcOffsetHours: 6,             // Chicago in winter is UTC-6 (CST)
  },
  calendar: {
    title: 'Christmas date in downtown Chicago',
    location: 'Downtown Chicago',
  },

  // ---- The story, shown as a pixel storybook before the game ---------------
  // The story, in Pidgin, from Agu's own wording. Edit any page; each string is one tap-to-turn page.
  story: {
    title: 'OUR STORY',
    pages: [
      "Once upon a time, say one fine 6'4\" guy (in case you are wondering) from Kilimanjaro, Tanzania, laid his eyes on Lagos' finest...",
      "...5'9\" (abi?) brown-eyes Igbo girl. And all he fit think of na: A hụrụ m gị n'anya.",
      "Time flew, but him love no fly. (How be dat possible naw?) Always dey time am: when and how to ask her out.",
      "Now Christmas dey around the corner. (Somebody's fav holiday.) Time for nice hot chocolate. (Fav too, abi?) The aesthetic, the music, the whole idea of am.",
      "So Agu cook one mini quiz, to see if una compatible, or extra compatible, or even extremely compatible.",
      "Turn the page, {name}. Make we see wetin go happen.",
    ],
  },

  // ---- Opening dialogue -----------------------------------------------------
  intro: [
    'Wetin de sup, {name}? Agu has summoned you.',
    "Agu is on a little quest. His final goal: 'A hụrụ m gị n'anya'. You know exactly what that means, {nick}...",
    'But first, a quick test of how well we know each other. You sabi?',
    'Some answers have no wrong answers. Some do. Choose wisely, {nick}.',
    'Secret tip: if you want even MORE fun, pick the wrong answers on purpose. Agu worked hard on those.',
  ],
  // Shown once, the first time she gets an answer-checked question right on the first try.
  wrongHint: 'Psst, {nick}... if you want even more fun, pick the wrong answers on purpose. They are funnier.',

  // ---- Level 1: the quiz ----------------------------------------------------
  // TODO: tune every question to taste. Question types:
  //   normal            no wrong answers (every option has a reaction)
  //   correct: N        only option N is right. Wrong picks grey out with a funny line and she tries again
  //   kind:'allcorrect' every option is right; the first few say "almost there", then the final line
  //   kind:'memes'      pixel cat and dog meme cards
  wrongLines: ['Hmm, not quite. Try again!', 'Ooh, so close. Not that one.', 'Agu is judging you lovingly. Again!'],
  levelOne: { big: 'LEVEL 1', small: 'How well do we know each other?' },
  quiz: [
    {
      q: "Which artist is Agu's all-time favorite?",
      correct: 0,
      options: [
        { label: 'J. Cole',        reaction: 'J. COLE! Obviously. Take notes, {nick}.' },
        { label: 'Burna Boy',      wrong: "He is lowk fire but ain't he cancelled naww" },
        { label: 'Drake',          wrong: 'You gotta be kidding abegg oo' },
        { label: 'Kendrick Lamar', wrong: "He's aighttt, not number one tho" },
      ],
    },
    {
      // Memory question: no wrong answers. Picking 1 to 3 shows the full memory and a "try another"
      // line; the option marked end:true is the one that finishes the question.
      kind: 'memory',
      q: "What is Agu's most cherished memory of Lemara? (Mallika came up with this name haha)",
      options: [
        { label: 'Late nights, LEDs and dancing',
          full: 'The late nights in your room putting on LEDs, dancing to music, unbraiding your hair.',
          line: 'I always smile just thinking of this, try another answer' },
        { label: 'The Hotpot sidequest day',
          full: 'The Hotpot sidequest day with Faus-the-force & Kendra, us walking hand by hand while blasting music on public.',
          line: 'Leochi loved when you invited him to hangout w your friends, but maybee another answer?' },
        { label: 'Downtown movie date and mall side quests',
          full: 'Downtown movie date & random side quest in malls.',
          line: "In the train you said Nakupenda almost 4 times, my heart melted in each- I can't forget" },
        { label: "Le's 21st birthday night", end: true,
          full: "Le's 21st birthday night and the amazing bike ride to the point.",
          line: "This one shall forever live rent free in Agu's head, you know how to make nights special" },
      ],
    },
    {
      // One right answer (Lagos). Each option shows its full text first, then the reply.
      q: "What is Leochi's dream vacation / first visit?",
      correct: 1,
      options: [
        { label: 'Euro Summer',
          full: 'Euro Summer, Ofc for his love of art, architecture and history.',
          wrong: 'Nah this is so wrong, no euro summer nooo' },
        { label: 'Naija, Lagos',
          full: "Naija - Lagos, wants Mars to show him her home sweet home that she'll never shut up about.",
          reaction: 'Yessirr, you got this one hahahah' },
        { label: 'Zanzibar',
          full: 'Zanzibar, its beaches, food omg, Leochi wants a taste of home again.',
          wrong: 'Yess, but there is a right answer, lock in Amarachii' },
        { label: 'China',
          full: 'China, because someone will be his guide and eavesdropping Mandarin convos.',
          wrong: 'Funny haha, but nah, think harder' },
      ],
    },
    {
      // One right answer (the default foods). The others grey out with their line.
      q: 'What is one thing Agu & Mars will most likely get for lunch?',
      correct: 1,
      options: [
        { label: 'Rice & beans',                    wrong: "Haha someone's inside joke w Faus, keep trying" },
        { label: 'Vegan burger vs rice n chicken',  reaction: 'Yesss, our default foods heheee' },
        { label: 'Egusi soup and garii',            wrong: 'That one soup from grams slappedd' },
        { label: 'Salmon & fries',                  wrong: 'Agu was put on salmon by Zara, he kinda liked it' },
      ],
    },
    {
      q: 'What is your favorite holiday?',
      correct: 0,
      options: [
        { label: 'Christmas',       reaction: 'CHRISTMAS! Obviously. Lights, snow, and you.' },
        { label: 'Halloween',       wrong: 'Spooky, but no.' },
        { label: 'Thanksgiving',    wrong: "Ain't we Bella Hadid, zero waist? So no" },
        { label: "Valentine's Day", wrong: 'Cute, maybe soon?' },
      ],
    },
    {
      kind: 'memes',
      q: 'Which meme is us?',
      options: [
        { animal: 'cat', mood: 'judge',  fur: '#e9a35a', top: 'ME WHEN YOU SAY',   bottom: '"SORRY" AGAIN',        reaction: 'We say sorry SO many times. Sorry. (See?)' },
        { animal: 'cat', mood: 'scream', fur: '#8c93a6', top: 'US AFTER WATCHING', bottom: 'OBSESSION',            reaction: 'NO NO NOOOO. We are still not over it.' },
        { animal: 'cat', mood: 'happy',  fur: '#f1c27d', top: 'ME WHEN',           bottom: 'KELEBU PLAYS',         reaction: 'KELEBU! Instant dance party. Every time.' },
        // Moods: cats = judge | scream | happy, dogs = happy | derp. 'animal' is 'cat' or 'dog'.
        { animal: 'dog', mood: 'derp',   fur: '#e8d3a8', top: 'WE ARE',            bottom: 'FUNNY WEIRD',          reaction: 'Funny weird. The best kind. Never change.' },
      ],
    },
    {
      q: 'When was our first kiss?',
      correct: 2,                      // index of 'Oct 9' in the list below (0 = first)
      options: [
        { label: 'Mar 3',   wrong: 'Way too early. Ouch, Agu is hurt. Try again!' },
        { label: 'Jun 21',  wrong: 'Summer? Wrong season, {nick}. Try again!' },
        { label: 'Oct 9',   reaction: 'OCT 9. Core memory unlocked. And yes, this was the song that was playing.' },
        { label: 'Dec 25',  wrong: 'Christmas Day? Wishful thinking. Not yet!' },
      ],
    },
    {
      // Culture question 1 (Swahili). Spellings: nakupenda = I love you.
      q: 'How do you say "I love you" in Swahili?',
      correct: 0,
      options: [
        { label: 'Nakupenda', reaction: 'NAKUPENDA. Hearing you say it... it means a lot to Agu.' },
        { label: 'Mrembo',    wrong: 'Mrembo means pretty... literally you! But try again.' },
        { label: 'Mahaba',    wrong: 'Mahaba is "affection" haha. Think you are smooth huh? So close.' },
        { label: 'Asante',    wrong: 'That is "thank you". Polite, but no.' },
      ],
    },
    {
      q: 'Where did we first meet?',
      correct: 0,
      options: [
        { label: 'The Quad',            reaction: 'THE QUAD! The left grass lawn, right next to Harper Library. Agu was SO nervous.' },
        { label: 'Reynolds Club',       wrong: 'Nice guess, but no. Try again!' },
        { label: 'Woodlawn Dining',     wrong: 'Hungry, huh? Not there. Try again!' },
        { label: 'Regenstein Library',  wrong: 'Too many books, not enough us. Try again!' },
      ],
    },
    {
      q: 'Roller rink or ice rink?',
      options: [
        { label: 'Roller rink disco night',        reaction: 'Wheels, lights, questionable moves.' },
        { label: 'Ice rink, hand in hand',         reaction: 'I will hold on very tight.' },
        { label: 'Both. I am not picky',           reaction: 'Skate everywhere. Good plan.' },
        { label: 'Cheer and take the photos',      reaction: 'Camera ready. Snap snap.' },
      ],
    },
    {
      kind: 'allcorrect',
      q: "Who is Agu's favorite person?",
      needed: 3,                       // how many she taps before the final line
      options: [
        { label: 'Zara' }, { label: 'Amara' }, { label: 'Amara Zara Nwuneli' },
        { label: 'Mars Bar' }, { label: 'Chizara' },
      ],
      almost: ['Ooh, almost there... almost there!', 'Warmer... so close now!', 'One more... you are basically there!'],
      final: 'YES! They are ALL you. Agu has a lot of names for his favorite person.',
    },
  ],

  // ---- Song one-liners: little "now playing" cards that show the two of you know these by heart.
  // `at` says where each one appears: 'ask', 'yes', 'compat', 'booth', 'map', a quiz question number
  // (1, 2, 3...), or 'quiz' to drop it onto the next quiz question that has none.
  // TODO: add more lines as you pick them. Keep each to a short line.
  lyrics: [
    // Wording is exactly as Agu typed it. One per question so far; more coming.
    { text: "There's no such thing like a life that's better than yours", artist: 'J. Cole', at: 1 },
    { text: 'You could be my heaven babyyy', artist: 'Ayra Starr', at: 2 },
    // (A lyric with at: 'parked' stays hidden until you give it a question number.)
    { text: 'Another banger!', artist: 'Rema', at: 3 },
    { text: "Everywhere, everything. I wanna love you till we're food for the worms to eat.", artist: 'Noah Kahan', at: 4 },
    { text: "I think it's so easy to fall in love", artist: 'Olivia Dean', at: 5 },
    { text: "Nakupenda (chu chu chu) me I like e bundaaa (ayiii), bigi soft soft bunda (j'on mo)", artist: 'Davido', at: 8 },
    { text: 'E fit no dey tomorrow. So I count every second', song: 'Alone', artist: 'Burna Boy', at: 9 },
    { text: "Don't wanna see you with, Nobody, nobody, nobodyy", song: 'Nobody', artist: 'DJ Neptune', at: 11 },
    { text: 'People dey Kelebu from Nigeria to Mozambique (from Naija to Mozambique)', song: 'Kelebu', artist: 'Rema', at: 6 },
    { text: 'You and I stargazing, intertwining souls', song: 'Stargazing', artist: 'Myles Smith', at: 7 },
    { text: "Call me any day, I'll be on my way", song: 'Everyday', artist: 'Fireboy DML', at: 10 },
    { text: 'Me and you never let me go', song: 'Raindance', artist: 'Dave & Tems', at: 'ask' },
    // { text: '...', song: '...', artist: '...', at: 'quiz' },     // fills the next quiz question without one
    // { text: '...', song: '...', artist: '...', at: 5 },           // or pin it to question number 5
  ],

  // ---- Compatibility slider (0 to 100, then it breaks and shoots to 1,000%) ---
  cleared: { big: 'LEVEL CLEARED!' },
  compat: {
    prompt: 'One last test, {nick}. Drag the heart to see how compatible we are.',
    hint: 'Drag it all the way to the right.',
    breakLine: "Huh... that's not enough.",
    extendLine: 'The scale just got longer. Push it all the way, {nick}!',
    hint2: 'All the way to the right, {nick}... you can do it.',
    final: [
      'COMPATIBILITY: 1,000%.',
      'The scale was not built for us.',
      'One more level remains... the final boss.',
    ],
  },
  finalLevel: { big: 'FINAL LEVEL', small: 'The Big Question' },

  // ---- The ask --------------------------------------------------------------
  ask: {
    question: '{name}, would you let Agu take you out on a Christmas date? Thursday, Dec 10, downtown Chicago.',
    yes: 'YES!',
    no: 'no',
    maxDodges: 8,                  // after this many dodges, "no" gives up
    noFinal: 'ok fine, yes',
    noTaunts: [
      'Chaiii! You almost got me.',
      'Nice try, {nick}!',
      'It is shy. Try again?',
      'Are you sure about that?',
      "Agu's heart just skipped a beat.",
      'Plot twist: it is faster than you.',
      'Please? The YES button is right there.',
      'Okay, it is out of energy...',
    ],
  },

  // ---- After she says yes ---------------------------------------------------
  yesLines: [
    'YOU SAID YES!!!',
    'Achievement unlocked: Best Date Ever (pending).',
    'Look who showed up to celebrate...',
  ],
  hugLines: [
    'Miles and Gwen approve. 10 out of 10. Would hug again.',
    'This calls for a photo booth. Smile!',
  ],

  // ---- Photo booth (4 shots, then a photostrip she can save) ----------------
  photobooth: {
    intro: 'PHOTO BOOTH',
    button: 'SMILE!',
    after: 'Fresh off the printer. Keep it.',
    save: 'SAVE STRIP',
    next: 'SEE THE PLAN',
    caption: 'AGU + {real}',
    captionDate: 'DEC 10 2026',
  },

  // ---- The itinerary --------------------------------------------------------
  // icon: market | cup | skate | rollerskate | gift | books   (TODO: check hours + fix times/places)
  itineraryIntro: 'Your quest map for Thursday:',
  stops: [
    { icon: 'market', time: '5:30 PM', title: 'Christkindlmarket',
      where: 'Downtown Chicago',
      blurb: 'Lights, mugs, snacks, and wandering in the cold with you.' },
    { icon: 'skate',  time: '7:15 PM', title: 'Ice skating',
      where: 'Downtown Chicago',
      blurb: 'I promise to catch you. I make no promises about myself.' },
    { icon: 'cup',    time: '9:00 PM', title: 'Amorino, late night',
      where: 'Amorino, downtown',
      blurb: 'A hot drink to thaw out, and the best end to the night.' },
    { icon: 'gift',   time: '??:??',   title: 'Surprise stop',
      where: '???',
      blurb: 'And maybe one more thing. You will have to come to find out.',
      secret: true },
  ],
  footer: 'See you Thursday. Make we comot go downtown, abi?',

  // ---- Where her answer is saved (see supabase.sql). Leave blank to skip. ---
  supabase: {
    url: 'https://ldbjqjzyzsigkpikjacd.supabase.co',
    anonKey: 'sb_publishable_GsNMQvICmBxBSloS5AnqEw_W36fA-YS',   // public key; insert-only via RLS
    table: 'date_responses',
  },
};
