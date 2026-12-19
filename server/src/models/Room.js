import mongoose from 'mongoose';

const roomPlayerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true },
    team: {
      type: String,
      enum: ['police', 'thief', 'unassigned'],
      default: 'unassigned',
    },
    isOnline: { type: Boolean, default: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const roomSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      minlength: 6,
      maxlength: 6,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 48,
    },
    hostId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    visibility: {
      type: String,
      enum: ['public', 'private'],
      default: 'public',
    },
    status: {
      type: String,
      enum: ['waiting', 'playing', 'finished'],
      default: 'waiting',
      index: true,
    },
    maxPlayers: { type: Number, default: 10, min: 2, max: 20 },
    policeMaxSize: { type: Number, default: 5, min: 1, max: 19 },
    thiefMaxSize: { type: Number, default: 5, min: 1, max: 19 },
    allowTeamSwitch: { type: Boolean, default: true },
    settings: {
      gameDuration: { type: Number, default: 20, min: 5, max: 180 }, // minutes
      mapRadius: { type: Number, default: 5, min: 1, max: 25 }, // km
      captureRadiusMeters: { type: Number, default: 5, min: 1, max: 200 },
      initialThiefLeaderId: { type: String, default: null },
      mapCenter: {
        lat: { type: Number, default: 13.0827 },
        lng: { type: Number, default: 80.2707 },
      },
    },
    players: [roomPlayerSchema],
  },
  { timestamps: true }
);

export const Room = mongoose.model('Room', roomSchema);
