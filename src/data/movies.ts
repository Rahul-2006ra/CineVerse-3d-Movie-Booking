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
  | 'avatar3'
  | 'fantastic4'
  | 'thunderbolts'
  | 'cap4'
  | 'deadpool3'
  | 'insideout2'
  | 'moana2'
  | 'custom';

export interface MovieTrailerInfo {
  youtubeId: string | null;
  officialTitle: string;
  officialChannel: string;
  channelUrl: string;
  watchUrl: string;
  embedAllowed: boolean;
  alternateWatchUrl?: string;
}

export interface MovieOption {
  id: string;
  title: string;
  subtitle: string;
  format: string;
  rating: string;
  runtime: string;
  genre: string;
  origin: string;
  releaseDate: string;
  releaseYear: number;
  cast: string[];
  trailerDuration: string;
  trailerBeats: string[];
  trailer?: MovieTrailerInfo;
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
    origin: 'Marvel Studios',
    releaseDate: 'Dec 18, 2026',
    releaseYear: 2026,
    cast: ['Robert Downey Jr.', 'Pedro Pascal', 'Florence Pugh'],
    trailerDuration: '2:15',
    trailerBeats: [
      'Fractured timelines converge as the multiverse stands on the brink.',
      'Doctor Doom emerges across the Latverian dimensional gateway.',
      'Earth’s mightiest heroes assemble in full IMAX Laser ratio.',
    ],
    trailer: {
      youtubeId: '399Ez7WHK5s',
      officialTitle: 'Avengers: Doomsday | Only in Theaters December 18, 2026',
      officialChannel: 'Marvel Entertainment',
      channelUrl: 'https://www.youtube.com/@marvel',
      watchUrl: 'https://www.youtube.com/watch?v=399Ez7WHK5s',
      embedAllowed: true,
      alternateWatchUrl: 'https://www.youtube.com/watch?v=hGaXQ8L_Z28',
    },
    languages: ['English', 'Hindi', 'Tamil', 'Telugu', 'Kannada'],
    director: 'Anthony & Joe Russo',
    tagline: 'THE MULTIVERSE COLLIDES IN GRAND LASER 3D',
    synopsis:
      'Earth’s mightiest heroes unite across collapsing realities when Victor von Doom unleashes a multiversal incursion.',
    accentHex: '#10b981',
    secondaryHex: '#06b6d4',
    posterCode: 'doomsday',
  },
  {
    id: 'avatar-fire-and-ash',
    title: 'Avatar: Fire and Ash — IMAX 3D',
    subtitle: 'Avatar: Fire and Ash',
    format: 'IMAX 3D',
    rating: 'UA 13+',
    runtime: '3h 12m',
    genre: 'Sci-Fi / Adventure',
    origin: '20th Century Studios',
    releaseDate: 'Dec 19, 2025',
    releaseYear: 2025,
    cast: ['Sam Worthington', 'Zoe Saldaña', 'Sigourney Weaver'],
    trailerDuration: '2:32',
    trailerBeats: [
      'Volcanic skies glow above unexplored ashlands of Pandora.',
      'Jake Sully and Neytiri encounter the fierce Ash People.',
      'Soaring aerial battles crafted natively for giant 3D screens.',
    ],
    trailer: {
      youtubeId: 'nb_fFj_0rq8',
      officialTitle: 'Avatar: Fire and Ash | Official Trailer',
      officialChannel: 'Avatar',
      channelUrl: 'https://www.youtube.com/@AvatarOfficial',
      watchUrl: 'https://www.youtube.com/watch?v=nb_fFj_0rq8',
      embedAllowed: true,
      alternateWatchUrl: 'https://www.youtube.com/watch?v=Ma1x7ikpid8',
    },
    languages: ['English', 'Hindi', 'Tamil', 'Telugu', 'Kannada'],
    director: 'James Cameron',
    tagline: 'RETURN TO PANDORA LIKE NEVER BEFORE',
    synopsis:
      'Jake and Neytiri’s family journeys beyond Pandora’s oceans into volcanic territories ruled by the formidable Ash People.',
    accentHex: '#ea580c',
    secondaryHex: '#38bdf8',
    posterCode: 'avatar3',
  },
  {
    id: 'fantastic-four-first-steps',
    title: 'The Fantastic Four: First Steps — Dolby Atmos',
    subtitle: 'The Fantastic Four: First Steps',
    format: 'Dolby Atmos',
    rating: 'UA 13+',
    runtime: '2h 15m',
    genre: 'Sci-Fi / Action',
    origin: 'Marvel Studios',
    releaseDate: 'Jul 25, 2025',
    releaseYear: 2025,
    cast: ['Pedro Pascal', 'Vanessa Kirby', 'Joseph Quinn', 'Ebon Moss-Bachrach'],
    trailerDuration: '2:28',
    trailerBeats: [
      'Retro-futuristic 1960s skyline inspired by mid-century space age.',
      'Marvel’s First Family tests cosmic powers inside the Baxter Building.',
      'The cosmic shadow of Galactus descends over Earth.',
    ],
    trailer: {
      youtubeId: 'pAsmrKyMqaA',
      officialTitle: 'The Fantastic Four: First Steps | Official Trailer | Only in Theaters July 25',
      officialChannel: 'Marvel Entertainment',
      channelUrl: 'https://www.youtube.com/@marvel',
      watchUrl: 'https://www.youtube.com/watch?v=pAsmrKyMqaA',
      embedAllowed: true,
      alternateWatchUrl: 'https://www.youtube.com/watch?v=AzMo-FgRp64',
    },
    languages: ['English', 'Hindi', 'Tamil', 'Telugu'],
    director: 'Matt Shakman',
    tagline: 'PREPARE FOR LAUNCH WITH MARVEL’S FIRST FAMILY',
    synopsis:
      'In a vibrant retro-futuristic world, Reed, Sue, Johnny, and Ben balance family bonds while defending Earth from Galactus.',
    accentHex: '#0284c7',
    secondaryHex: '#bae6fd',
    posterCode: 'fantastic4',
  },
  {
    id: 'thunderbolts',
    title: 'Thunderbolts* — IMAX Laser',
    subtitle: 'Thunderbolts*',
    format: 'IMAX Laser',
    rating: 'UA 16+',
    runtime: '2h 06m',
    genre: 'Action / Adventure',
    origin: 'Marvel Studios',
    releaseDate: 'May 2, 2025',
    releaseYear: 2025,
    cast: ['Florence Pugh', 'Sebastian Stan', 'David Harbour'],
    trailerDuration: '2:19',
    trailerBeats: [
      'Yelena Belova and Bucky Barnes collide inside a brutal desert ambush.',
      'Unlikely antiheroes forced together on an impossible covert mission.',
      'Dark skyline crisis unfolds over Manhattan.',
    ],
    trailer: {
      youtubeId: 'hUUszE29jS0',
      officialTitle: 'Marvel Studios’ Thunderbolts* | Big Game Trailer | In Theaters May 2',
      officialChannel: 'Marvel Entertainment',
      channelUrl: 'https://www.youtube.com/@marvel',
      watchUrl: 'https://www.youtube.com/watch?v=hUUszE29jS0',
      embedAllowed: true,
      alternateWatchUrl: 'https://www.youtube.com/watch?v=v-94Snw-H4o',
    },
    languages: ['English', 'Hindi', 'Tamil', 'Telugu'],
    director: 'Jake Schreier',
    tagline: 'NOT HEROES. NOT SAVIORS. JUST THE ONLY OPTION.',
    synopsis:
      'A mismatched crew of bruised operatives and antiheroes must face their darkest pasts when trapped in a deadly conspiracy.',
    accentHex: '#f59e0b',
    secondaryHex: '#94a3b8',
    posterCode: 'thunderbolts',
  },
  {
    id: 'captain-america-brave-new-world',
    title: 'Captain America: Brave New World — 4DX / Laser',
    subtitle: 'Captain America: Brave New World',
    format: '4DX / Laser',
    rating: 'UA 13+',
    runtime: '1h 58m',
    genre: 'Action / Thriller',
    origin: 'Marvel Studios',
    releaseDate: 'Feb 14, 2025',
    releaseYear: 2025,
    cast: ['Anthony Mackie', 'Harrison Ford', 'Danny Ramirez'],
    trailerDuration: '2:45',
    trailerBeats: [
      'Sam Wilson takes flight in a high-altitude supersonic interceptor duel.',
      'Global summit tensions ignite a sweeping political thriller.',
      'Red Hulk unleashes destruction across the National Mall.',
    ],
    trailer: {
      youtubeId: '1pHDWnXmK7Y',
      officialTitle: 'Captain America: Brave New World | Official Trailer',
      officialChannel: 'Marvel Entertainment',
      channelUrl: 'https://www.youtube.com/@marvel',
      watchUrl: 'https://www.youtube.com/watch?v=1pHDWnXmK7Y',
      embedAllowed: true,
    },
    languages: ['English', 'Hindi', 'Tamil', 'Telugu'],
    director: 'Julius Onah',
    tagline: 'A NEW ERA TAKES FLIGHT',
    synopsis:
      'After meeting newly elected President Thaddeus Ross, Sam Wilson races to uncover a sinister global plot before nations ignite.',
    accentHex: '#dc2626',
    secondaryHex: '#60a5fa',
    posterCode: 'cap4',
  },
  {
    id: 'deadpool-and-wolverine',
    title: 'Deadpool & Wolverine — Dolby Atmos',
    subtitle: 'Deadpool & Wolverine',
    format: 'Dolby Atmos',
    rating: 'A',
    runtime: '2h 08m',
    genre: 'Action / Comedy',
    origin: 'Marvel Studios',
    releaseDate: 'Jul 26, 2024',
    releaseYear: 2024,
    cast: ['Ryan Reynolds', 'Hugh Jackman', 'Emma Corrin'],
    trailerDuration: '2:39',
    trailerBeats: [
      'Wade Wilson’s quiet birthday collapses when TVA agents arrive.',
      'Iconic red-and-yellow suits clash across the barren Void.',
      'High-energy needle drops rock the Atmos surround speakers.',
    ],
    trailer: {
      youtubeId: '73_1biulkYk',
      officialTitle: 'Deadpool & Wolverine | Official Trailer | In Theaters July 26',
      officialChannel: 'Marvel Entertainment',
      channelUrl: 'https://www.youtube.com/@marvel',
      watchUrl: 'https://www.youtube.com/watch?v=73_1biulkYk',
      embedAllowed: true,
      alternateWatchUrl: 'https://www.youtube.com/watch?v=uJMCNJP2ipI',
    },
    languages: ['English', 'Hindi', 'Tamil', 'Telugu'],
    director: 'Shawn Levy',
    tagline: 'COME TOGETHER FOR MAXIMUM CHAOS',
    synopsis:
      'A reluctant Wolverine teams up with the loud-mouthed Deadpool to rescue his crumbling universe from total erasure.',
    accentHex: '#e11d48',
    secondaryHex: '#facc15',
    posterCode: 'deadpool3',
  },
  {
    id: 'inside-out-2',
    title: 'Inside Out 2 — 2D / Dolby Atmos',
    subtitle: 'Inside Out 2',
    format: '2D / Dolby Atmos',
    rating: 'U',
    runtime: '1h 36m',
    genre: 'Animation / Family',
    origin: 'Disney • Pixar',
    releaseDate: 'Jun 14, 2024',
    releaseYear: 2024,
    cast: ['Amy Poehler', 'Maya Hawke', 'Kensington Tallman'],
    trailerDuration: '2:25',
    trailerBeats: [
      'Demolition sirens echo through Headquarters as Riley turns thirteen.',
      'Anxiety arrives with bright orange luggage and big plans.',
      'Joy leads a colorful rescue mission across Riley’s mind.',
    ],
    trailer: {
      youtubeId: 'LEjhY15eCx0',
      officialTitle: 'Inside Out 2 | Official Trailer',
      officialChannel: 'Pixar',
      channelUrl: 'https://www.youtube.com/@pixar',
      watchUrl: 'https://www.youtube.com/watch?v=LEjhY15eCx0',
      embedAllowed: true,
      alternateWatchUrl: 'https://www.youtube.com/watch?v=L4DrolmDxmw',
    },
    languages: ['English', 'Hindi', 'Tamil', 'Telugu'],
    director: 'Kelsey Mann',
    tagline: 'MAKE ROOM FOR NEW EMOTIONS',
    synopsis:
      'Just as Joy and her crew settle in, Headquarters undergoes a sudden renovation to make room for Anxiety, Envy, Ennui, and Embarrassment.',
    accentHex: '#f97316',
    secondaryHex: '#38bdf8',
    posterCode: 'insideout2',
  },
  {
    id: 'moana-2',
    title: 'Moana 2 — 3D / Dolby Atmos',
    subtitle: 'Moana 2',
    format: '3D / Dolby Atmos',
    rating: 'U',
    runtime: '1h 40m',
    genre: 'Animation / Adventure',
    origin: 'Walt Disney Animation',
    releaseDate: 'Nov 27, 2024',
    releaseYear: 2024,
    cast: ['Auli’i Cravalho', 'Dwayne Johnson', 'Hualālai Chung'],
    trailerDuration: '2:14',
    trailerBeats: [
      'Conch shell echoes across Motunui as wayfinding spirits summon Moana.',
      'Maui rejoins the crew aboard a new oceanic voyaging canoe.',
      'Bioluminescent tides glow beneath tempestuous island storms.',
    ],
    trailer: {
      youtubeId: 'hDZ7y8RP5HE',
      officialTitle: 'Moana 2 | Official Trailer',
      officialChannel: 'Walt Disney Animation Studios',
      channelUrl: 'https://www.youtube.com/@disneyanimation',
      watchUrl: 'https://www.youtube.com/watch?v=hDZ7y8RP5HE',
      embedAllowed: true,
      alternateWatchUrl: 'https://www.youtube.com/watch?v=qkgkUCqEum4',
    },
    languages: ['English', 'Hindi', 'Tamil', 'Telugu'],
    director: 'David Derrick Jr.',
    tagline: 'THE OCEAN IS CALLING ONCE MORE',
    synopsis:
      'Answered by an unexpected call from her wayfinding ancestors, Moana sails into the far seas of Oceania alongside Maui.',
    accentHex: '#0ea5e9',
    secondaryHex: '#2dd4bf',
    posterCode: 'moana2',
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
