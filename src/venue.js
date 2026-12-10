'use strict';

const TIMEZONE = 'Africa/Kigali'; // CAT / UTC+2

// Weekly schedule in minutes-from-midnight (CAT).
const DAY_HOURS = {
  0: { open: 630, close: 1410, opens: '10:30 AM', closes: '11:30 PM' }, // Sunday
  1: { open: 780, close: 1380, opens: '1:00 PM', closes: '11:00 PM' }, // Mon–Thu
  2: { open: 780, close: 1380, opens: '1:00 PM', closes: '11:00 PM' },
  3: { open: 780, close: 1380, opens: '1:00 PM', closes: '11:00 PM' },
  4: { open: 780, close: 1380, opens: '1:00 PM', closes: '11:00 PM' },
  5: { open: 720, close: 1410, opens: '12:00 PM', closes: '11:30 PM' }, // Friday
  6: { open: 0, close: 1440, is24h: true } // Saturday
};

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const SCHEDULE = [
  { days: 'Monday – Thursday', text: '1:00 PM – 11:00 PM' },
  { days: 'Friday', text: '12:00 PM – 11:30 PM' },
  { days: 'Saturday', text: 'Open 24 Hours', highlighted: true },
  { days: 'Sunday', text: '10:30 AM – 11:30 PM' }
];

// Authoritative station catalogue (name -> hourly rate in RWF).
const STATIONS = [
  { name: 'PlayStation 5 (EA FC / NBA 2K26 / GTA V)', rate: 1500, hours: [1, 2, 3, 5] },
  { name: 'Forza Horizon Racing Simulator', rate: 2500, hours: [1, 2, 3, 5] },
  { name: 'Virtual Reality (VR) Pod', rate: 3000, hours: [1, 2, 3, 5] },
  { name: 'Billiards / Pool & Darts Table', rate: 1500, hours: [1, 2, 3, 5] }
];

const PACKAGE_RATE = 5000; // RWF per guest, Game Night Experience
const ADDON_RATES = { alcohol: 1500, snacks: 3500 };

// Full games / amenities catalogue served to the frontend grid.
const CATALOG = [
  {
    category: 'CONSOLE',
    badge: 'PLAYSTATION 5',
    title: 'EA Sports FC & NBA 2K26',
    rate: '1,500 RWF / hr',
    description: 'High-definition 4K PlayStation 5 setups configured for 1v1 and 2v2 local matches with responsive controllers.',
    meta: 'PS5 Arena • Singles & Doubles'
  },
  {
    category: 'CONSOLE',
    badge: 'OPEN WORLD',
    title: 'Grand Theft Auto V (GTA V)',
    rate: '1,500 RWF / hr',
    description: 'Full console access for free-roam sessions, missions, and multiplayer lounge hangouts.',
    meta: 'PlayStation 5 Lounge'
  },
  {
    category: 'CONSOLE',
    badge: 'DRIVING SIMULATOR',
    title: 'Forza Horizon Racing Rig',
    rate: '2,500 RWF / hr',
    description: 'Dedicated driving cockpit equipped with force-feedback steering wheel, pedals, and racing seat.',
    meta: 'Steering Wheel & Pedals Setup'
  },
  {
    category: 'VR',
    badge: 'VIRTUAL REALITY',
    title: 'Virtual Reality (VR) Pods',
    rate: '3,000 RWF / hr',
    description: 'Immersive 360-degree VR headsets offering action, rhythm, sports, and interactive party experiences.',
    meta: 'Guided Setup • Solo & Group Turns'
  },
  {
    category: 'TABLE',
    badge: 'BILLIARDS LOUNGE',
    title: 'Billiards / Pool Tables',
    rate: '1,500 RWF / hr',
    description: 'Full-size pool tables maintained for casual frames, doubles matches, and evening bracket nights.',
    meta: 'Full Cues & Chalk Included'
  },
  {
    category: 'TABLE',
    badge: 'SOCIAL GAMES',
    title: 'Darts & Card Tables',
    rate: 'Included / Lounge',
    description: 'Dedicated darts zone and social card tables ideal for mixed groups and Game Night Experience rotations.',
    meta: 'Lounge Area • Group Friendly'
  },
  {
    category: 'EVENTS',
    badge: 'REFRESHMENTS',
    title: 'On-Site Drinks & Snacks',
    rate: 'From 1,500 RWF',
    description: 'Chilled soft drinks, bottled water, alcoholic beverages (+1,500 RWF), and lounge snacks (+3,500 RWF).',
    meta: 'Refreshment Bar • SH 6 Ave'
  },
  {
    category: 'EVENTS',
    badge: 'WEEKEND NIGHTS',
    title: 'Evening Parties & Sat 24H Nights',
    rate: 'Custom / Group Rates',
    description: 'Weekly Saturday 24-hour marathon sessions, student hangouts, and private group celebrations near Huye Market.',
    meta: 'Open 24 Hours Every Saturday'
  },
  {
    category: 'EVENTS',
    badge: 'ALL-ACCESS PACKAGE',
    title: 'Game Night Experience (2–3 Hrs)',
    rate: '5,000 RWF / guest',
    description: 'Curated rotation across Console Gaming, Arcade Challenge, Pool, Darts, and a Refreshment Break with drink included.',
    meta: 'Up to -10% Group Discount'
  }
];

