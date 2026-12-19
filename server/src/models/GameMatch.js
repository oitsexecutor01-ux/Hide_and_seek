import mongoose from 'mongoose';

const gameMatchSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true, index: true },
    roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
    winner: { type: String, enum: ['POLICE_WIN', 'THIEF_WIN'], required: true },
    reason: { type: String, required: true },
    durationSeconds: { type: Number, required: true },
    thiefBankCash: { type: Number, default: 0 },
    teamScores: {
      police: { type: Number, default: 0 },
      thief: { type: Number, default: 0 },
    },
    playerResults: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        username: String,
        team: { type: String, enum: ['police', 'thief'] },
        status: { type: String, enum: ['ACTIVE', 'CAUGHT', 'ELIMINATED'] },
        points: Number,
        breakdown: {
          baseWinPoints: Number,
          survivalPoints: Number,
          capturePoints: Number,
          heistPoints: Number,
          teamworkPoints: Number,
        },
        captures: Number,
        heistCash: Number,
        revives: Number,
      },
    ],
    endedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const GameMatch = mongoose.model('GameMatch', gameMatchSchema);
