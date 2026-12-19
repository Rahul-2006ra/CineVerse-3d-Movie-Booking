export type BookingStepId = 'time' | 'seat' | 'view' | 'preview' | 'ticket';

export interface BookingStep {
  id: BookingStepId;
  number: number;
  label: string;
  shortLabel: string;
}

export const BOOKING_STEPS: BookingStep[] = [
  { id: 'time', number: 1, label: '1. Time', shortLabel: 'Time' },
  { id: 'seat', number: 2, label: '2. Seat', shortLabel: 'Seat' },
  { id: 'view', number: 3, label: '3. View', shortLabel: 'View' },
  { id: 'preview', number: 4, label: '4. Preview', shortLabel: 'Preview' },
  { id: 'ticket', number: 5, label: '5. Ticket', shortLabel: 'Ticket' },
];

export interface CityOption {
  id: string;
  name: string;
  state: string;
}

export const CITIES: CityOption[] = [
  { id: 'bengaluru', name: 'Bengaluru', state: 'Karnataka' },
  { id: 'mumbai', name: 'Mumbai', state: 'Maharashtra' },
  { id: 'hyderabad', name: 'Hyderabad', state: 'Telangana' },
  { id: 'delhi-ncr', name: 'Delhi NCR', state: 'Delhi' },
];

export type VenueTierBadge =
  | 'Local Multiplex'
  | 'Premium Recliner'
  | 'Luxury Mall Lounge';

export interface VenueTierPricing {
  frontStandardLabel: string;
  frontStandardPrice: number;
  primeStandardLabel: string;
  primeStandardPrice: number;
  reclinerRowKLabel: string;
  reclinerRowKPrice: number;
  reclinerRowLLabel: string;
  reclinerRowLPrice: number;
  deckBannerText: string;
  legendReclinerLabel: string;
}

export interface VenueOption {
  id: string;
  cityId: string;
  cityName: string;
  area: string;
  tierBadge: VenueTierBadge;
  audiNumber: string;
  name: string;
  shortName: string;
  hallName: string;
  specs: string;
  pricing: VenueTierPricing;
}

const CLASSIC_PRICING: VenueTierPricing = {
  frontStandardLabel: 'Standard Front/Mid',
  frontStandardPrice: 250,
  primeStandardLabel: 'Standard Prime',
  primeStandardPrice: 300,
  reclinerRowKLabel: 'Recliner Seat',
  reclinerRowKPrice: 500,
  reclinerRowLLabel: 'Recliner Seat',
  reclinerRowLPrice: 500,
  deckBannerText: 'RECLINER DECK · ₹500',
  legendReclinerLabel: 'Recliner (₹500)',
};

const PRIME_PRICING: VenueTierPricing = {
  frontStandardLabel: 'Standard Seat',
  frontStandardPrice: 300,
  primeStandardLabel: 'Standard Seat',
  primeStandardPrice: 300,
  reclinerRowKLabel: 'Lounge Recliner',
  reclinerRowKPrice: 550,
  reclinerRowLLabel: 'Lounge Recliner+',
  reclinerRowLPrice: 600,
  deckBannerText: 'LOUNGE RECLINER DECK · ₹550 – ₹600',
  legendReclinerLabel: 'Lounge Recliner',
};

const LUXURY_PRICING: VenueTierPricing = {
  frontStandardLabel: 'Executive Seat',
  frontStandardPrice: 800,
  primeStandardLabel: 'Executive Seat',
  primeStandardPrice: 800,
  reclinerRowKLabel: 'Gold Recliner',
  reclinerRowKPrice: 1000,
  reclinerRowLLabel: 'Gold Recliner',
  reclinerRowLPrice: 1000,
  deckBannerText: 'GOLD RECLINER DECK · ₹1,000',
  legendReclinerLabel: 'Gold Recliner',
};

