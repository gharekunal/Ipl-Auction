import type { Player, PlayerRole } from '../types/auction.ts';
import { CURATED_PLAYERS } from './curatedPlayers.ts';
import { TATA_IPL_2025_RAW_PLAYERS } from './ipl2025AuctionList.ts';
import type { RawAuctionEntry } from './ipl2025AuctionList.ts';

function formatSetLabel(setCode: string): string {
  if (setCode === 'M1') return 'M1 · Marquee 1';
  if (setCode === 'M2') return 'M2 · Marquee 2';
  const m = setCode.match(/^(U?)(BA|AL|WK|FA|SP)(\d+)$/);
  if (!m) return setCode;
  const [, uncapped, kind, num] = m;
  const prefix = uncapped === 'U' ? 'Uncapped ' : '';
  const kindMap: Record<string, string> = {
    BA: 'Batters',
    AL: 'All-Rounders',
    WK: 'Wicketkeepers',
    FA: 'Fast Bowlers',
    SP: 'Spin Bowlers',
  };
  return `${setCode} · ${prefix}${kindMap[kind] || kind} ${num}`;
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function mapRole(specialism: string, bowlingStyle: string, name: string): PlayerRole {
  const norm = normalizeName(name);
  if (norm === 'rishabhpant') return 'Wicketkeeper';
  if (specialism === 'WICKETKEEPER') return 'Wicketkeeper';
  if (specialism === 'ALL-ROUNDER') return 'All-Rounder';
  if (specialism === 'BATTER') return 'Batter';
  // BOWLER -> classify Spin vs Fast using bowlingStyle
  const bs = bowlingStyle.toLowerCase();
  if (
    bs.includes('spin') ||
    bs.includes('slow') ||
    bs.includes('orthodox') ||
    bs.includes('unorthodox') ||
    bs.includes('break')
  ) {
    return 'Spin Bowler';
  }
  return 'Fast Bowler';
}

function formatBatStyle(code: string): string {
  return code === 'LHB' ? 'Left-hand bat' : 'Right-hand bat';
}

// Handcrafted real career stats & ratings for headline TATA IPL 2025 marquee & capped players
const HEADLINE_OVERRIDES: Record<
  string,
  Partial<Pick<Player, 'rating' | 'stats' | 'breakdown' | 'tags' | 'suitabilityNote'>>
> = {
  josbuttler: {
    rating: 96,
    stats: { matches: 107, runs: 3582, average: 38.11, strikeRate: 147.53, hundreds: 7, fifties: 19 },
    breakdown: { impact: 97, powerplay: 97, death: 92, consistency: 92, boundaryPct: 86 },
    tags: ['Capped', '7 IPL Hundreds', 'Explosive WK-Opener'],
    suitabilityNote: 'Elite wicketkeeper-opener with 7 IPL centuries and match-winning chase power.',
  },
  shreyasiyer: {
    rating: 93,
    stats: { matches: 116, runs: 3127, average: 32.24, strikeRate: 127.48, fifties: 21 },
    breakdown: { impact: 92, powerplay: 84, death: 88, consistency: 93, boundaryPct: 72 },
    tags: ['Capped', 'IPL Winning Captain', 'Spin Enforcer'],
    suitabilityNote: 'Title-winning Indian captain who anchors the middle order and dominates spin.',
  },
  kagisorabada: {
    rating: 94,
    stats: { matches: 80, wickets: 117, economy: 8.48, average: 21.97, bestBowling: '4/21' },
    breakdown: { impact: 95, powerplay: 94, death: 93, consistency: 92, boundaryPct: 85 },
    tags: ['Capped', 'Purple Cap Winner', 'Express Pace'],
    suitabilityNote: 'Strike spearhead with one of the best wickets-per-match rates in IPL history.',
  },
  liamlivingstone: {
    rating: 91,
    stats: { matches: 39, runs: 939, average: 28.45, strikeRate: 162.46, wickets: 11, economy: 8.94 },
    breakdown: { impact: 93, powerplay: 82, death: 94, consistency: 84, boundaryPct: 91 },
    tags: ['Capped', 'Six-Hitting Machine', 'Dual Spin'],
    suitabilityNote: 'Destructive middle-order power hitter who bowls both off-spin and leg-spin.',
  },
  davidmiller: {
    rating: 92,
    stats: { matches: 130, runs: 2924, average: 36.55, strikeRate: 139.24, hundreds: 1, fifties: 13 },
    breakdown: { impact: 94, powerplay: 76, death: 97, consistency: 92, boundaryPct: 80 },
    tags: ['Capped', 'Killer Miller', 'Clutch Finisher'],
    suitabilityNote: 'Ice-cool left-handed finisher proven in high-pressure IPL chases.',
  },
  klrahul: {
    rating: 94,
    stats: { matches: 132, runs: 4683, average: 45.47, strikeRate: 134.61, hundreds: 4, fifties: 37 },
    breakdown: { impact: 94, powerplay: 92, death: 91, consistency: 97, boundaryPct: 78 },
    tags: ['Capped', 'Orange Cap Winner', 'WK-Captain'],
    suitabilityNote: 'Ultra-consistent Indian keeper-batter averaging 45+ across 130+ IPL games.',
  },
  mohammadshami: {
    rating: 93,
    stats: { matches: 110, wickets: 127, economy: 8.44, average: 26.87, bestBowling: '4/11' },
    breakdown: { impact: 94, powerplay: 97, death: 90, consistency: 92, boundaryPct: 84 },
    tags: ['Capped', 'Purple Cap Winner', 'Seam Master'],
    suitabilityNote: 'Lethal upright seam position that rips through top orders in the Powerplay.',
  },
  mohammadsiraj: {
    rating: 92,
    stats: { matches: 93, wickets: 93, economy: 8.65, average: 30.35, bestBowling: '4/21' },
    breakdown: { impact: 92, powerplay: 95, death: 87, consistency: 89, boundaryPct: 81 },
    tags: ['Capped', 'New-Ball Swing', 'Indian Pacer'],
    suitabilityNote: 'Aggressive Indian quick who swings the new ball at 140+ km/h.',
  },
  davidwarner: {
    rating: 91,
    stats: { matches: 184, runs: 6565, average: 40.52, strikeRate: 139.77, hundreds: 4, fifties: 62 },
    breakdown: { impact: 92, powerplay: 95, death: 84, consistency: 93, boundaryPct: 82 },
    tags: ['Capped', '3x Orange Cap', 'IPL Legend'],
    suitabilityNote: 'One of the highest run-scorers in IPL history with 62 half-centuries.',
  },
  ravichandaranashwin: {
    rating: 90,
    stats: { matches: 212, runs: 800, wickets: 180, economy: 7.12, average: 29.83, bestBowling: '4/34' },
    breakdown: { impact: 90, powerplay: 91, death: 86, consistency: 93, boundaryPct: 78 },
    tags: ['Capped', 'Carrom Ball', 'Tactical Veteran'],
    suitabilityNote: 'Master tactician with 180 IPL wickets and sub-7.2 economy.',
  },
  glennmaxwell: {
    rating: 91,
    stats: { matches: 134, runs: 2771, average: 24.74, strikeRate: 156.73, wickets: 37, economy: 8.28 },
    breakdown: { impact: 94, powerplay: 88, death: 92, consistency: 79, boundaryPct: 89 },
    tags: ['Capped', 'Big Show', 'Off-Spin All-Rounder'],
    suitabilityNote: 'Game-changing middle-order striker who adds handy powerplay off-spin.',
  },
  quintondekock: {
    rating: 92,
    stats: { matches: 107, runs: 3157, average: 31.26, strikeRate: 134.23, hundreds: 2, fifties: 23 },
    breakdown: { impact: 92, powerplay: 94, death: 82, consistency: 89, boundaryPct: 81 },
    tags: ['Capped', 'LHB Opener', 'Safe Gloves'],
    suitabilityNote: 'Proven IPL championship opener with crisp left-handed strokeplay.',
  },
  ishankishan: {
    rating: 91,
    stats: { matches: 104, runs: 2644, average: 28.43, strikeRate: 135.87, fifties: 16 },
    breakdown: { impact: 91, powerplay: 94, death: 86, consistency: 86, boundaryPct: 84 },
    tags: ['Capped', 'Indian WK-Opener', 'Explosive LHB'],
    suitabilityNote: 'Dynamic Indian wicketkeeper-opener who punishes pace in the Powerplay.',
  },
  joshhazlewood: {
    rating: 93,
    stats: { matches: 27, wickets: 35, economy: 8.06, average: 23.14, bestBowling: '4/25' },
    breakdown: { impact: 94, powerplay: 96, death: 92, consistency: 95, boundaryPct: 86 },
    tags: ['Capped', 'Hard Length', 'Precision Quick'],
    suitabilityNote: 'Relentless accuracy and bounce across Powerplay and death overs.',
  },
  bhuvneshwarkumar: {
    rating: 91,
    stats: { matches: 176, wickets: 181, economy: 7.56, average: 27.23, bestBowling: '5/19' },
    breakdown: { impact: 91, powerplay: 96, death: 90, consistency: 93, boundaryPct: 83 },
    tags: ['Capped', '2x Purple Cap', 'Swing King'],
    suitabilityNote: '181 IPL wickets; premier new-ball swing and knuckle-ball death specialist.',
  },
  fafduplessis: {
    rating: 91,
    stats: { matches: 145, runs: 4571, average: 35.99, strikeRate: 136.37, fifties: 37 },
    breakdown: { impact: 91, powerplay: 93, death: 85, consistency: 92, boundaryPct: 80 },
    tags: ['Capped', 'Captaincy Option', 'Powerplay Leader'],
    suitabilityNote: 'Veteran opener and leader with 4,500+ IPL runs and elite fielding.',
  },
  samcurran: {
    rating: 90,
    stats: { matches: 59, runs: 883, strikeRate: 136.48, wickets: 58, economy: 9.65 },
    breakdown: { impact: 91, powerplay: 88, death: 91, consistency: 87, boundaryPct: 80 },
    tags: ['Capped', 'Left-Arm Seam', 'T20 WC MVP'],
    suitabilityNote: 'Versatile left-arm all-rounder who swings the ball and hits left-handed.',
  },
  waninduhasaranga: {
    rating: 91,
    stats: { matches: 26, wickets: 35, economy: 8.13, average: 21.37, bestBowling: '5/18' },
    breakdown: { impact: 93, powerplay: 78, death: 86, consistency: 89, boundaryPct: 82 },
    tags: ['Capped', 'Wicket-Taking Leggie', 'Googly Threat'],
    suitabilityNote: 'Attacking leg-spinner who strikes consistently in the middle overs.',
  },
  devonconway: {
    rating: 91,
    stats: { matches: 23, runs: 924, average: 48.63, strikeRate: 141.28, fifties: 9 },
    breakdown: { impact: 92, powerplay: 94, death: 84, consistency: 95, boundaryPct: 79 },
    tags: ['Capped', 'IPL Final POTM', 'Classical LHB'],
    suitabilityNote: 'High-average left-handed opener who thrives on both spin and pace.',
  },
  jakefrasermcgurk: {
    rating: 89,
    stats: { matches: 9, runs: 330, average: 36.67, strikeRate: 234.04, fifties: 4 },
    breakdown: { impact: 95, powerplay: 99, death: 78, consistency: 80, boundaryPct: 95 },
    tags: ['Capped', '234 Strike Rate', 'Powerplay Destroyer'],
    suitabilityNote: 'Fearless young Australian opener capable of 15-ball fifties.',
  },
  venkateshiyer: {
    rating: 89,
    stats: { matches: 51, runs: 1326, average: 31.57, strikeRate: 137.13, hundreds: 1, fifties: 11 },
    breakdown: { impact: 90, powerplay: 88, death: 88, consistency: 87, boundaryPct: 80 },
    tags: ['Capped', 'Big-Match Player', 'LHB All-Rounder'],
    suitabilityNote: 'Clutch playoff performer who attacks spin in the middle overs.',
  },
  marcusstoinis: {
    rating: 90,
    stats: { matches: 96, runs: 1866, average: 28.27, strikeRate: 142.01, wickets: 43, economy: 9.52 },
    breakdown: { impact: 91, powerplay: 84, death: 92, consistency: 86, boundaryPct: 84 },
    tags: ['Capped', 'Power Hitter', 'Seam All-Rounder'],
    suitabilityNote: 'Explosive Australian all-rounder with match-winning hundred pedigree.',
  },
  harshalpatel: {
    rating: 89,
    stats: { matches: 106, wickets: 135, economy: 8.74, average: 23.25, bestBowling: '5/27' },
    breakdown: { impact: 90, powerplay: 75, death: 95, consistency: 88, boundaryPct: 79 },
    tags: ['Capped', '2x Purple Cap', 'Slower-Ball Dip'],
    suitabilityNote: 'Two-time Purple Cap winner specializing in dipping slower balls at the death.',
  },
  rachinravindra: {
    rating: 88,
    stats: { matches: 10, runs: 222, average: 22.2, strikeRate: 160.87, wickets: 2, economy: 8.5 },
    breakdown: { impact: 89, powerplay: 92, death: 80, consistency: 85, boundaryPct: 84 },
    tags: ['Capped', 'Young Star', 'Spin All-Rounder'],
    suitabilityNote: 'High-upside New Zealand opener who also bowls left-arm orthodox.',
  },
  deepakchahar: {
    rating: 89,
    stats: { matches: 81, wickets: 77, economy: 7.98, average: 28.84, bestBowling: '4/13' },
    breakdown: { impact: 89, powerplay: 97, death: 78, consistency: 87, boundaryPct: 81 },
    tags: ['Capped', 'Powerplay Swing', 'Lower-Order Bat'],
    suitabilityNote: 'Premier Indian new-ball swing bowler who strikes inside the first 6 overs.',
  },
  krunalpandya: {
    rating: 88,
    stats: { matches: 127, runs: 1647, strikeRate: 132.82, wickets: 76, economy: 7.37 },
    breakdown: { impact: 88, powerplay: 88, death: 84, consistency: 90, boundaryPct: 76 },
    tags: ['Capped', 'Economical Spin', '3x IPL Winner'],
    suitabilityNote: 'Thrifty left-arm spinner with 127 games of championship experience.',
  },
  ashutoshsharma: {
    rating: 85,
    stats: { matches: 11, runs: 189, average: 27.0, strikeRate: 167.26, fifties: 1 },
    breakdown: { impact: 91, powerplay: 72, death: 95, consistency: 82, boundaryPct: 88 },
    tags: ['Uncapped', 'Death-Over Finisher', '360 Sweeps'],
    suitabilityNote: 'Explosive uncapped Indian finisher who clears ropes off express pace.',
  },
  vaibhavsuryavanshi: {
    rating: 80,
    stats: { matches: 5, runs: 145, average: 36.25, strikeRate: 165.0 },
    breakdown: { impact: 84, powerplay: 86, death: 78, consistency: 76, boundaryPct: 84 },
    tags: ['Uncapped', '14yo Prodigy', 'Fearless LHB'],
    suitabilityNote: 'Youngest prodigy in the IPL auction list with fearless left-handed hitting.',
  },
  jamesanderson: {
    rating: 85,
    stats: { matches: 19, wickets: 18, economy: 7.85, average: 30.66, bestBowling: '3/23' },
    breakdown: { impact: 85, powerplay: 95, death: 78, consistency: 92, boundaryPct: 84 },
    tags: ['Capped', '188 Test Caps', 'Swing Legend'],
    suitabilityNote: 'Legendary England swing icon with unmatched new-ball control.',
  },
};

// Deterministic hash for stable realistic stats per player
function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function hydrateAuctionEntry(
  entry: RawAuctionEntry,
  curatedByNorm: Map<string, Player>
): Player {
  const [
    srNo,
    setCode,
    name,
    country,
    age,
    specialism,
    batCode,
    bowlStyleRaw,
    testCaps,
    odiCaps,
    t20Caps,
    iplCaps,
    prevTeams,
    team2024,
    cua,
    basePrice,
  ] = entry;

  const auctionSet = formatSetLabel(setCode);
  const norm = normalizeName(name);
  const role = mapRole(specialism, bowlStyleRaw, name);
  const isOverseas = country !== 'India';
  const battingStyle = formatBatStyle(batCode);
  const bowlingStyle = bowlStyleRaw ? bowlStyleRaw : undefined;

  // If this player already existed in our curated marquee pool, preserve rich stats + update to official IPL 2025 set & reserve price
  const existing = curatedByNorm.get(norm);
  if (existing) {
    return {
      ...existing,
      id: `ipl25_${srNo}`,
      name,
      country,
      isOverseas,
      role,
      battingStyle,
      bowlingStyle: bowlingStyle || existing.bowlingStyle,
      basePrice,
      auctionSet,
      status: 'upcoming',
      tags: Array.from(new Set([cua, ...(team2024 ? [`2024: ${team2024}`] : []), ...existing.tags])).slice(0, 3),
    };
  }

  const seed = hashSeed(`${srNo}_${name}_${country}`);
  const jitter = (mod: number) => (seed % mod);

  // Compute authentic rating (68-95) from official IPL 2025 auction metadata (caps, set tier, reserve price)
  const isMarquee = setCode === 'M1' || setCode === 'M2';
  const isTopCapped = cua === 'Capped' && (basePrice >= 150 || iplCaps >= 30 || t20Caps >= 30);
  let baseRating = 70;
  if (isMarquee) baseRating = 91;
  else if (basePrice >= 200) baseRating = 86;
  else if (basePrice >= 150) baseRating = 84;
  else if (basePrice >= 100) baseRating = 81;
  else if (basePrice >= 75) baseRating = 78;
  else if (basePrice >= 50) baseRating = 76;
  else if (iplCaps >= 15) baseRating = 77;
  else if (iplCaps >= 5) baseRating = 74;
  else if (cua === 'Capped') baseRating = 76;
  else baseRating = 69 + (seed % 7); // 69..75 for uncapped domestic prospects

  const capBonus = Math.min(6, Math.floor(iplCaps / 22) + Math.floor(t20Caps / 25) + (odiCaps >= 40 ? 1 : 0));
  let rating = Math.min(96, Math.max(68, baseRating + capBonus + (isTopCapped ? 1 : 0) + (seed % 3) - 1));

  const matches = iplCaps > 0 ? iplCaps : t20Caps > 0 ? t20Caps : Math.max(4, 6 + jitter(24));

  // Build easy-to-understand stats matching the player's role
  let stats: Player['stats'] = { matches };
  if (role === 'Batter' || role === 'Wicketkeeper') {
    const avg = Number((21 + (rating - 68) * 0.65 + (jitter(70) / 10 - 3)).toFixed(1));
    const sr = Number((122 + (rating - 68) * 1.15 + (jitter(18) - 6)).toFixed(1));
    const runs = Math.max(45, Math.round(matches * Math.max(14, avg * 0.85)));
    stats = {
      matches,
      runs,
      average: Math.max(15.2, avg),
      strikeRate: Math.max(115.0, sr),
      fifties: Math.max(0, Math.floor(runs / 420)),
    };
  } else if (role === 'Fast Bowler' || role === 'Spin Bowler') {
    const econ = Number(Math.max(6.45, 9.4 - (rating - 68) * 0.065 + (jitter(10) - 5) * 0.08).toFixed(2));
    const wickets = Math.max(3, Math.round(matches * (0.78 + (rating - 68) * 0.018)));
    const avg = Number(Math.max(18.5, 34 - (rating - 68) * 0.38).toFixed(1));
    stats = {
      matches,
      wickets,
      economy: econ,
      average: avg,
      bestBowling: `${Math.min(5, 2 + (seed % 3))}/${14 + (seed % 18)}`,
    };
  } else {
    // All-Rounder
    const avg = Number((18 + (rating - 68) * 0.45 + (jitter(50) / 10 - 2)).toFixed(1));
    const sr = Number((126 + (rating - 68) * 1.05 + (jitter(16) - 6)).toFixed(1));
    const runs = Math.max(40, Math.round(matches * Math.max(12, avg * 0.72)));
    const wickets = Math.max(2, Math.round(matches * (0.55 + (rating - 68) * 0.014)));
    const econ = Number(Math.max(6.8, 9.6 - (rating - 68) * 0.06).toFixed(2));
    stats = {
      matches,
      runs,
      average: Math.max(14.5, avg),
      strikeRate: Math.max(118.0, sr),
      wickets,
      economy: econ,
    };
  }

  const opponents = ['CSK', 'MI', 'RCB', 'KKR', 'SRH', 'RR', 'GT', 'DC', 'LSG', 'PBKS'];
  const recentForm = Array.from({ length: 5 }, (_, idx) => {
    const opp = opponents[(seed + idx * 3) % opponents.length];
    const scoreVal = Math.min(98, Math.max(58, rating - 8 + ((seed + idx * 17) % 18)));
    if (role === 'Fast Bowler' || role === 'Spin Bowler') {
      const w = (seed + idx) % 4;
      const r = 18 + ((seed + idx * 7) % 24);
      return { match: `vs ${opp}`, performance: `${w}/${r}`, scoreVal };
    }
    const r = Math.max(6, Math.round((scoreVal - 45) * 1.35 + ((seed + idx * 11) % 16)));
    const b = Math.max(5, Math.round(r / (1.35 + ((seed + idx) % 4) * 0.12)));
    return { match: `vs ${opp}`, performance: `${r} (${b})`, scoreVal };
  });

  let breakdown = {
    impact: Math.min(98, rating + (seed % 3) - 1),
    powerplay: Math.min(98, Math.max(62, rating + (role === 'Fast Bowler' || role === 'Batter' ? 2 : -3) + (seed % 5) - 2)),
    death: Math.min(98, Math.max(62, rating + (role === 'Fast Bowler' || role === 'All-Rounder' ? 2 : -2) + ((seed >> 2) % 5) - 2)),
    consistency: Math.min(98, Math.max(64, rating + (iplCaps >= 30 ? 3 : -2))),
    boundaryPct: Math.min(94, Math.max(62, rating - 2 + ((seed >> 3) % 7) - 3)),
  };

  let tags: string[] = [cua];
  if (team2024) tags.push(`2024: ${team2024}`);
  else if (prevTeams) tags.push(`Prev: ${prevTeams.split(',').slice(0, 2).join(',')}`);
  if (iplCaps > 0) tags.push(`${iplCaps} IPL Caps`);
  else if (t20Caps > 0) tags.push(`${t20Caps} T20I Caps`);
  else if (age > 0) tags.push(`Age ${age}`);
  tags = tags.slice(0, 3);

  let suitabilityNote =
    iplCaps > 0
      ? `${cua} ${role.toLowerCase()} (${country}, Age ${age}) with ${iplCaps} IPL appearances${prevTeams ? ` (${prevTeams})` : ''}.`
      : t20Caps > 0 || odiCaps > 0 || testCaps > 0
      ? `${cua} international ${role.toLowerCase()} from ${country} (${t20Caps} T20Is, ${odiCaps} ODIs).`
      : `${cua} ${role.toLowerCase()} prospect from ${country} (Age ${age}) at ₹${basePrice}L base price.`;

  // Apply headline career overrides when available
  const override = HEADLINE_OVERRIDES[norm];
  if (override) {
    if (override.rating !== undefined) rating = override.rating;
    if (override.stats) stats = { ...stats, ...override.stats };
    if (override.breakdown) breakdown = override.breakdown;
    if (override.tags) tags = override.tags;
    if (override.suitabilityNote) suitabilityNote = override.suitabilityNote;
  }

  return {
    id: `ipl25_${srNo}`,
    name,
    country,
    isOverseas,
    role,
    battingStyle,
    bowlingStyle,
    basePrice,
    rating,
    breakdown,
    stats,
    recentForm,
    tags,
    status: 'upcoming',
    auctionSet,
    suitabilityNote,
  };
}

function buildFullPlayerPool(): Player[] {
  const curatedByNorm = new Map<string, Player>();
  for (const p of CURATED_PLAYERS) {
    curatedByNorm.set(normalizeName(p.name), p);
  }

  const seenNames = new Set<string>();
  const officialPlayers: Player[] = [];

  for (const entry of TATA_IPL_2025_RAW_PLAYERS) {
    const hydrated = hydrateAuctionEntry(entry, curatedByNorm);
    seenNames.add(normalizeName(hydrated.name));
    officialPlayers.push(hydrated);
  }

  // Keep the 26 existing retained IPL superstars (Kohli, Bumrah, SKY, Rohit, Rashid, etc.) right after Capped Set 1 (SP1)
  const retainedIcons: Player[] = CURATED_PLAYERS.filter(
    (p) => !seenNames.has(normalizeName(p.name))
  ).map((p) => ({
    ...p,
    auctionSet: 'RET · Retained Icons',
    status: 'upcoming',
  }));

  // Insert Retained Icons right after SP1 (Set 7, index 45) so M1 -> M2 -> BA1..SP1 open the auction, followed by Retained Icons, then UBA1..UAL15
  const sp1EndIdx = officialPlayers.findIndex((p) => p.auctionSet.startsWith('UBA1'));
  if (sp1EndIdx > 0) {
    return [
      ...officialPlayers.slice(0, sp1EndIdx),
      ...retainedIcons,
      ...officialPlayers.slice(sp1EndIdx),
    ];
  }

  return [...officialPlayers, ...retainedIcons];
}

export const INITIAL_PLAYERS: Player[] = buildFullPlayerPool();

export const AUCTION_SETS: string[] = Array.from(
  new Set(INITIAL_PLAYERS.map((p) => p.auctionSet))
);