function catParts(now) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: TIMEZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const parts = dtf.formatToParts(now);
  const get = (type) => (parts.find((p) => p.type === type) || {}).value;
  let hour = parseInt(get('hour'), 10);
  if (!Number.isFinite(hour)) hour = 0;
  if (hour === 24) hour = 0;
  const minute = parseInt(get('minute'), 10) || 0;
  const weekday = get('weekday');
  return {
    day: WEEKDAY_INDEX[weekday] ?? 1,
    minutes: hour * 60 + minute,
    hour,
    minute,
    clock: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  };
}

function getVenueStatus(now = new Date()) {
  const { day, minutes, clock } = catParts(now);
  const conf = DAY_HOURS[day];
  let isOpen = false;
  let label = '';

  if (conf.is24h) {
    isOpen = true;
    label = 'OPEN NOW • SATURDAY 24-HOUR SESSION';
  } else if (day === 5) {
    isOpen = minutes >= conf.open && minutes <= conf.close;
    label = isOpen ? 'OPEN NOW • CLOSES 11:30 PM CAT' : 'CLOSED • OPENS FRIDAY AT 12:00 PM CAT';
  } else if (day === 0) {
    isOpen = minutes >= conf.open && minutes <= conf.close;
    label = isOpen ? 'OPEN NOW • CLOSES 11:30 PM CAT' : 'CLOSED • OPENS SUNDAY AT 10:30 AM CAT';
  } else {
    isOpen = minutes >= conf.open && minutes <= conf.close;
    label = isOpen ? 'OPEN NOW • CLOSES 11:00 PM CAT' : 'CLOSED • OPENS AT 1:00 PM CAT';
  }

  return {
    isOpen,
    label,
    day,
    timezone: TIMEZONE,
    catTime: clock,
    schedule: SCHEDULE
  };
}

function clampInt(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function discountForGuests(guests) {
  if (guests >= 20) return { rate: 0.1, label: '20+ Guests Tier: -10% Group Discount Applied' };
  if (guests >= 10) return { rate: 0.05, label: '10+ Guests Tier: -5% Group Discount Applied' };
  if (guests >= 5) return { rate: 0.02, label: '5+ Guests Tier: -2% Group Discount Applied' };
  return { rate: 0, label: 'Standard Rate (5+ Guests unlocks -2%)' };
}

function generateReference() {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `#GLX-${digits}`;
}

// Server-authoritative booking builder: recomputes the full RWF breakdown.
function buildBooking(payload) {
  const mode = payload.mode === 'station' ? 'station' : 'package';
  const guests = clampInt(payload.guests, 1, 30, 1);

  const name = String(payload.name || '').trim();
  if (!name) return { ok: false, error: 'Guest name is required.' };

  const date = String(payload.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, error: 'A valid booking date (YYYY-MM-DD) is required.' };

  const time = String(payload.time || '').trim();
  if (!/^\d{2}:\d{2}$/.test(time)) return { ok: false, error: 'A valid arrival time (HH:MM) is required.' };

  const addons = {
    alcohol: Boolean(payload.addons && payload.addons.alcohol),
    snacks: Boolean(payload.addons && payload.addons.snacks)
  };

  let baseSubtotal = 0;
  let baseLabel = '';
  let experience = '';
  let stationName = null;
  let stationRate = null;
  let hours = null;

  if (mode === 'package') {
    baseSubtotal = guests * PACKAGE_RATE;
    baseLabel = `Game Night Package (${guests} × 5,000 RWF)`;
    experience = 'Game Night Experience (2–3 Hrs)';
  } else {
    const station = STATIONS.find((s) => s.name === payload.stationName);
    if (!station) return { ok: false, error: 'Unknown station selected.' };
    hours = clampInt(payload.hours, 1, 5, 1);
    stationName = station.name;
    stationRate = station.rate;
    baseSubtotal = guests * stationRate * hours;
    baseLabel = `${stationName.split(' ')[0]} (${guests} guest${guests > 1 ? 's' : ''} × ${hours}h × ${stationRate.toLocaleString()} RWF)`;
    experience = `${stationName} (${hours} Hr${hours > 1 ? 's' : ''})`;
  }

  let perGuestAddon = 0;
  const addonNames = [];
  if (addons.alcohol) {
    perGuestAddon += ADDON_RATES.alcohol;
    addonNames.push('Alcoholic Drinks');
  }
  if (addons.snacks) {
    perGuestAddon += ADDON_RATES.snacks;
    addonNames.push('Snacks');
  }
  const addonsSubtotal = guests * perGuestAddon;

  const { rate: discountRate, label: tierLabel } = discountForGuests(guests);
  const grossTotal = baseSubtotal + addonsSubtotal;
  const discountAmount = Math.round((grossTotal * discountRate) / 50) * 50;
  const total = grossTotal - discountAmount;

  const reference = generateReference();
  const qrPayload = `GALAXY-HUYE|${reference}|${name}|${guests}P|${total}RWF`;

  return {
    ok: true,
    booking: {
      reference,
      createdAt: new Date().toISOString(),
      status: 'pending',
      mode,
      stationName,
      stationRate,
      hours,
      guests,
      name,
      date,
      time,
      addons,
      baseSubtotal,
      baseLabel,
      addonsSubtotal,
      addonNames,
      discountRate,
      discountAmount,
      tierLabel,
      total,
      experience,
      qrPayload
    }
  };
}

module.exports = {
  TIMEZONE,
  STATIONS,
  PACKAGE_RATE,
  ADDON_RATES,
  CATALOG,
  getVenueStatus,
  buildBooking,
  discountForGuests
};