export const VENUES: VenueOption[] = [
  // Bengaluru (Default City)
  {
    id: 'city-classic',
    cityId: 'bengaluru',
    cityName: 'Bengaluru',
    area: 'Indiranagar',
    tierBadge: 'Local Multiplex',
    audiNumber: 'Audi 02',
    name: 'City Classic Cinema (Indiranagar)',
    shortName: 'City Classic Cinema',
    hallName: 'Audi 02 • Laser Dolby 7.1',
    specs: 'Laser Projection · Dolby 7.1 · 204 Seats',
    pricing: CLASSIC_PRICING,
  },
  {
    id: 'pvr-luxe',
    cityId: 'bengaluru',
    cityName: 'Bengaluru',
    area: 'Koramangala Forum',
    tierBadge: 'Premium Recliner',
    audiNumber: 'Audi 01',
    name: 'PVR Luxe Lounge (Koramangala)',
    shortName: 'PVR Luxe Lounge',
    hallName: 'Audi 01 • Grand Laser Dome',
    specs: 'Dual 4K Laser · Dolby Atmos · 204 Seats',
    pricing: PRIME_PRICING,
  },
  {
    id: 'orion-imax-gold',
    cityId: 'bengaluru',
    cityName: 'Bengaluru',
    area: 'Malleshwaram',
    tierBadge: 'Luxury Mall Lounge',
    audiNumber: 'Audi 04',
    name: 'Orion Mall IMAX & Gold Class',
    shortName: 'Orion Mall IMAX & Gold',
    hallName: 'Audi 04 • IMAX Laser Gold',
    specs: 'IMAX 3D Laser · Gold Class · 204 Seats',
    pricing: LUXURY_PRICING,
  },
  // Mumbai
  {
    id: 'mum-classic',
    cityId: 'mumbai',
    cityName: 'Mumbai',
    area: 'Dadar West',
    tierBadge: 'Local Multiplex',
    audiNumber: 'Audi 01',
    name: 'Metro Classic Multiplex (Dadar)',
    shortName: 'Metro Classic Dadar',
    hallName: 'Audi 01 • 4K Laser',
    specs: '4K Laser · Dolby 7.1 · 204 Seats',
    pricing: CLASSIC_PRICING,
  },
  {
    id: 'mum-inox-insignia',
    cityId: 'mumbai',
    cityName: 'Mumbai',
    area: 'Bandra West',
    tierBadge: 'Premium Recliner',
    audiNumber: 'Audi 03',
    name: 'INOX Insignia Luxe (Bandra)',
    shortName: 'INOX Insignia Bandra',
    hallName: 'Audi 03 • Dolby Atmos Dome',
    specs: 'Dual 4K Laser · Dolby Atmos · 204 Seats',
    pricing: PRIME_PRICING,
  },
  {
    id: 'mum-jio-drive',
    cityId: 'mumbai',
    cityName: 'Mumbai',
    area: 'BKC',
    tierBadge: 'Luxury Mall Lounge',
    audiNumber: 'Audi 05',
    name: 'Maison PVR IMAX Lounge (BKC)',
    shortName: 'Maison PVR BKC',
    hallName: 'Audi 05 • IMAX 3D Luxe',
    specs: 'IMAX 3D Laser · Butler Service · 204 Seats',
    pricing: LUXURY_PRICING,
  },
  // Hyderabad
  {
    id: 'hyd-amb-classic',
    cityId: 'hyderabad',
    cityName: 'Hyderabad',
    area: 'Ameerpet',
    tierBadge: 'Local Multiplex',
    audiNumber: 'Audi 02',
    name: 'Sudarshan Classic Laser (Ameerpet)',
    shortName: 'Sudarshan Classic',
    hallName: 'Audi 02 • Laser Projection',
    specs: '4K Laser · Dolby 7.1 · 204 Seats',
    pricing: CLASSIC_PRICING,
  },
  {
    id: 'hyd-amb-prime',
    cityId: 'hyderabad',
    cityName: 'Hyderabad',
    area: 'Gachibowli',
    tierBadge: 'Premium Recliner',
    audiNumber: 'Audi 01',
    name: 'AMB Cinemas M-Lounge (Gachibowli)',
    shortName: 'AMB M-Lounge',
    hallName: 'Audi 01 • Barco Laser Atmos',
    specs: 'Barco 4K Laser · Dolby Atmos · 204 Seats',
    pricing: PRIME_PRICING,
  },
  {
    id: 'hyd-prasads-gold',
    cityId: 'hyderabad',
    cityName: 'Hyderabad',
    area: 'Banjara Hills',
    tierBadge: 'Luxury Mall Lounge',
    audiNumber: 'Audi 06',
    name: 'Prasads PCX & Gold Lounge',
    shortName: 'Prasads PCX Gold',
    hallName: 'Audi 06 • Grand IMAX Gold',
    specs: 'Dual Laser PCX · Gold Class · 204 Seats',
    pricing: LUXURY_PRICING,
  },
  // Delhi NCR
  {
    id: 'del-classic',
    cityId: 'delhi-ncr',
    cityName: 'Delhi NCR',
    area: 'Connaught Place',
    tierBadge: 'Local Multiplex',
    audiNumber: 'Audi 01',
    name: 'Rivoli Classic Screen (CP)',
    shortName: 'Rivoli Classic CP',
    hallName: 'Audi 01 • Laser Screen',
    specs: '4K Laser · Dolby 7.1 · 204 Seats',
    pricing: CLASSIC_PRICING,
  },
  {
    id: 'del-director-prime',
    cityId: 'delhi-ncr',
    cityName: 'Delhi NCR',
    area: 'Gurugram CyberHub',
    tierBadge: 'Premium Recliner',
    audiNumber: 'Audi 02',
    name: 'PVR Premiere Lounge (CyberHub)',
    shortName: 'PVR Premiere CyberHub',
    hallName: 'Audi 02 • Dolby Atmos Lounge',
    specs: 'Dual 4K Laser · Dolby Atmos · 204 Seats',
    pricing: PRIME_PRICING,
  },
  {
    id: 'del-ambience-gold',
    cityId: 'delhi-ncr',
    cityName: 'Delhi NCR',
    area: 'Vasant Kunj',
    tierBadge: 'Luxury Mall Lounge',
    audiNumber: 'Audi 03',
    name: 'Ambience Director’s Cut IMAX',
    shortName: 'Director’s Cut IMAX',
    hallName: 'Audi 03 • IMAX Gold Lounge',
    specs: 'IMAX 3D Laser · Gold Class · 204 Seats',
    pricing: LUXURY_PRICING,
  },
];

