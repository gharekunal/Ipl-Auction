import type { BestXIResult, PitchCondition, Player, SquadAdvisorRecommendation, Team } from '../types/auction.ts';

export function calculateBestXI(team: Team, pitch: PitchCondition = 'flat'): BestXIResult {
  const squad = [...team.playersBought];
  
  // If squad is empty or small, construct a projection
  if (squad.length === 0) {
    return {
      teamId: team.id,
      pitchType: pitch,
      playingXI: [],
      impactPlayer: null,
      bench: [],
      ratings: {
        overall: 0,
        battingDepth: 0,
        bowlingVariety: 0,
        deathOvers: 0,
        powerplay: 0,
      },
      squadSummary: {
        totalPlayers: 0,
        overseasInXI: 0,
        totalOverseas: 0,
        wicketKeepers: 0,
        pureBatters: 0,
        allRounders: 0,
        paceBowlers: 0,
        spinBowlers: 0,
      },
      strengths: ['Squad not yet assembled. Ready to bid at the auction!'],
      gaps: ['Requires full squad recruitment (minimum 18 players).'],
    };
  }

  // Pitch modifier weights
  const getPitchAdjustedRating = (p: Player): number => {
    let score = p.rating;
    if (pitch === 'spin') {
      if (p.role === 'Spin Bowler') score += 4;
      if (p.tags.some(t => t.toLowerCase().includes('spin'))) score += 3;
      if (p.role === 'Fast Bowler' && !p.tags.some(t => t.includes('Yorker') || t.includes('Knuckle'))) score -= 2;
    } else if (pitch === 'green') {
      if (p.role === 'Fast Bowler') score += 4;
      if (p.battingStyle.includes('Left') && p.role === 'Fast Bowler') score += 2;
      if (p.role === 'Spin Bowler') score -= 2;
    } else if (pitch === 'flat') {
      if (p.breakdown.death > 90) score += 3;
      if (p.breakdown.boundaryPct > 80) score += 3;
      if (p.stats.strikeRate && p.stats.strikeRate > 160) score += 4;
    }
    return Math.min(99, Math.max(70, score));
  };

  // Sort squad by pitch-adjusted rating
  const sorted = [...squad].sort((a, b) => getPitchAdjustedRating(b) - getPitchAdjustedRating(a));

  const chosenXI: Player[] = [];
  let overseasCount = 0;

  // 1. Pick best Wicketkeeper first
  const wks = sorted.filter(p => p.role === 'Wicketkeeper');
  if (wks.length > 0) {
    // Pick highest rated keeper
    const bestWk = wks[0];
    chosenXI.push(bestWk);
    if (bestWk.isOverseas) overseasCount++;
  }

  // Helper to add player respecting overseas limit (max 4 in playing XI)
  const tryAdd = (p: Player): boolean => {
    if (chosenXI.some(x => x.id === p.id)) return false;
    if (p.isOverseas && overseasCount >= 4) return false;
    chosenXI.push(p);
    if (p.isOverseas) overseasCount++;
    return true;
  };

  // 2. Ensure minimum 3 frontline bowlers (at least 1 pacer, 1 spinner)
  const pacers = sorted.filter(p => p.role === 'Fast Bowler');
  const spinners = sorted.filter(p => p.role === 'Spin Bowler');

  // Add top pacer
  for (const p of pacers) {
    if (tryAdd(p)) break;
  }
  // Add top spinner
  for (const s of spinners) {
    if (tryAdd(s)) break;
  }

  // 3. Ensure All-Rounder presence
  const allRounders = sorted.filter(p => p.role === 'All-Rounder');
  for (const ar of allRounders) {
    if (tryAdd(ar)) break;
  }

  // 4. Fill remaining slots up to 11 with the highest available ratings respecting overseas limit
  for (const player of sorted) {
    if (chosenXI.length >= 11) break;
    tryAdd(player);
  }

  // If still under 11 due to overseas restriction, fill with Indian players
  if (chosenXI.length < 11) {
    for (const player of sorted) {
      if (chosenXI.length >= 11) break;
      if (!player.isOverseas && !chosenXI.some(x => x.id === player.id)) {
        chosenXI.push(player);
      }
    }
  }

  // 5. Select Impact Player from remaining bench
  const bench = squad.filter(p => !chosenXI.some(x => x.id === p.id));
  let impactPlayer: Player | null = null;
  if (bench.length > 0) {
    // Find highest rated bench player
    impactPlayer = bench[0];
  }

  // Calculate Sub-Ratings
  const avgRating = chosenXI.reduce((acc, p) => acc + getPitchAdjustedRating(p), 0) / Math.max(1, chosenXI.length);

  // Batting Depth: count how many players have batting Strike Rate > 130 or average > 25
  const capableBatters = chosenXI.filter(p => p.role === 'Batter' || p.role === 'Wicketkeeper' || p.role === 'All-Rounder');
  const battingDepthScore = Math.min(99, Math.round(
    (capableBatters.reduce((acc, p) => acc + (p.stats.strikeRate || 120), 0) / Math.max(1, capableBatters.length) * 0.45) +
    (capableBatters.length >= 7 ? 25 : capableBatters.length * 3.5)
  ));

  // Bowling Variety: checks right-arm, left-arm, pace, spin mix
  const bowlers = chosenXI.filter(p => p.role === 'Fast Bowler' || p.role === 'Spin Bowler' || p.role === 'All-Rounder');
  const hasPace = bowlers.some(p => p.role === 'Fast Bowler' || (p.bowlingStyle && p.bowlingStyle.includes('fast')));
  const hasSpin = bowlers.some(p => p.role === 'Spin Bowler' || (p.bowlingStyle && p.bowlingStyle.includes('spin') || p.bowlingStyle?.includes('break')));
  const hasLeftArm = bowlers.some(p => p.bowlingStyle?.toLowerCase().includes('left'));
  let varietyScore = 70;
  if (hasPace) varietyScore += 10;
  if (hasSpin) varietyScore += 10;
  if (hasLeftArm) varietyScore += 8;
  varietyScore = Math.min(98, varietyScore);

  // Death Overs Rating
  const deathScore = Math.min(99, Math.round(
    chosenXI.reduce((acc, p) => acc + (p.breakdown.death || 75), 0) / Math.max(1, chosenXI.length)
  ));

  // Powerplay Rating
  const powerplayScore = Math.min(99, Math.round(
    chosenXI.reduce((acc, p) => acc + (p.breakdown.powerplay || 75), 0) / Math.max(1, chosenXI.length)
  ));

  // Composite Overall
  const overall = Math.min(99, Math.round(
    (avgRating * 0.4) + (battingDepthScore * 0.2) + (varietyScore * 0.15) + (deathScore * 0.15) + (powerplayScore * 0.1)
  ));

  // Strengths and Gaps
  const strengths: string[] = [];
  const gaps: string[] = [];

  if (powerplayScore >= 90) strengths.push('Electrifying Powerplay execution (scoring / early wickets)');
  if (deathScore >= 92) strengths.push('World-class death overs mastery (overs 16-20 fortress)');
  if (battingDepthScore >= 88) strengths.push('Deep batting order with 6-hitting ability through #8');
  if (varietyScore >= 90) strengths.push('Lethal bowling diversity (left-arm angles, mystery spin, high pace)');
  if (strengths.length === 0) strengths.push('Solid foundational structure ready for specialization');

  if (!chosenXI.some(p => p.role === 'Wicketkeeper')) {
    gaps.push('CRITICAL: No designated Wicketkeeper in Playing XI');
  }
  if (bowlers.length < 5) {
    gaps.push('HIGH: Inadequate 5th/6th bowling options (minimum 20 overs required)');
  }
  if (!hasSpin) {
    gaps.push('TACTICAL: Missing frontline spinner for middle overs strangle');
  }
  if (!hasPace) {
    gaps.push('TACTICAL: Missing express pace spearhead');
  }
  if (chosenXI.length < 11) {
    gaps.push(`Squad incomplete: Need ${11 - chosenXI.length} more player(s) for a full XI`);
  }
  if (team.overseasCount > 8) {
    gaps.push('REGULATION: Exceeded 8 overseas players limit in squad');
  }

  return {
    teamId: team.id,
    pitchType: pitch,
    playingXI: chosenXI,
    impactPlayer,
    bench,
    ratings: {
      overall,
      battingDepth: battingDepthScore,
      bowlingVariety: varietyScore,
      deathOvers: deathScore,
      powerplay: powerplayScore,
    },
    squadSummary: {
      totalPlayers: squad.length,
      overseasInXI: overseasCount,
      totalOverseas: team.overseasCount,
      wicketKeepers: squad.filter(p => p.role === 'Wicketkeeper').length,
      pureBatters: squad.filter(p => p.role === 'Batter').length,
      allRounders: squad.filter(p => p.role === 'All-Rounder').length,
      paceBowlers: squad.filter(p => p.role === 'Fast Bowler').length,
      spinBowlers: squad.filter(p => p.role === 'Spin Bowler').length,
    },
    strengths,
    gaps,
  };
}

