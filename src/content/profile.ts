export interface ContactLink {
  id: 'email' | 'github' | 'linkedin' | 'resume';
  label: string;
  value: string;
  href?: string;
  actionLabel: string;
  copyable?: boolean;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
}

export const PROFILE = {
  name: 'Kartikey Gupta',
  firstName: 'Kartikey',
  lastName: 'Gupta',
  role: 'Backend · AI Systems',
  headline:
    'Building reliable backend and AI systems across machine perception, information retrieval, and infrastructure.',
  availability: 'Open for Internships',
  email: 'kartikey_gupta@icloud.com',
  githubUrl: 'https://github.com/Kartikey-97',
  githubDisplay: 'github.com/Kartikey-97',
  linkedinUrl: 'https://www.linkedin.com/in/kartikey-gupta-/',
  linkedinDisplay: 'linkedin.com/in/kartikey-gupta-',
  // Drop your PDF at public/resume.pdf or replace with an external Drive/Notion link
  resumeUrl: '/resume.pdf',
  footerTagline: 'Kartikey Gupta · CSE',
} as const;

export const NAV_ITEMS: NavItem[] = [
  { id: 'sec-hero', label: 'Card', href: '#sec-hero' },
  { id: 'sec-about', label: 'About', href: '#sec-about' },
  { id: 'sec-tools', label: 'Stack', href: '#sec-tools' },
  { id: 'sec-projects', label: 'Projects', href: '#sec-projects' },
  { id: 'sec-contact', label: 'Contact', href: '#sec-contact' },
];

export interface RecordItem {
  id: string;
  tag: string;
  title: string;
  meta: string;
}

export const RECORD_ITEMS: RecordItem[] = [
  {
    id: 'experience',
    tag: 'EXPERIENCE',
    title: 'SWE Intern · Technoledge India',
    meta: 'Apr to Jun 2026 · Django & NLP Parser',
  },
  {
    id: 'education',
    tag: 'EDUCATION',
    title: 'B.Tech CSE · ABES Engg. College',
    meta: '8.05 CGPA · Expected Jun 2028',
  },
  {
    id: 'honors',
    tag: 'DISTINCTION',
    title: "1st · Smart ABES Hackathon '26",
    meta: 'Top 25 InnovaHack · CodeChef 1615',
  },
];

export const CONTACT_LINKS: ContactLink[] = [
  {
    id: 'email',
    label: 'Email',
    value: PROFILE.email,
    actionLabel: 'Copy',
    copyable: true,
  },
  {
    id: 'github',
    label: 'GitHub',
    value: PROFILE.githubDisplay,
    href: PROFILE.githubUrl,
    actionLabel: 'Open ↗',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    value: PROFILE.linkedinDisplay,
    href: PROFILE.linkedinUrl,
    actionLabel: 'Open ↗',
  },
  {
    id: 'resume',
    label: 'Resume',
    value: 'Curriculum Vitae (PDF)',
    href: PROFILE.resumeUrl,
    actionLabel: 'View ↗',
  },
];
