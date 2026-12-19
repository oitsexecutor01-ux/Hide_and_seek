import { protectSocket } from '../middleware/auth.js';
import { GameEngine } from '../services/GameEngine.js';
import { registerRoomHandlers } from './roomHandlers.js';
import { registerGameLocationHandlers } from './gameLocationHandlers.js';
import { registerVoiceHandlers } from './voiceHandlers.js';

export function setupSockets(io) {
  const gameEngine = new GameEngine(io);

  io.use(protectSocket);

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user.id}`);
    registerRoomHandlers(io, socket, gameEngine);
    registerGameLocationHandlers(io, socket, gameEngine);
    registerVoiceHandlers(io, socket, gameEngine);
  });

  return { gameEngine };
}