/**
 * Suggest suitable players from the remaining auction pool for a given team
 */
export function getSuitabilityRecommendations(
  team: Team,
  availablePlayers: Player[],
  pitch: PitchCondition = 'flat'
): SquadAdvisorRecommendation[] {
  const currentXI = calculateBestXI(team, pitch);
  const bought = team.playersBought;
  const hasKeeper = bought.some(p => p.role === 'Wicketkeeper');
  const overseasLeft = 8 - team.overseasCount;
  const currentPurse = team.remainingPurse;

  const recommendations: SquadAdvisorRecommendation[] = [];

  for (const player of availablePlayers) {
    if (player.status !== 'upcoming') continue;
    if (player.isOverseas && overseasLeft <= 0) continue;

    let score = player.rating;
    let reason = '';
    let gap = '';
    let priority: 'CRITICAL' | 'HIGH' | 'TACTICAL' | 'LUXURY' = 'TACTICAL';

    // 1. Critical Need: Wicketkeeper
    if (!hasKeeper && player.role === 'Wicketkeeper') {
      score += 15;
      gap = 'Wicketkeeper Gap';
      reason = 'Immediate starting XI wicketkeeper required to meet tournament regulations.';
      priority = 'CRITICAL';
    }
    // 2. High Need: Death Bowling
    else if (currentXI.ratings.deathOvers < 85 && (player.breakdown.death >= 92 || player.tags.some(t => t.includes('Yorker') || t.includes('Death')))) {
      score += 12;
      gap = 'Death Overs Vulnerability';
      reason = `Solves crucial weakness in overs 16-20 with elite ${player.breakdown.death}/100 death rating.`;
      priority = 'HIGH';
    }
    // 3. High Need: Powerplay Aggression
    else if (currentXI.ratings.powerplay < 85 && player.breakdown.powerplay >= 94) {
      score += 10;
      gap = 'Powerplay Striking';
      reason = `Boosts early overs strike capability (Powerplay rating: ${player.breakdown.powerplay}/100).`;
      priority = 'HIGH';
    }
    // 4. Spin / Pace balance
    else if (currentXI.squadSummary.spinBowlers === 0 && player.role === 'Spin Bowler') {
      score += 11;
      gap = 'Spin Attack Vacancy';
      reason = 'Provides essential frontline spin variation for middle overs containment.';
      priority = 'HIGH';
    }
    // 5. All-Rounder Depth
    else if (player.role === 'All-Rounder' && currentXI.squadSummary.allRounders < 2) {
      score += 8;
      gap = 'Batting & Bowling Depth';
      reason = 'Versatile dual threat allowing team to field deep batting and 6th bowling option.';
      priority = 'TACTICAL';
    }
    // 6. Luxury Pick
    else {
      score += 2;
      gap = 'Squad Reinforcement';
      reason = `High-pedigree talent (${player.rating} rating) providing top-tier bench firepower.`;
      priority = 'LUXURY';
    }

    // Adjust based on purse feasibility
    const recommendedMaxBid = Math.min(
      currentPurse - (18 - Math.min(18, bought.length + 1)) * 30, // Preserve minimum ₹30L per remaining slot
      Math.round(player.basePrice * (score > 95 ? 3.5 : score > 90 ? 2.5 : 1.6))
    );

    recommendations.push({
      playerId: player.id,
      playerName: player.name,
      suitabilityScore: Math.min(99, Math.round(score)),
      reason,
      fillsGap: gap,
      priority,
      recommendedMaxBid: Math.max(player.basePrice, recommendedMaxBid),
    });
  }

  // Sort by suitability score descending
  return recommendations.sort((a, b) => b.suitabilityScore - a.suitabilityScore).slice(0, 6);
}

