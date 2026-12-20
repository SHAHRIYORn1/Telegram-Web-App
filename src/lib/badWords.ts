// Content moderation dictionary for customer-entered text.
// Keep this list private to the server (never sent to the client).

const UZBEK = [
  "axmoq", "ahmoq", "axmak", "ahmak", "jinni", "tentek", "sarsang", "telba",
  "eshak", "cho'chqa", "chochqa", "sigir", "najas", "g'ov", "g'irt", "sharmanda",
  "qassof", "boshingni", "kallang", "yuzing", "surat", "jinnison", "mumkin emas",
  "o'ldiraman", "oldiraman", "tirqish", "kambag'al", "kambagal", "ahmoqona",
];

const RUSSIAN = [
  "хуй", "хуе", "хуё", "хуя", "пизда", "пизд", "пиздец", "ебать", "ебал", "ебан",
  "еба", "ебу", "ебуч", "блядь", "бля", "сука", "сукин", "мудак", "мудила",
  "пидор", "пидар", "педик", "гандон", "жопа", "говно", "дерьмо", "заебал",
  "уебан", "дебил", "дебилка", "идиот", "дурак", "дура", "член", "трахать",
  "долбоеб", "залупа", "гнида", "падла", "сволочь", "негодяй",
];

const TRANSLITERATED = [
  "xuy", "huy", "pizda", "pizd", "ebat", "ebal", "eban", "blyat", "blyad",
  "suka", "mudak", "pidor", "pidar", "gandon", "jopa", "govno", "debul",
  "idiot", "durak", "axmoq", "ahmoq",
];

const ENGLISH = [
  "fuck", "fucking", "fucker", "shit", "shitty", "bitch", "cunt", "asshole",
  "dick", "piss", "nigger", "faggot", "bastard", "whore",
];

export const BAD_WORDS: string[] = Array.from(
  new Set([...UZBEK, ...RUSSIAN, ...TRANSLITERATED, ...ENGLISH].map((w) => w.trim().toLowerCase()))
).filter(Boolean);

// Strong roots are checked even inside a word (to catch "пиздец", "fucking", etc.).
const ROOTS = [
  "хуй", "пизд", "ебан", "ебат", "ебал", "бляд", "мудак", "пидор", "гандон",
  "говно", "заебал", "уебан", "долбоеб", "fuck", "shit", "bitch", "cunt",
  "asshole", "nigger", "faggot", "pizd", "ebat", "eban", "blyat", "mudak",
  "pidor", "gandon", "axmoq", "ahmoq", "jinni",
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Returns the first matched bad word (lowercased) or null. */
export function findBadWord(text: unknown): string | null {
  if (typeof text !== "string" || !text.trim()) return null;
  const clean = normalize(text);
  if (!clean) return null;

  const tokens = clean.split(/\s+/);
  for (const word of BAD_WORDS) {
    for (const token of tokens) {
      if (token === word) return word;
      if (word.length >= 5 && token.includes(word)) return word;
    }
  }

  // Catch words written with spaces between letters: "п и з д а"
  const joined = clean.replace(/\s+/g, "");
  for (const root of ROOTS) {
    if (joined.includes(root)) return root;
  }

  return null;
}

export function containsBadWord(...values: unknown[]): string | null {
  for (const value of values) {
    const found = findBadWord(value);
    if (found) return found;
  }
  return null;
}