export type MoviePosterCode =
  | 'doomsday'
  | 'dune'
  | 'mysaa'
  | 'golmaal'
  | 'mahakali'
  | 'lovewar'
  | 'ramjanmabhoomi'
  | 'janaadesh'
  | 'custom';

export interface MovieOption {
  id: string;
  title: string;
  subtitle: string;
  format: string;
  rating: string;
  runtime: string;
  genre: string;
  origin: string;
  releaseYear: number;
  cast: string[];
  trailerDuration: string;
  trailerBeats: string[];
  languages: string[];
  director: string;
  tagline: string;
  synopsis: string;
  accentHex: string;
  secondaryHex: string;
  posterCode: MoviePosterCode;
  isPartnerProgrammed?: boolean;
  preferredShowtime?: string;
  venueTierLabel?: string;
}

export const MOVIES: MovieOption[] = [
  {
    id: 'avengers-doomsday',
    title: 'Avengers: Doomsday — IMAX 3D',
    subtitle: 'Avengers: Doomsday',
    format: 'IMAX 3D',
    rating: 'UA 13+',
    runtime: '2h 48m',
    genre: 'Action / Sci-Fi',
    origin: 'Hollywood',
    releaseYear: 2026,
    cast: ['Robert Downey Jr.', 'Pedro Pascal', 'Florence Pugh'],
    trailerDuration: '2:42',
    trailerBeats: [
      'Fractured timelines collide above New York in full IMAX ratio.',
      'Doctor Doom unveils the Latverian portal array.',
      'Multiversal Avengers assemble for the final incursion.',
    ],
    languages: ['English', 'Hindi', 'Tamil', 'Telugu', 'Kannada'],
    director: 'Anthony & Joe Russo',
    tagline: 'THE MULTIVERSE COLLIDES IN GRAND LASER 3D',
    synopsis:
      'Earth’s mightiest heroes reunite across fractured timelines when Victor von Doom unleashes a multiversal incursion.',
    accentHex: '#10b981',
    secondaryHex: '#06b6d4',
    posterCode: 'doomsday',
  },
  {
    id: 'dune-part-three',
    title: 'Dune: Part Three — 4DX / Laser',
    subtitle: 'Dune: Part Three',
    format: '4DX / Laser',
    rating: 'UA 13+',
    runtime: '2h 56m',
    genre: 'Sci-Fi / Adventure',
    origin: 'Hollywood',
    releaseYear: 2026,
    cast: ['Timothée Chalamet', 'Zendaya', 'Rebecca Ferguson'],
    trailerDuration: '2:35',
    trailerBeats: [
      'Golden sandstorms sweep across the rebuilt citadel of Arrakeen.',
      'Chani watches from the southern dunes as empires mobilize.',
      'Hans Zimmer thunder echoes across Dolby Atmos arrays.',
    ],
    languages: ['English', 'Hindi', 'Tamil'],
    director: 'Denis Villeneuve',
    tagline: 'THE GOLDEN PATH DEMANDS ITS PRICE',
    synopsis:
      'Paul Atreides confronts the unforgiving fallout of his galactic jihad while a hidden conspiracy rises across Arrakis.',
    accentHex: '#f59e0b',
    secondaryHex: '#ea580c',
    posterCode: 'dune',
  },
  {
    id: 'mysaa',
    title: 'Mysaa — Action Thriller',
    subtitle: 'Mysaa',
    format: 'Dolby Atmos',
    rating: 'UA 16+',
    runtime: '2h 24m',
    genre: 'Action Thriller',
    origin: 'Tollywood / Pan-India',
    releaseYear: 2026,
    cast: ['Rashmika Mandanna', 'Rishab Shetty', 'Fahadh Faasil'],
    trailerDuration: '2:18',
    trailerBeats: [
      'Torchlit forest ambush filmed in sweeping single-take action.',
      'A vow spoken beneath Western Ghats thunderclouds.',
      'High-speed chase culminating at the border bridge.',
    ],
    languages: ['Telugu', 'Kannada', 'Hindi', 'Tamil'],
    director: 'Ravindra Pulle',
    tagline: 'FEARLESS. UNBROKEN. UNSTOPPABLE.',
    synopsis:
      'A fierce tribal warrior-turned-protector takes on an entrenched syndicate in a high-octane battle for survival.',
    accentHex: '#f43f5e',
    secondaryHex: '#fb7185',
    posterCode: 'mysaa',
  },
  {
    id: 'golmaal-5',
    title: 'Golmaal 5 — Comedy',
    subtitle: 'Golmaal 5',
    format: '2D',
    rating: 'U',
    runtime: '2h 28m',
    genre: 'Comedy',
    origin: 'Bollywood',
    releaseYear: 2026,
    cast: ['Ajay Devgn', 'Arshad Warsi', 'Tusshar Kapoor'],
    trailerDuration: '2:24',
    trailerBeats: [
      'The gang arrives at a supposedly haunted Goan villa.',
      'Flying cars and classic mistaken-identity slapstick.',
      'Grand Diwali musical finale with the full ensemble.',
    ],
    languages: ['Hindi'],
    director: 'Rohit Shetty',
    tagline: 'FIVE TIMES THE CHAOS, NON-STOP LAUGHTER',
    synopsis:
      'Gopal and his mischievous crew accidentally inherit a haunted coastal mansion, sparking hilarious mistaken identities.',
    accentHex: '#eab308',
    secondaryHex: '#38bdf8',
    posterCode: 'golmaal',
  },
  {
    id: 'mahakali',
    title: 'Mahakali — Mythology / Fantasy',
    subtitle: 'Mahakali',
    format: 'IMAX 3D',
    rating: 'UA 13+',
    runtime: '2h 38m',
    genre: 'Mythology / Fantasy',
    origin: 'Sandalwood / Pan-India',
    releaseYear: 2026,
    cast: ['Bhoomi Shetty', 'Akshaye Khanna', 'Prakash Raj'],
    trailerDuration: '2:51',
    trailerBeats: [
      'Cosmic eclipse descends over ancient temple silhouettes.',
      'Flames rise as sacred drums erupt across the Atmos canopy.',
      'Final clash rendered in soaring IMAX 3D depth.',
    ],
    languages: ['Kannada', 'Hindi', 'Telugu', 'Tamil'],
    director: 'Puja Aparna Kolluru',
    tagline: 'WHEN DARKNESS REIGNS, DIVINE FURY AWAKENS',
    synopsis:
      'An epic mythological spectacle tracing the cosmic emergence of Goddess Mahakali to restore dharma across realms.',
    accentHex: '#d946ef',
    secondaryHex: '#f59e0b',
    posterCode: 'mahakali',
  },
  {
    id: 'love-and-war',
    title: 'Love & War — Drama / Romance',
    subtitle: 'Love & War',
    format: 'Dolby Atmos',
    rating: 'UA 13+',
    runtime: '2h 52m',
    genre: 'Drama / Romance',
    origin: 'Bollywood',
    releaseYear: 2026,
    cast: ['Ranbir Kapoor', 'Alia Bhatt', 'Vicky Kaushal'],
    trailerDuration: '2:38',
    trailerBeats: [
      'Vintage jazz ballroom glows in warm golden anamorphic flares.',
      'Letters exchanged across wartime mountain outposts.',
      'Soaring orchestral climax beneath monsoon skies.',
    ],
    languages: ['Hindi'],
    director: 'Sanjay Leela Bhansali',
    tagline: 'HEARTS TORN BETWEEN DUTY AND DESIRE',
    synopsis:
      'Set against turbulent skies and grand ballrooms, two officers and a celebrated singer navigate love and sacrifice.',
    accentHex: '#fb7185',
    secondaryHex: '#f59e0b',
    posterCode: 'lovewar',
  },
  {
    id: 'shri-ram-janmabhoomi',
    title: 'Shri Ram Janmabhoomi — Historical Drama',
    subtitle: 'Shri Ram Janmabhoomi',
    format: '2D',
    rating: 'U',
    runtime: '2h 30m',
    genre: 'Historical Drama',
    origin: 'Bollywood',
    releaseYear: 2026,
    cast: ['Arun Govil', 'Kiran Kumar', 'Manoj Joshi'],
    trailerDuration: '2:12',
    trailerBeats: [
      'Sunrise over the Sarayu riverfront and temple bells.',
      'Archival courtroom chapters dramatized with care.',
      'Millions of diyas illuminate the closing panorama.',
    ],
    languages: ['Hindi', 'Tamil', 'Kannada'],
    director: 'Sanoj Mishra',
    tagline: 'CENTURIES OF FAITH, COURAGE AND DEVOTION',
    synopsis:
      'A sweeping historical chronicle portraying decades of cultural perseverance, devotion, and landmark moments in Ayodhya.',
    accentHex: '#f97316',
    secondaryHex: '#fbbf24',
    posterCode: 'ramjanmabhoomi',
  },
  {
    id: 'janaadesh',
    title: 'Janaadesh - The Broken Verdict — Political Thriller',
    subtitle: 'Janaadesh - The Broken Verdict',
    format: '2D',
    rating: 'A',
    runtime: '2h 22m',
    genre: 'Courtroom / Political Thriller',
    origin: 'Bollywood / Kollywood',
    releaseYear: 2026,
    cast: ['R. Madhavan', 'Tabu', 'Jaideep Ahlawat'],
    trailerDuration: '2:16',
    trailerBeats: [
      'Late-night press leaks ignite a nationwide scandal.',
      'Razor-sharp cross-examination inside a packed High Court.',
      'A sealed verdict threatens to topple the cabinet.',
    ],
    languages: ['Hindi', 'Tamil', 'Marathi'],
    director: 'Anubhav Sinha',
    tagline: 'ONE VERDICT CAN SHATTER AN EMPIRE',
    synopsis:
      'A principled public prosecutor uncovers buried election-rigging evidence that puts both his career and life on trial.',
    accentHex: '#6366f1',
    secondaryHex: '#38bdf8',
    posterCode: 'janaadesh',
  },
];

