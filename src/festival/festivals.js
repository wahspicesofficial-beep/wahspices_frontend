// Festival themes — every major festival across India's states, one entry each.
// The admin switches them on in Admin → Website → Festival Theme; settings live in the site-content block
// "festival" (no backend change):
//   { mode: 'off' | 'manual' | 'auto', active: 'diwali', startDate, endDate, colors, effects, banner,
//     festivals: { diwali: { bannerText, couponCode, from, to, auto: false } } }
//
// Entry fields:
//   colors  [primary (dark, white text sits on it), accent (bright highlight), cream (page background)]
//   fixed   ['MM-DD','MM-DD']  same date every year      date { 2027: ['YYYY-MM-DD','YYYY-MM-DD'] } lunar/variable
//   approx  true when the date is an estimate (moon sighting / regional panchang) — admin can correct it
//   lead    days before the festival that auto mode switches the theme on (default 3); after = days after
//   fx      hero animation — see FestivalEffects.jsx (fireworks, kites, puff, rain, fall/rise/float + items)
//   rank    auto-mode tie-break when festivals overlap: 1 national, 2 pan-India, 3 regional

/* ── palette helpers: 3 brand colours → the 8 CSS variables index.css defines ── */
const hexToRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const ch = (rgb) => rgb.join(' ');
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];
// relative luminance (WCAG) — the accent carries white text on buttons, so very light accents are deepened
const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function makePalette([primary, accent, cream]) {
  const p = hexToRgb(primary);
  let a = hexToRgb(accent);
  for (let i = 0; i < 12 && lum(a) > 0.5; i++) a = mix(a, BLACK, 0.06);   // site default orange #f5a623 ≈ 0.48
  const c = hexToRgb(cream);
  return {
    '--brand-green': ch(p),
    '--brand-green-light': ch(mix(p, WHITE, 0.22)),
    '--brand-green-dark': ch(mix(p, BLACK, 0.45)),
    '--brand-orange': ch(a),
    '--brand-orange-light': ch(mix(a, WHITE, 0.3)),
    '--brand-cream': ch(c),
    '--brand-cream-dark': ch(mix(c, BLACK, 0.07)),
    '--brand-gold': ch(mix(a, BLACK, 0.08)),
    '--festival-soft-text': ch(mix(p, WHITE, 0.78)),
  };
}

/* ── shared animation presets ── */
const FX = {
  fireworks: (colors) => ({ type: 'fireworks', colors }),
  diyas: { type: 'rise', items: ['🪔', '🪔', 'star'], colors: ['#ffd27a'], glow: true, speed: [22, 44], size: [20, 30] },
  lanterns: { type: 'rise', items: ['🏮', 'star'], colors: ['#ffd27a'], glow: true, speed: [20, 40], size: [22, 34] },
  snow: { type: 'fall', items: ['snow', 'snow', 'snow', '❄️'], speed: [25, 55], size: [8, 20], spin: false, count: 60 },
  stars: (extra = []) => ({ type: 'float', items: ['star', 'star', 'star', ...extra], colors: ['#fff6d6', '#ffe08a', '#ffffff'], size: [10, 22], count: 40 }),
  petals: (colors, extra = []) => ({ type: 'fall', items: ['petal', 'petal', 'petal', ...extra], colors, size: [12, 22] }),
  confetti: (colors) => ({ type: 'fall', items: ['confetti', 'confetti', 'star'], colors, size: [10, 16], count: 50 }),
  balloons: (colors) => ({ type: 'rise', items: ['balloon'], colors, size: [26, 40], spin: false, count: 16 }),
  emoji: (type, items, opts = {}) => ({ type, items, size: [20, 32], ...opts }),
  kites: (colors) => ({ type: 'kites', colors }),
  rain: { type: 'rain' },
};
const TRICOLOR = ['#ff9933', '#ffffff', '#138808', '#ff9933', '#138808'];
const MARIGOLD = ['#f59e0b', '#fb923c', '#facc15', '#ea580c'];
const ROSE = ['#f472b6', '#fb7185', '#fda4af', '#fbcfe8'];

