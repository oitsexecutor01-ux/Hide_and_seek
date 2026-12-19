import { User } from '../models/User.js';
import { GameMatch } from '../models/GameMatch.js';

export class ScoringService {
  /**
   * Computes individual player points, team totals, persists GameMatch,
   * and updates User.stats in MongoDB.
   */
  static async finalizeMatch({
    roomCode,
    roomId,
    winner,
    reason,
    durationSeconds,
    thiefBankCash,
    playersMap,
  }) {
    const teamScores = { police: 0, thief: 0 };
    const playerResults = [];

    for (const p of playersMap.values()) {
      if (p.team !== 'police' && p.team !== 'thief') continue;

      const isWinner =
        (winner === 'POLICE_WIN' && p.team === 'police') ||
        (winner === 'THIEF_WIN' && p.team === 'thief');

      const baseWinPoints = isWinner ? 300 : 75;
      const survivalPoints = p.team === 'thief' && p.status === 'ACTIVE' ? 200 : 0;
      const capturePoints = p.team === 'police' ? (p.captures || 0) * 150 : 0;
      const heistPoints = p.team === 'thief' ? Math.round((p.heistCash || 0) * 0.4) : 0;
      const teamworkPoints = (p.revives || 0) * 120 + (p.boostsCollected || 0) * 50;

      const points =
        baseWinPoints + survivalPoints + capturePoints + heistPoints + teamworkPoints;

      teamScores[p.team] += points;

      playerResults.push({
        userId: p.userId,
        username: p.username,
        team: p.team,
        status: p.status,
        points,
        breakdown: {
          baseWinPoints,
          survivalPoints,
          capturePoints,
          heistPoints,
          teamworkPoints,
        },
        captures: p.captures || 0,
        heistCash: p.heistCash || 0,
        revives: p.revives || 0,
      });
    }

    // Persist GameMatch
    const matchDoc = await GameMatch.create({
      roomCode,
      roomId,
      winner,
      reason,
      durationSeconds,
      thiefBankCash,
      teamScores,
      playerResults,
      endedAt: new Date(),
    });

    // Update User.stats atomically
    await Promise.all(
      playerResults.map((pr) => {
        const won =
          (winner === 'POLICE_WIN' && pr.team === 'police') ||
          (winner === 'THIEF_WIN' && pr.team === 'thief');

        return User.findByIdAndUpdate(pr.userId, {
          $inc: {
            'stats.gamesPlayed': 1,
            'stats.wins': won ? 1 : 0,
            'stats.policeGames': pr.team === 'police' ? 1 : 0,
            'stats.thiefGames': pr.team === 'thief' ? 1 : 0,
            'stats.totalPoints': pr.points,
            'stats.totalHeistCash': pr.heistCash,
            'stats.totalCaptures': pr.captures,
          },
        });
      })
    );

    return {
      matchId: matchDoc._id.toString(),
      roomCode,
      winner,
      reason,
      durationSeconds,
      thiefBankCash,
      teamScores,
      playerResults: playerResults.sort((a, b) => b.points - a.points),
    };
  }
}