export interface ShowDateOption {
  id: string; // YYYY-MM-DD in local time
  dayIndex: number; // 0 = Today through 14 = 14 days ahead
  isToday: boolean;
  label: string;
  shortDay: string;
  dateNumber: string;
  monthShort: string;
  dateNum: string;
}

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const ROLLING_CALENDAR_DAYS = 15;

export function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Dynamically generates 15 consecutive local calendar days starting from baseDate
 * (Day 0 = Today through Day 14 = 14 days ahead). Never uses hardcoded dates.
 */
export function generateRollingShowDates(
  baseDate: Date = new Date(),
  daysCount: number = ROLLING_CALENDAR_DAYS,
): ShowDateOption[] {
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const dates: ShowDateOption[] = [];

  for (let offset = 0; offset < daysCount; offset++) {
    const current = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    const shortDay = WEEKDAYS_SHORT[current.getDay()];
    const monthShort = MONTHS_SHORT[current.getMonth()];
    const dateNumber = String(current.getDate()).padStart(2, '0');
    const dateNum = `${monthShort} ${current.getDate()}`;
    const isToday = offset === 0;

    const label =
      offset === 0
        ? `Today · ${shortDay}, ${dateNum}`
        : offset === 1
          ? `Tomorrow · ${shortDay}, ${dateNum}`
          : `${shortDay}, ${dateNum}`;

    dates.push({
      id: getLocalDateKey(current),
      dayIndex: offset,
      isToday,
      label,
      shortDay,
      dateNumber,
      monthShort,
      dateNum,
    });
  }

  return dates;
}

export const SHOWTIMES = ['10:15 AM', '01:45 PM', '06:30 PM', '10:00 PM'] as const;
export type ShowtimeOption = (typeof SHOWTIMES)[number];

export function parseShowtimeMinutes(showtime: string): number {
  const match = showtime.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 0;
  let hours = Number(match[1]) % 12;
  const minutes = Number(match[2]);
  if (match[3].toUpperCase() === 'PM') hours += 12;
  return hours * 60 + minutes;
}

export function isShowtimeInPast(
  dateId: string,
  showtime: string,
  now: Date = new Date(),
): boolean {
  const todayId = getLocalDateKey(now);
  if (dateId < todayId) return true;
  if (dateId > todayId) return false;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return parseShowtimeMinutes(showtime) <= currentMinutes;
}

export function getFirstAvailableShowtime(
  dateId: string,
  now: Date = new Date(),
): ShowtimeOption | null {
  for (const slot of SHOWTIMES) {
    if (!isShowtimeInPast(dateId, slot, now)) {
      return slot;
    }
  }
  return null;
}