const RAW = [
  /* ═══ January ═══ */
  { key: 'newyear', name: 'New Year', emoji: '🎆', cat: 'National', region: 'All India', fixed: ['01-01', '01-01'], lead: 6, after: 2, rank: 1,
    colors: ['#1e2a5a', '#e0b040', '#faf8f2'], fx: FX.fireworks(['#f5d06f', '#ffffff', '#7dd3fc', '#c4b5fd', '#fca5a5']),
    badge: 'Happy New Year {{year}}', banner: 'Happy New Year! Start {{year}} with Wah Spices', countdown: 'newyear',
    desc: 'Midnight blue and gold, fireworks in the hero and a countdown to midnight.' },
  { key: 'lohri', name: 'Lohri', emoji: '🔥', cat: 'Harvest', region: 'Punjab, Haryana, Delhi', fixed: ['01-13', '01-13'], rank: 3,
    colors: ['#7c2d12', '#f59e0b', '#fff7ed'], fx: FX.emoji('rise', ['🔥', 'star', 'star', '🌽'], { colors: ['#ffb347'], glow: true }),
    badge: 'Happy Lohri', banner: 'Happy Lohri! Celebrate with rewri, gajak and freshly ground spices',
    desc: 'Bonfire sparks rising up in warm orange and brown.' },
  { key: 'uttarayan', name: 'Uttarayan / Makar Sankranti', emoji: '🪁', cat: 'Harvest', region: 'Gujarat, Rajasthan, Maharashtra, Karnataka', fixed: ['01-14', '01-15'], lead: 4, rank: 2,
    colors: ['#0c4a6e', '#f97316', '#f0f9ff'], fx: FX.kites(['#f97316', '#0ea5e9', '#facc15', '#ec4899', '#22c55e', '#a855f7']),
    badge: 'Happy Uttarayan', banner: 'Happy Uttarayan! Spices for undhiyu and chikki are ready',
    desc: 'Colourful kites flying across a sky-blue and orange theme.' },
  { key: 'pongal', name: 'Pongal', emoji: '🌾', cat: 'Harvest', region: 'Tamil Nadu, Puducherry', fixed: ['01-14', '01-17'], rank: 3,
    colors: ['#14532d', '#eab308', '#fefce8'], fx: FX.emoji('fall', ['🌾', '🌼', 'petal', '🎋'], { colors: MARIGOLD }),
    badge: 'Happy Pongal', banner: 'Happy Pongal! Bring home the sweetness of Pongal and the aroma of fresh spices',
    desc: 'Falling paddy stalks and marigolds in green and yellow.' },
  { key: 'magh-bihu', name: 'Magh Bihu (Bhogali)', emoji: '🍚', cat: 'Harvest', region: 'Assam', fixed: ['01-15', '01-15'], rank: 3,
    colors: ['#7f1d1d', '#f59e0b', '#fffbeb'], fx: FX.emoji('rise', ['🔥', 'star', '🍚'], { colors: ['#ffb347'], glow: true }),
    badge: 'Happy Magh Bihu', banner: 'Happy Magh Bihu! Feast on pitha and laru',
    desc: 'Meji bonfire sparks with the red and gold of the Assamese gamosa.' },
  { key: 'republic', name: 'Republic Day', emoji: '🇮🇳', cat: 'National', region: 'All India', fixed: ['01-26', '01-26'], lead: 2, rank: 1,
    colors: ['#0b3d91', '#ff9933', '#ffffff'], fx: FX.confetti(TRICOLOR),
    badge: 'Happy Republic Day', banner: 'Happy Republic Day — Jai Hind! 🇮🇳',
    desc: 'Tricolour confetti on a navy blue and saffron theme.' },

  /* ═══ February ═══ */
  { key: 'losar', name: 'Losar', emoji: '🏔️', cat: 'Buddhist', region: 'Ladakh, Sikkim, Arunachal, Himachal', date: { 2027: ['2027-02-07', '2027-02-09'] }, approx: true, rank: 3,
    colors: ['#7c2d12', '#facc15', '#fffbeb'], fx: FX.snow,
    badge: 'Happy Losar', banner: 'Happy Losar! Wishing you a joyful new year',
    desc: 'Gently falling mountain snow in maroon and gold.' },
  { key: 'goa-carnival', name: 'Goa Carnival', emoji: '🎭', cat: 'Christian', region: 'Goa', date: { 2027: ['2027-02-06', '2027-02-09'] }, rank: 3,
    colors: ['#581c87', '#f97316', '#fdf4ff'], fx: FX.confetti(['#f97316', '#a855f7', '#22c55e', '#facc15', '#ec4899']),
    badge: 'Happy Goa Carnival', banner: 'Happy Goa Carnival! Celebrate with flavourful food',
    desc: 'Colourful confetti on a purple and orange party theme.' },
  { key: 'vasant-panchami', name: 'Vasant Panchami / Basant', emoji: '🌼', cat: 'Hindu', region: 'All India (kites in Punjab)', date: { 2027: ['2027-02-11', '2027-02-11'] }, approx: true, rank: 2,
    colors: ['#713f12', '#facc15', '#fefce8'], fx: FX.petals(['#facc15', '#fde047', '#fbbf24'], ['🌼']),
    badge: 'Happy Vasant Panchami', banner: 'Spring is here! Celebrate Basant with saffron-yellow rice',
    desc: 'Mustard-yellow flowers falling — the whole site turns spring yellow.' },

  /* ═══ March ═══ */
  { key: 'chapchar-kut', name: 'Chapchar Kut', emoji: '🎋', cat: 'Tribal / North-East', region: 'Mizoram', date: { 2027: ['2027-03-05', '2027-03-05'] }, approx: true, rank: 3,
    colors: ['#14532d', '#f43f5e', '#f0fdf4'], fx: FX.petals(ROSE, ['🌸']),
    badge: 'Happy Chapchar Kut', banner: 'Happy Chapchar Kut — a celebration of spring!',
    desc: 'Mizo bamboo dance colours with spring blossoms.' },
  { key: 'mahashivratri', name: 'Maha Shivratri', emoji: '🔱', cat: 'Hindu', region: 'All India', date: { 2027: ['2027-03-06', '2027-03-06'] }, approx: true, rank: 2,
    colors: ['#1e1b4b', '#60a5fa', '#f5f7ff'], fx: FX.stars(['🔱']),
    badge: 'Happy Maha Shivratri', banner: 'Happy Maha Shivratri! Wishing you peace and blessings 🔱',
    desc: 'A deep blue night sky with twinkling stars.' },
  { key: 'eid-ul-fitr', name: 'Eid ul-Fitr', emoji: '🌙', cat: 'Muslim', region: 'All India', date: { 2027: ['2027-03-10', '2027-03-11'] }, approx: true, rank: 2,
    colors: ['#064e3b', '#facc15', '#f7fdf9'], fx: FX.stars(['🌙', '🏮']),
    badge: 'Eid Mubarak', banner: 'Eid Mubarak! A feast of sevaiyan, biryani and joy 🌙',
    desc: 'Moon, stars and lanterns in emerald green and gold.' },
  { key: 'phool-dei', name: 'Phool Dei', emoji: '🌺', cat: 'Harvest', region: 'Uttarakhand', fixed: ['03-14', '03-14'], rank: 3,
    colors: ['#831843', '#facc15', '#fff1f2'], fx: FX.petals(['#f472b6', '#facc15', '#fb923c', '#ffffff'], ['🌺', '🌼']),
    badge: 'Happy Phool Dei', banner: 'Happy Phool Dei — the flower festival of the hills',
    desc: 'Showers of buransh and pyoli flowers.' },
  { key: 'holi', name: 'Holi', emoji: '🎨', cat: 'Hindu', region: 'All India (Manipur: Yaoshang)', date: { 2027: ['2027-03-21', '2027-03-22'] }, lead: 5, rank: 2,
    colors: ['#6b21a8', '#ec4899', '#fdf4ff'], fx: { type: 'puff', colors: ['#ec4899', '#22c55e', '#facc15', '#8b5cf6', '#06b6d4', '#f97316'] },
    badge: 'Happy Holi', banner: 'Happy Holi! Gujiya, thandai and a shower of colours 🎨',
    desc: 'Clouds of colourful gulal on a purple and pink theme.' },
  { key: 'easter', name: 'Easter', emoji: '🐣', cat: 'Christian', region: 'All India (Kerala, Goa, North-East)', date: { 2027: ['2027-03-28', '2027-03-28'] }, rank: 3,
    colors: ['#4c1d95', '#fbbf24', '#faf5ff'], fx: FX.emoji('fall', ['🥚', '🌷', 'petal', '🐣'], { colors: ['#c4b5fd', '#fde68a', '#bbf7d0'] }),
    badge: 'Happy Easter', banner: 'Happy Easter! Celebrate with a festive feast',
    desc: 'Spring flowers and pastel colours with Easter eggs.' },

  /* ═══ April ═══ */
  { key: 'mopin', name: 'Mopin', emoji: '🌾', cat: 'Tribal / North-East', region: 'Arunachal Pradesh', fixed: ['04-05', '04-06'], rank: 3,
    colors: ['#3f3f46', '#dc2626', '#fafaf9'], fx: FX.emoji('fall', ['🌾', 'snow', 'petal'], { colors: ['#ffffff', '#e7e5e4'] }),
    badge: 'Happy Mopin', banner: 'Happy Mopin! Wishing you a prosperous harvest season',
    desc: 'White rice-flour celebration with Galo red accents.' },
  { key: 'gudi-padwa', name: 'Gudi Padwa', emoji: '🚩', cat: 'New Year', region: 'Maharashtra, Goa', date: { 2027: ['2027-04-07', '2027-04-07'] }, approx: true, rank: 3,
    colors: ['#7c2d12', '#f97316', '#fff7ed'], fx: FX.petals(MARIGOLD, ['🚩', '🌼']),
    badge: 'Happy Gudi Padwa', banner: 'Happy Gudi Padwa! A new year of new flavours',
    desc: 'Gudi colours in saffron and green with falling flowers.' },
  { key: 'ugadi', name: 'Ugadi', emoji: '🥭', cat: 'New Year', region: 'Karnataka, Andhra Pradesh, Telangana', date: { 2027: ['2027-04-07', '2027-04-07'] }, approx: true, rank: 3,
    colors: ['#14532d', '#f59e0b', '#fefce8'], fx: FX.emoji('fall', ['🥭', '🍃', 'leaf', '🌼'], { colors: ['#16a34a', '#4ade80'] }),
    badge: 'Happy Ugadi', banner: 'Happy Ugadi! Start the new year with ugadi pachadi',
    desc: 'Mango leaves and flowers in green and yellow.' },
  { key: 'cheti-chand', name: 'Cheti Chand', emoji: '🌊', cat: 'Sindhi', region: 'Sindhi community (Gujarat, Maharashtra, Rajasthan)', date: { 2027: ['2027-04-08', '2027-04-08'] }, approx: true, rank: 3,
    colors: ['#0c4a6e', '#fbbf24', '#f0f9ff'], fx: FX.emoji('rise', ['🪔', 'star', '🌊'], { colors: ['#fde68a'], glow: true }),
    badge: 'Happy Cheti Chand', banner: 'Happy Cheti Chand! Wishing you a happy Sindhi New Year',
    desc: 'Water and lamp colours in blue and gold.' },
  { key: 'gangaur', name: 'Gangaur', emoji: '🪷', cat: 'Hindu', region: 'Rajasthan, Madhya Pradesh, Gujarat', date: { 2027: ['2027-04-09', '2027-04-09'] }, approx: true, rank: 3,
    colors: ['#9f1239', '#f59e0b', '#fff1f2'], fx: FX.petals(['#e11d48', '#f59e0b', '#fb7185'], ['🪷']),
    badge: 'Happy Gangaur', banner: 'Happy Gangaur! Celebrate with traditional Rajasthani flavours',
    desc: 'Rajasthani pink and gold with falling flowers.' },
  { key: 'sarhul', name: 'Sarhul', emoji: '🌳', cat: 'Tribal / North-East', region: 'Jharkhand, Chhattisgarh, Odisha', date: { 2027: ['2027-04-09', '2027-04-09'] }, approx: true, rank: 3,
    colors: ['#14532d', '#fde68a', '#f7fee7'], fx: FX.petals(['#fef3c7', '#ffffff', '#fde68a'], ['🌸']),
    badge: 'Happy Sarhul', banner: 'Happy Sarhul — the festival of sal blossoms',
    desc: 'Falling sal flowers in forest green and white.' },
  { key: 'baisakhi', name: 'Baisakhi', emoji: '🌾', cat: 'Sikh', region: 'Punjab, Haryana, Delhi', fixed: ['04-13', '04-14'], rank: 3,
    colors: ['#1e3a8a', '#f59e0b', '#fffbeb'], fx: FX.emoji('fall', ['🌾', '🌾', 'confetti'], { colors: ['#f59e0b', '#facc15'] }),
    badge: 'Happy Baisakhi', banner: 'Happy Baisakhi! Celebrate the harvest with a festive feast',
    desc: 'Golden wheat and bhangra colours in saffron and yellow.' },
  { key: 'bohag-bihu', name: 'Rongali / Bohag Bihu', emoji: '🥁', cat: 'New Year', region: 'Assam', fixed: ['04-14', '04-16'], rank: 3,
    colors: ['#7f1d1d', '#f59e0b', '#fffbeb'], fx: FX.petals(['#ef4444', '#ffffff', '#fbbf24'], ['🌸']),
    badge: 'Happy Bohag Bihu', banner: 'Happy Rongali Bihu! Wishing you a joyful Assamese New Year',
    desc: 'Spring flowers with the red and gold of the gamosa.' },
  { key: 'vishu', name: 'Vishu', emoji: '🌼', cat: 'New Year', region: 'Kerala', fixed: ['04-14', '04-15'], rank: 3,
    colors: ['#14532d', '#facc15', '#fefce8'], fx: FX.petals(['#facc15', '#fde047', '#eab308'], ['🌼']),
    badge: 'Happy Vishu', banner: 'Happy Vishu! Celebrate with a grand Vishu sadya',
    desc: 'Golden konna flowers falling on a green and yellow theme.' },
  { key: 'puthandu', name: 'Puthandu (Tamil New Year)', emoji: '🥭', cat: 'New Year', region: 'Tamil Nadu', fixed: ['04-14', '04-14'], rank: 3,
    colors: ['#7c2d12', '#facc15', '#fffbeb'], fx: FX.emoji('fall', ['🥭', '🌼', 'petal'], { colors: MARIGOLD }),
    badge: 'Happy Puthandu', banner: 'Happy Tamil New Year! Wishing you a prosperous year ahead',
    desc: 'Mango leaves and jasmine in green and gold.' },
  { key: 'poila-boishakh', name: 'Pohela Boishakh', emoji: '🪷', cat: 'New Year', region: 'West Bengal, Tripura', fixed: ['04-15', '04-15'], rank: 3,
    colors: ['#991b1b', '#eab308', '#fff7ed'], fx: FX.petals(['#dc2626', '#ffffff', '#fca5a5'], ['🪷']),
    badge: 'Happy Bengali New Year', banner: 'Happy Bengali New Year! Wishing you a joyful year ahead',
    desc: 'Red and white Bengali colours with falling flowers.' },
  { key: 'pana-sankranti', name: 'Pana Sankranti (Odia New Year)', emoji: '🥤', cat: 'New Year', region: 'Odisha', fixed: ['04-14', '04-14'], rank: 3,
    colors: ['#9a3412', '#fbbf24', '#fff7ed'], fx: FX.petals(MARIGOLD),
    badge: 'Happy Pana Sankranti', banner: 'Happy Odia New Year! Cool off with a refreshing pana',
    desc: 'Summer colours in orange and green.' },
  { key: 'ram-navami', name: 'Ram Navami', emoji: '🏹', cat: 'Hindu', region: 'All India', date: { 2027: ['2027-04-15', '2027-04-15'] }, approx: true, rank: 2,
    colors: ['#9a3412', '#facc15', '#fff7ed'], fx: FX.petals(MARIGOLD, ['🚩']),
    badge: 'Happy Ram Navami', banner: 'Happy Ram Navami! Wishing you joy and blessings 🙏',
    desc: 'Saffron colours with falling marigold petals.' },
  { key: 'mahavir-jayanti', name: 'Mahavir Jayanti', emoji: '🙏', cat: 'Jain', region: 'All India (Gujarat, Rajasthan)', date: { 2027: ['2027-04-19', '2027-04-19'] }, approx: true, rank: 3,
    colors: ['#78350f', '#fde68a', '#fffdf5'], fx: FX.petals(['#ffffff', '#fde68a', '#fef3c7']),
    badge: 'Happy Mahavir Jayanti', banner: 'Happy Mahavir Jayanti — wishing you peace and harmony',
    desc: 'Calm white and saffron with gently falling flowers.' },

  /* ═══ May ═══ */
  { key: 'akshaya-tritiya', name: 'Akshaya Tritiya', emoji: '🪙', cat: 'Hindu', region: 'All India', date: { 2027: ['2027-05-09', '2027-05-09'] }, approx: true, rank: 3,
    colors: ['#713f12', '#eab308', '#fffbeb'], fx: FX.stars(['🪙']),
    badge: 'Happy Akshaya Tritiya', banner: 'Happy Akshaya Tritiya! A good day for new beginnings',
    desc: 'Golden coins and a gold and maroon theme.' },
  { key: 'thrissur-pooram', name: 'Thrissur Pooram', emoji: '🐘', cat: 'Hindu', region: 'Kerala', date: { 2027: ['2027-05-15', '2027-05-15'] }, approx: true, rank: 3,
    colors: ['#7c2d12', '#facc15', '#fffbeb'], fx: FX.fireworks(['#facc15', '#f97316', '#ffffff', '#ef4444']),
    badge: 'Happy Thrissur Pooram', banner: 'Happy Thrissur Pooram! Celebrate the grandest festival of Kerala',
    desc: 'Festive parasols and fireworks in red and gold.' },
  { key: 'eid-ul-adha', name: 'Eid ul-Adha (Bakrid)', emoji: '🌙', cat: 'Muslim', region: 'All India', date: { 2027: ['2027-05-17', '2027-05-18'] }, approx: true, rank: 2,
    colors: ['#064e3b', '#fde68a', '#f7fdf9'], fx: FX.stars(['🌙', '🕌']),
    badge: 'Eid Mubarak', banner: 'Eid Mubarak! Celebrate Eid ul-Adha with a delicious feast 🌙',
    desc: 'Crescent moon and stars in deep green and gold.' },
  { key: 'buddha-purnima', name: 'Buddha Purnima', emoji: '☸️', cat: 'Buddhist', region: 'All India (Bihar, Sikkim, Ladakh)', date: { 2027: ['2027-05-20', '2027-05-20'] }, approx: true, rank: 2,
    colors: ['#78350f', '#fbbf24', '#fffbeb'], fx: FX.lanterns,
    badge: 'Happy Buddha Purnima', banner: 'Happy Buddha Purnima — wishing you peace and light',
    desc: 'Floating lanterns under a full moon.' },

  /* ═══ June ═══ */
  { key: 'hemis', name: 'Hemis Festival', emoji: '🎭', cat: 'Buddhist', region: 'Ladakh', date: { 2027: ['2027-06-13', '2027-06-14'] }, approx: true, rank: 3,
    colors: ['#7f1d1d', '#facc15', '#fffbeb'], fx: FX.confetti(['#dc2626', '#facc15', '#2563eb', '#16a34a', '#ffffff']),
    badge: 'Happy Hemis Festival', banner: 'Happy Hemis Festival! Celebrate the colours of Ladakh',
    desc: 'Monastery colours in maroon and gold with prayer flags.' },
  { key: 'raja-parba', name: 'Raja Parba', emoji: '🌧️', cat: 'Harvest', region: 'Odisha', fixed: ['06-14', '06-16'], rank: 3,
    colors: ['#831843', '#f472b6', '#fdf2f8'], fx: FX.rain,
    badge: 'Happy Raja Parba', banner: 'Happy Raja Parba! Celebrate the monsoon with poda pitha',
    desc: 'Monsoon rain on a fresh green theme.' },

  /* ═══ July ═══ */
  { key: 'rath-yatra', name: 'Rath Yatra', emoji: '🛕', cat: 'Hindu', region: 'Odisha, Gujarat (Ahmedabad), All India', date: { 2027: ['2027-07-05', '2027-07-05'] }, approx: true, rank: 2,
    colors: ['#991b1b', '#facc15', '#fffbeb'], fx: FX.petals(['#dc2626', '#facc15', '#16a34a', '#000000']),
    badge: 'Happy Rath Yatra', banner: 'Happy Rath Yatra! Wishing you joy and blessings 🙏',
    desc: 'Chariot colours in red, yellow and black with falling flowers.' },
  { key: 'kharchi-puja', name: 'Kharchi Puja', emoji: '🪔', cat: 'Tribal / North-East', region: 'Tripura', date: { 2027: ['2027-07-14', '2027-07-20'] }, approx: true, rank: 3,
    colors: ['#14532d', '#f59e0b', '#f7fee7'], fx: FX.diyas,
    badge: 'Happy Kharchi Puja', banner: 'Happy Kharchi Puja! Wishing you blessings and joy',
    desc: 'Tripura temple colours with falling flowers.' },
  { key: 'harela', name: 'Harela', emoji: '🌱', cat: 'Harvest', region: 'Uttarakhand, Himachal', fixed: ['07-16', '07-16'], rank: 3,
    colors: ['#14532d', '#84cc16', '#f7fee7'], fx: FX.emoji('fall', ['🌱', 'leaf', 'leaf', '🍃'], { colors: ['#16a34a', '#4ade80', '#84cc16'] }),
    badge: 'Happy Harela', banner: 'Happy Harela — the festival of greenery',
    desc: 'Falling green leaves on a fresh green theme.' },
  { key: 'bonalu', name: 'Bonalu', emoji: '🏺', cat: 'Hindu', region: 'Telangana', date: { 2027: ['2027-07-18', '2027-07-25'] }, approx: true, rank: 3,
    colors: ['#7c2d12', '#facc15', '#fffbeb'], fx: FX.petals(['#f59e0b', '#dc2626', '#facc15'], ['🌼']),
    badge: 'Happy Bonalu', banner: 'Happy Bonalu! Celebrate with a festive feast',
    desc: 'Turmeric yellow and red with festive pots.' },
  { key: 'guru-purnima', name: 'Guru Purnima', emoji: '🙏', cat: 'Hindu', region: 'All India', date: { 2027: ['2027-07-18', '2027-07-18'] }, approx: true, rank: 3,
    colors: ['#1e3a8a', '#fde68a', '#f8fafc'], fx: FX.stars(['🌕']),
    badge: 'Happy Guru Purnima', banner: 'Happy Guru Purnima — gratitude to all our teachers',
    desc: 'A full moon with soft saffron light.' },

  /* ═══ August ═══ */
  { key: 'teej', name: 'Hariyali Teej', emoji: '🌿', cat: 'Hindu', region: 'Rajasthan, UP, Haryana, Bihar, MP', date: { 2027: ['2027-08-05', '2027-08-05'] }, approx: true, rank: 3,
    colors: ['#14532d', '#ec4899', '#f0fdf4'], fx: FX.emoji('fall', ['drop', 'drop', 'leaf', '🌿'], { colors: ['#22c55e', '#86efac', '#dbeafe'] }),
    badge: 'Happy Hariyali Teej', banner: 'Happy Hariyali Teej! Celebrate with ghevar and festive treats',
    desc: 'Monsoon rain and swings on a green theme.' },
  { key: 'independence', name: 'Independence Day', emoji: '🇮🇳', cat: 'National', region: 'All India', fixed: ['08-15', '08-15'], lead: 3, rank: 1,
    colors: ['#0b3d91', '#ff9933', '#ffffff'], fx: FX.kites(['#ff9933', '#ffffff', '#138808', '#ff9933', '#138808']),
    badge: 'Happy Independence Day', banner: 'Happy Independence Day — Jai Hind! 🇮🇳',
    desc: 'Tricolour kites flying across a saffron, white and green theme.' },
  { key: 'navroz', name: 'Parsi New Year (Navroz)', emoji: '🐟', cat: 'Parsi', region: 'Gujarat, Maharashtra', date: { 2027: ['2027-08-15', '2027-08-15'] }, approx: true, rank: 3,
    colors: ['#831843', '#ec4899', '#fff1f2'], fx: FX.petals(ROSE, ['🌹']),
    badge: 'Happy Navroz', banner: 'Happy Navroz! Wishing you a joyful Parsi New Year',
    desc: 'Pink and white flowers with festive colours.' },
  { key: 'raksha-bandhan', name: 'Raksha Bandhan', emoji: '🧵', cat: 'Hindu', region: 'All India', date: { 2027: ['2027-08-17', '2027-08-17'] }, lead: 5, rank: 2,
    colors: ['#9f1239', '#f59e0b', '#fff1f2'], fx: FX.emoji('fall', ['🧵', 'petal', 'star', '🍬'], { colors: ['#f43f5e', '#f59e0b', '#fde68a'] }),
    badge: 'Happy Raksha Bandhan', banner: 'Happy Raksha Bandhan! Celebrate the bond with sweets and flavours',
    desc: 'Rakhi colours in pink and gold with falling flowers.' },
  { key: 'janmashtami', name: 'Janmashtami', emoji: '🦚', cat: 'Hindu', region: 'All India (Mathura, Gujarat - Dwarka)', date: { 2027: ['2027-08-25', '2027-08-25'] }, approx: true, lead: 4, rank: 2,
    colors: ['#1e3a8a', '#facc15', '#eff6ff'], fx: FX.emoji('fall', ['🪶', '🦚', 'petal', 'star'], { colors: ['#facc15', '#22c55e', '#3b82f6'] }),
    badge: 'Happy Janmashtami', banner: 'Happy Janmashtami! Celebrate with makhan, mishri and festive treats',
    desc: 'Peacock feather colours in blue and yellow.' },

  /* ═══ September ═══ */
  { key: 'ganesh-chaturthi', name: 'Ganesh Chaturthi', emoji: '🐘', cat: 'Hindu', region: 'Maharashtra, Goa, Karnataka, Gujarat, Telangana', date: { 2027: ['2027-09-04', '2027-09-14'] }, lead: 5, rank: 2,
    colors: ['#9a3412', '#facc15', '#fff7ed'], fx: FX.petals(['#dc2626', '#f97316', '#facc15'], ['🌺', '🌼']),
    badge: 'Happy Ganesh Chaturthi', banner: 'Happy Ganesh Chaturthi! Celebrate with modaks and festive flavours',
    desc: 'Falling marigold petals in saffron and red.' },
  { key: 'nuakhai', name: 'Nuakhai', emoji: '🌾', cat: 'Harvest', region: 'Odisha, Chhattisgarh', date: { 2027: ['2027-09-05', '2027-09-05'] }, approx: true, rank: 3,
    colors: ['#14532d', '#eab308', '#fefce8'], fx: FX.emoji('fall', ['🌾', '🌾', 'leaf'], { colors: ['#eab308', '#16a34a'] }),
    badge: 'Happy Nuakhai', banner: 'Happy Nuakhai! Celebrate the new harvest',
    desc: 'Paddy fields in green and gold.' },
  { key: 'onam', name: 'Onam', emoji: '🌸', cat: 'Harvest', region: 'Kerala', date: { 2027: ['2027-09-03', '2027-09-12'] }, approx: true, lead: 2, rank: 3,
    colors: ['#14532d', '#facc15', '#fffdf5'], fx: FX.petals(['#facc15', '#f97316', '#dc2626', '#ffffff', '#a855f7'], ['🌼', '🌸']),
    badge: 'Happy Onam', banner: 'Happy Onam! Celebrate with a grand Onam sadya',
    desc: 'Pookalam flower petals falling in yellow, orange and green.' },
  { key: 'bathukamma', name: 'Bathukamma', emoji: '💐', cat: 'Hindu', region: 'Telangana', date: { 2027: ['2027-09-29', '2027-10-07'] }, approx: true, rank: 3,
    colors: ['#831843', '#facc15', '#fdf2f8'], fx: FX.petals(['#ec4899', '#facc15', '#a855f7', '#f97316'], ['💐', '🌼']),
    badge: 'Happy Bathukamma', banner: 'Happy Bathukamma — the festival of flowers',
    desc: 'Flower stacks in pink, yellow and purple.' },

  /* ═══ October ═══ */
  { key: 'navratri', name: 'Navratri', emoji: '💃', cat: 'Hindu', region: 'Gujarat (Garba), All India', date: { 2027: ['2027-09-30', '2027-10-08'] }, lead: 5, rank: 2,
    colors: ['#86198f', '#f97316', '#fdf4ff'], fx: FX.confetti(['#f97316', '#ec4899', '#22c55e', '#facc15', '#a855f7', '#ef4444']),
    badge: 'Happy Navratri', banner: 'Happy Navratri! Dance through nine nights of garba',
    desc: 'Garba colours with falling petals in red and orange.' },
  { key: 'gandhi-jayanti', name: 'Gandhi Jayanti', emoji: '🕊️', cat: 'National', region: 'All India', fixed: ['10-02', '10-02'], lead: 1, rank: 1,
    colors: ['#334155', '#ff9933', '#fafaf9'], fx: FX.emoji('float', ['🕊️', 'star'], { colors: ['#ffffff'], size: [18, 28], count: 18 }),
    badge: 'Gandhi Jayanti', banner: 'Remembering Mahatma Gandhi on Gandhi Jayanti — truth and non-violence',
    desc: 'Simple khadi white with a calm saffron touch.' },
  { key: 'durga-puja', name: 'Durga Puja', emoji: '🪔', cat: 'Hindu', region: 'West Bengal, Assam, Odisha, Tripura, Bihar', date: { 2027: ['2027-10-04', '2027-10-09'] }, approx: true, lead: 4, rank: 2,
    colors: ['#991b1b', '#f59e0b', '#fff7ed'], fx: FX.emoji('fall', ['🌺', 'petal', 'petal', '🪔'], { colors: ['#dc2626', '#ffffff', '#f59e0b'] }),
    badge: 'Happy Durga Puja', banner: 'Happy Durga Puja! Celebrate with bhog and festive treats',
    desc: 'Bengali red and white with falling shiuli flowers.' },
  { key: 'dussehra', name: 'Dussehra / Vijayadashami', emoji: '🏹', cat: 'Hindu', region: 'All India (Mysuru, Kullu, Bastar)', date: { 2027: ['2027-10-09', '2027-10-09'] }, approx: true, rank: 2,
    colors: ['#9a3412', '#facc15', '#fff7ed'], fx: FX.fireworks(['#f97316', '#facc15', '#ef4444', '#ffffff']),
    badge: 'Happy Dussehra', banner: 'Happy Dussehra! The victory of good over evil',
    desc: 'Fireworks in saffron and gold.' },
  { key: 'karwa-chauth', name: 'Karwa Chauth', emoji: '🌕', cat: 'Hindu', region: 'Punjab, Haryana, Rajasthan, UP, Delhi', date: { 2027: ['2027-10-19', '2027-10-19'] }, approx: true, rank: 3,
    colors: ['#7f1d1d', '#fbbf24', '#fff1f2'], fx: FX.stars(['🌕']),
    badge: 'Happy Karwa Chauth', banner: 'Happy Karwa Chauth! Wishing you love and togetherness',
    desc: 'Moonlit night in red and gold.' },
  { key: 'dhanteras', name: 'Dhanteras', emoji: '🪙', cat: 'Hindu', region: 'All India', date: { 2027: ['2027-10-27', '2027-10-27'] }, approx: true, lead: 2, rank: 2,
    colors: ['#713f12', '#eab308', '#fffbeb'], fx: FX.stars(['🪙', '🪔']),
    badge: 'Happy Dhanteras', banner: 'Happy Dhanteras! Wishing you health and prosperity',
    desc: 'Golden coins falling on a gold and maroon theme.' },
  { key: 'diwali', name: 'Diwali', emoji: '🪔', cat: 'Hindu', region: 'All India', date: { 2027: ['2027-10-28', '2027-10-29'] }, lead: 0, rank: 2,
    colors: ['#4a1d0a', '#f59e0b', '#fffbeb'], fx: FX.diyas,
    badge: 'Happy Diwali', banner: 'Happy Diwali! Celebrate with lights, sweets and Wah Spices 🪔',
    desc: 'Glowing diyas rising up in maroon and gold.' },
  { key: 'gujarati-new-year', name: 'Gujarati New Year (Bestu Varas)', emoji: '🎇', cat: 'New Year', region: 'Gujarat', date: { 2027: ['2027-10-30', '2027-10-30'] }, approx: true, lead: 0, rank: 2,
    colors: ['#7c2d12', '#facc15', '#fff7ed'], fx: FX.fireworks(['#facc15', '#f97316', '#ffffff', '#ec4899', '#22c55e']),
    badge: 'Happy Gujarati New Year', banner: 'Happy Gujarati New Year! Wishing you a prosperous year ahead',
    desc: 'Fireworks and rangoli colours in red and gold.' },
  { key: 'bhai-dooj', name: 'Bhai Dooj', emoji: '🪔', cat: 'Hindu', region: 'All India', date: { 2027: ['2027-10-31', '2027-10-31'] }, approx: true, lead: 0, rank: 3,
    colors: ['#9f1239', '#fbbf24', '#fff1f2'], fx: FX.petals(['#f43f5e', '#fbbf24', '#fde68a'], ['🪔']),
    badge: 'Happy Bhai Dooj', banner: 'Happy Bhai Dooj! Celebrate with sweets and festive treats',
    desc: 'Warm saffron and pink with falling flowers.' },

  /* ═══ November ═══ */
  { key: 'chhath', name: 'Chhath Puja', emoji: '🌅', cat: 'Hindu', region: 'Bihar, Jharkhand, Eastern UP', date: { 2027: ['2027-11-02', '2027-11-05'] }, approx: true, lead: 2, rank: 3,
    colors: ['#9a3412', '#fbbf24', '#fff7ed'], fx: FX.diyas,
    badge: 'Happy Chhath Puja', banner: 'Happy Chhath Puja! Wishing you blessings of the Sun God',
    desc: 'Rising diyas at sunset in orange and gold.' },
  { key: 'wangala', name: 'Wangala', emoji: '🥁', cat: 'Tribal / North-East', region: 'Meghalaya, Assam (Garo)', date: { 2027: ['2027-11-10', '2027-11-12'] }, approx: true, rank: 3,
    colors: ['#7f1d1d', '#eab308', '#fefce8'], fx: FX.emoji('fall', ['🌾', 'leaf', '🪶'], { colors: ['#eab308', '#dc2626'] }),
    badge: 'Happy Wangala', banner: 'Happy Wangala — the Garo harvest festival',
    desc: 'Harvest colours with drums and festive red.' },
  { key: 'pushkar-mela', name: 'Pushkar Mela', emoji: '🐪', cat: 'Hindu', region: 'Rajasthan', date: { 2027: ['2027-11-07', '2027-11-14'] }, approx: true, rank: 3,
    colors: ['#9a3412', '#f59e0b', '#fffbeb'], fx: FX.emoji('rise', ['🪔', 'star', 'star'], { colors: ['#fde68a'], glow: true }),
    badge: 'Happy Pushkar Mela', banner: 'Happy Pushkar Mela! Celebrate the colours of Rajasthan',
    desc: 'Desert colours in pink and orange.' },
  { key: 'gurpurab', name: 'Guru Nanak Jayanti (Gurpurab)', emoji: '🙏', cat: 'Sikh', region: 'Punjab, All India', date: { 2027: ['2027-11-14', '2027-11-14'] }, lead: 2, rank: 2,
    colors: ['#1e3a8a', '#f59e0b', '#fffbeb'], fx: FX.diyas,
    badge: 'Happy Gurpurab', banner: 'Happy Gurpurab! Wishing you peace and blessings 🙏',
    desc: 'Rising lamps in saffron and blue.' },
  { key: 'dev-deepawali', name: 'Dev Deepawali / Kartik Purnima', emoji: '🪔', cat: 'Hindu', region: 'Uttar Pradesh (Varanasi), Odisha (Boita Bandana)', date: { 2027: ['2027-11-14', '2027-11-14'] }, approx: true, rank: 3,
    colors: ['#172554', '#fbbf24', '#f8fafc'], fx: FX.diyas,
    badge: 'Happy Dev Deepawali', banner: 'Happy Dev Deepawali! The festival of lights on the ghats',
    desc: 'Glowing lamps rising over a deep blue night.' },
  { key: 'sangai', name: 'Sangai Festival', emoji: '🦌', cat: 'Tribal / North-East', region: 'Manipur', fixed: ['11-21', '11-30'], rank: 3,
    colors: ['#14532d', '#ec4899', '#f0fdf4'], fx: FX.petals(['#ec4899', '#f9a8d4', '#ffffff'], ['🌸']),
    badge: 'Happy Sangai Festival', banner: 'Happy Sangai Festival! Celebrate the culture of Manipur',
    desc: 'Manipuri colours with falling flowers.' },

  /* ═══ December ═══ */
  { key: 'hornbill', name: 'Hornbill Festival', emoji: '🪶', cat: 'Tribal / North-East', region: 'Nagaland', fixed: ['12-01', '12-10'], rank: 3,
    colors: ['#18181b', '#dc2626', '#fafaf9'], fx: FX.emoji('fall', ['🪶', 'leaf', 'confetti'], { colors: ['#dc2626', '#facc15', '#ffffff'] }),
    badge: 'Happy Hornbill Festival', banner: 'Happy Hornbill Festival! Celebrate the spirit of Nagaland',
    desc: 'Naga tribal colours in red and black.' },
  { key: 'karthigai-deepam', name: 'Karthigai Deepam', emoji: '🪔', cat: 'Hindu', region: 'Tamil Nadu, Kerala', date: { 2027: ['2027-12-12', '2027-12-12'] }, approx: true, rank: 3,
    colors: ['#4a1d0a', '#fbbf24', '#fffbeb'], fx: FX.diyas,
    badge: 'Happy Karthigai Deepam', banner: 'Happy Karthigai Deepam! May the lamps light up your home',
    desc: 'Rows of glowing lamps in maroon and gold.' },
  { key: 'christmas', name: 'Christmas', emoji: '🎄', cat: 'Christian', region: 'All India (Goa, Kerala, North-East)', fixed: ['12-24', '12-25'], lead: 5, rank: 2,
    colors: ['#7f1d1d', '#16a34a', '#fffaf5'], fx: FX.snow,
    badge: 'Merry Christmas', banner: 'Merry Christmas! Celebrate with plum cake and festive flavours 🎄',
    desc: 'Falling snow in red and green.' },
];

