export interface MarginNote {
  tag: string;
  text: string;
  start: number;
  end: number;
  alt?: boolean;
  strokePath: string;
}

export const DIARY_PARAGRAPHS: string[] = [
  'I’m Kartikey. I study computer science, and I like working on the parts of software you rarely see.',
  'I build APIs, work with databases and explore how AI systems find and use information. During my internship at Technoledge India, I built a resume parser with Django and NLP.',
  'I also compete on CodeChef. Building this portfolio gave me an excuse to try something new and learn how to tell a story in 3D.',
];

export const DIARY_MARGIN_NOTES: MarginNote[] = [
  {
    tag: 'MARGIN NOTE I',
    text: 'How long did the slowest 1% of requests take?',
    start: 0.22,
    end: 0.34,
    strokePath: 'M 4 9 Q 48 5, 96 8 T 174 6',
  },
  {
    tag: 'MARGIN NOTE II',
    text: "cf. Roselle's 3rd folio — build your own path, own the stack.",
    start: 0.52,
    end: 0.64,
    alt: true,
    strokePath: 'M 6 7 Q 62 11, 118 6 T 170 8 M 156 2 L 163 10 L 176 1',
  },
  {
    tag: 'REMINDER',
    text: 'Can I trace an answer back to its source?',
    start: 0.76,
    end: 0.88,
    strokePath: 'M 4 8 C 46 6, 112 10, 168 6',
  },
];

export function getOrdinalSuffix(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return 'th';
  const mod10 = day % 10;
  if (mod10 === 1) return 'st';
  if (mod10 === 2) return 'nd';
  if (mod10 === 3) return 'rd';
  return 'th';
}

export function buildLiveDiaryDate(dateObj: Date = new Date()) {
  const month = dateObj.toLocaleString('en-US', { month: 'long' });
  const day = dateObj.getDate();
  const year = dateObj.getFullYear();
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return {
    handwritten: `${month} ${day}${getOrdinalSuffix(day)} —`,
    folioStamp: `FOLIO ENTRY · ${year}.${mm}.${dd}`,
  };
}