export function getPlayerSuitabilityForTeam(
  player: Player,
  team: Team
): { label: 'Must Buy' | 'Strong Fit' | 'Good Fit' | 'Luxury'; reason: string } {
  const bought = team.playersBought;
  const hasKeeper = bought.some((p) => p.role === 'Wicketkeeper');
  const hasSpinner = bought.some((p) => p.role === 'Spin Bowler');
  const hasPacer = bought.some((p) => p.role === 'Fast Bowler');
  const allRounders = bought.filter((p) => p.role === 'All-Rounder').length;

  if (player.isOverseas && team.overseasCount >= 8) {
    return { label: 'Luxury', reason: 'Overseas cap reached' };
  }
  if (!hasKeeper && player.role === 'Wicketkeeper') {
    return { label: 'Must Buy', reason: 'Fills mandatory WK slot' };
  }
  if (!hasPacer && player.role === 'Fast Bowler' && player.rating >= 88) {
    return { label: 'Must Buy', reason: 'Spearhead pace bowler needed' };
  }
  if (!hasSpinner && player.role === 'Spin Bowler') {
    return { label: 'Strong Fit', reason: 'Adds frontline spin control' };
  }
  if (player.role === 'All-Rounder' && allRounders < 2) {
    return { label: 'Strong Fit', reason: 'Boosts batting & bowling balance' };
  }
  if (player.rating >= 92) {
    return { label: 'Strong Fit', reason: 'Marquee match-winner' };
  }
  if (player.rating >= 85) {
    return { label: 'Good Fit', reason: 'Solid XI contributor' };
  }
  return { label: 'Luxury', reason: 'Squad depth option' };
}