export const FESTIVALS = RAW.map((f) => ({ ready: true, lead: 3, after: 0, ...f, palette: makePalette(f.colors), swatch: f.colors }));

export const CATEGORIES = [...new Set(FESTIVALS.map((f) => f.cat))];
export const festivalByKey = (key) => FESTIVALS.find((f) => f.key === key) || null;

/* ── dates ── */
const pad = (n) => String(n).padStart(2, '0');
const toYmd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const isYmd = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

/** The festival's [from, to] (local Dates) in a given year, honouring an admin date override. null when unknown. */
export function occurrence(f, year, override = {}) {
  if (isYmd(override.from) && Number(override.from.slice(0, 4)) === year) {
    return [parse(override.from), parse(isYmd(override.to) ? override.to : override.from)];
  }
  if (f.fixed) return [parse(`${year}-${f.fixed[0]}`), parse(`${year}-${f.fixed[1]}`)];
  const d = f.date?.[year];
  return d ? [parse(d[0]), parse(d[1])] : null;
}

/** Next (or current) occurrence on/after today → { from, to, ongoing } or null. */
export function nextOccurrence(f, now = new Date(), override = {}) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    const o = occurrence(f, y, override);
    if (o && o[1] >= today) return { from: o[0], to: o[1], ongoing: o[0] <= today };
  }
  return null;
}

