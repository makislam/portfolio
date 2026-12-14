// Work and research history, shared by every experience layout.

export const experiences = [
  {
    id: 1,
    company: 'FuturHand Robotics',
    role: 'Robotics Engineer',
    location: 'Pittsburgh, PA',
    period: 'May - Aug. 2026',
    type: 'Internship',
    logo: '/logos/futurhand-mark.png',
    logoFill: true,
    website: 'https://futurhandrobotics.com/',
  },
  {
    id: 2,
    company: 'SMART-Lab',
    role: 'Robotics Undergraduate Research Assistant',
    location: 'Waterloo, ON',
    period: 'Sept. 2025 - Present',
    type: 'Research',
    logo: '/logos/Smart.png',
    website: 'https://uwaterloo.ca/smart-materials-advanced-robotic-technologies/',
  },
  {
    id: 3,
    company: 'Formlabs',
    role: 'SLS Mechanical Design Engineer',
    location: 'Somerville, MA',
    period: 'Jan. - Apr. 2026',
    type: 'Internship',
    logo: '/logos/Formlabs-mark.png',
    logoFill: true,
    website: 'https://formlabs.com/',
  },
  {
    id: 4,
    company: 'Tesla',
    role: 'Robotics Hardware Engineer - Optimus',
    location: 'Palo Alto, CA',
    period: 'May - Aug. 2025',
    type: 'Internship',
    logo: '/logos/Tesla-mark.png',
    website: 'https://www.tesla.com/en_ca/AI',
  },
  {
    id: 5,
    company: 'printbnb',
    role: 'CEO & Co-Founder',
    location: 'Waterloo, ON',
    period: 'May 2022 - Dec. 2025',
    type: 'Startup',
    logo: '/logos/printbnb.jpg',
    logoFill: true,
    website: 'https://printbnb.ca/',
  },
  {
    id: 6,
    company: 'Formlabs',
    role: 'SLA Settings Optimization Engineer (R&D)',
    location: 'Somerville, MA',
    period: 'Sept. - Dec. 2024',
    type: 'Internship',
    logo: '/logos/Formlabs-mark.png',
    logoFill: true,
    website: 'https://formlabs.com/',
  },
  {
    id: 7,
    company: 'Composites Research Group',
    role: 'Undergraduate Research Assistant',
    location: 'Waterloo, ON',
    period: 'May - Aug. 2024',
    type: 'Research',
    logo: '/logos/Waterloo.png',
    website: 'https://uwaterloo.ca/composites-research-group/',
  },
  {
    id: 8,
    company: 'Airbus',
    role: 'Integration Engineer - A220 Cabin',
    location: 'Mirabel, QC',
    period: 'Jan. - Apr. 2024',
    type: 'Internship',
    logo: '/logos/Airbus.png',
    website: 'https://www.airbus.com/en',
  },
  {
    id: 9,
    company: 'Delta Elevator',
    role: 'Mechanical Design Engineer',
    location: 'Kitchener, ON',
    period: 'May - Aug. 2023',
    type: 'Internship',
    logo: '/logos/Delta.png',
    website: 'https://delta-elevator.com/',
  },
];

export const education = {
  school: 'University of Waterloo',
  degree: 'Bachelor of Applied Science, Honours Mechanical Engineering, Co-op, Option in Mechatronics',
  location: 'Waterloo, ON',
  period: 'Sept. 2022 - Apr. 2027',
  gpa: '3.8/4.0 GPA',
  logo: '/logos/Waterloo.png',
  website: 'https://uwaterloo.ca/engineering/',
};

const MONTHS = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};

// Turns a period string such as "Jan. - Apr. 2026", "May 2022 - Dec. 2025"
// or "Sept. 2025 - Present" into month indices (year * 12 + month).
// `end` is inclusive. "Present" maps to the current month.
export function parsePeriod(period, now = new Date()) {
  const [rawStart, rawEnd] = period.split(/\s+-\s+/);
  const parsePart = (part) => {
    const m = part.trim().toLowerCase().match(/^([a-z]+)\.?\s*(\d{4})?$/);
    if (!m) return null;
    return { month: MONTHS[m[1]], year: m[2] ? Number(m[2]) : null };
  };
  const present = /present/i.test(rawEnd);
  const end = present
    ? { month: now.getMonth(), year: now.getFullYear() }
    : parsePart(rawEnd);
  const start = parsePart(rawStart);
  if (!start || !end) return null;
  const startYear = start.year ?? end.year;
  return {
    start: startYear * 12 + start.month,
    end: end.year * 12 + end.month,
    present,
  };
}

// Length of a period in whole months, inclusive.
export const monthsIn = (p) => (p ? p.end - p.start + 1 : 0);
