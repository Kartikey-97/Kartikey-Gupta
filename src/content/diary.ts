export interface MarginNote {
  tag: string;
  text: string;
  start: number;
  end: number;
  alt?: boolean;
  strokePath: string;
}

export const DIARY_PARAGRAPHS: string[] = [
  'I’m Kartikey, a Computer Science student at ABES Engineering College. I graduate in 2028 and build backend and AI systems.',
  'At Technoledge India, I built a resume parser that uses page layout to read multi-column documents in the right order.',
  'I like figuring out why software fails quietly, from a missed search result to a slow request. I’m looking for a backend or AI systems internship.',
];

export const DIARY_MARGIN_NOTES: MarginNote[] = [
  {
    tag: 'MARGIN NOTE I',
    text: 'Tail latency never lies — measure p99, never trust averages.',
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
    text: 'Keep memory budgets honest. Ship systems that endure.',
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
