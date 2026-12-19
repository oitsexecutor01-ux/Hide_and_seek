import express from 'express';
import { GameMatch } from '../models/GameMatch.js';
import { protectHTTP } from '../middleware/auth.js';

const router = express.Router();

// GET /api/games/:roomCode/result
router.get('/:roomCode/result', protectHTTP, async (req, res) => {
  try {
    const roomCode = req.params.roomCode.trim().toUpperCase();
    const match = await GameMatch.findOne({ roomCode }).sort({ createdAt: -1 }).lean();
    if (!match) {
      return res.status(404).json({ message: 'Match result not found' });
    }
    res.json({ match });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

export default router;