export const fmtDate = (d) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const ymd = toYmd;

/** The year a New-Year-style countdown is heading to (Dec → next year, otherwise this year). */
export const targetYear = (now = new Date()) => (now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear());
export const fillYear = (text, now = new Date()) => String(text || '').replace(/\{\{\s*year\s*\}\}/g, String(targetYear(now)));

/** Midnight IST (UTC+5:30) at the start of a local calendar date. */
export const istMidnight = (d) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0) - 330 * 60 * 1000);
export const newYearMoment = (now = new Date()) => new Date(Date.UTC(targetYear(now) - 1, 11, 31, 18, 30, 0));

/** Is `now` inside the festival's auto window (lead days before → after days past)? → { ongoing } or null */
function autoHit(f, now, override) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const y of [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]) {
    const o = occurrence(f, y, override);
    if (!o) continue;
    const start = addDays(o[0], -(f.lead ?? 3));
    const end = addDays(o[1], f.after ?? 0);
    if (today >= start && today <= end) return { ongoing: today >= o[0] && today <= o[1] };
  }
  return null;
}

/**
 * Which festival should the site show right now? → { festival, colors, effects, banner, extra, preview? } or null.
 * `preview` (from ?festival=key) wins over the saved setting so the admin can look before switching on.
 */
export function resolveFestival(cfg, preview, now = new Date()) {
  const c = cfg && typeof cfg === 'object' ? cfg : {};
  const opts = { colors: c.colors !== false, effects: c.effects !== false, banner: c.banner !== false };
  const extraOf = (f) => c.festivals?.[f.key] || {};
  if (preview === 'off') return null;
  if (preview) {
    const f = festivalByKey(preview);
    return f ? { festival: f, ...opts, extra: extraOf(f), preview: true } : null;
  }
  if (c.mode === 'manual') {
    const f = festivalByKey(c.active);
    if (!f) return null;
    const today = toYmd(now);
    if ((isYmd(c.startDate) && today < c.startDate) || (isYmd(c.endDate) && today > c.endDate)) return null;
    return { festival: f, ...opts, extra: extraOf(f) };
  }
  if (c.mode === 'auto') {
    const hits = FESTIVALS
      .filter((f) => extraOf(f).auto !== false)
      .map((f) => ({ f, hit: autoHit(f, now, extraOf(f)) }))
      .filter((x) => x.hit)
      // the festival happening today beats one that's only in its lead-up; then national > pan-India > regional
      .sort((a, b) => (b.hit.ongoing - a.hit.ongoing) || (a.f.rank - b.f.rank));
    const f = hits[0]?.f;
    return f ? { festival: f, ...opts, extra: extraOf(f) } : null;
  }
  return null;
}
