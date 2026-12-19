/**
 * Manages Thief-only WebRTC voice rooms per roomCode.
 */
export class VoiceRoomService {
  constructor() {
    // Map<roomCode, Map<userId, { userId, username, socketId, isMuted }>>
    this.rooms = new Map();
  }

  joinRoom(roomCode, { userId, username, socketId }) {
    if (!this.rooms.has(roomCode)) {
      this.rooms.set(roomCode, new Map());
    }
    const peers = this.rooms.get(roomCode);
    peers.set(userId, { userId, username, socketId, isMuted: false });
    return Array.from(peers.values());
  }

  leaveRoom(roomCode, userId) {
    const peers = this.rooms.get(roomCode);
    if (!peers) return [];
    peers.delete(userId);
    if (peers.size === 0) {
      this.rooms.delete(roomCode);
      return [];
    }
    return Array.from(peers.values());
  }

  setMuted(roomCode, userId, isMuted) {
    const peers = this.rooms.get(roomCode);
    if (!peers) return [];
    const peer = peers.get(userId);
    if (peer) {
      peer.isMuted = Boolean(isMuted);
    }
    return Array.from(peers.values());
  }

  getPeers(roomCode) {
    const peers = this.rooms.get(roomCode);
    return peers ? Array.from(peers.values()) : [];
  }

  getPeerSocketId(roomCode, targetUserId) {
    return this.rooms.get(roomCode)?.get(targetUserId)?.socketId || null;
  }

  removeSocket(socketId) {
    const affected = [];
    for (const [roomCode, peers] of this.rooms.entries()) {
      for (const [userId, peer] of peers.entries()) {
        if (peer.socketId === socketId) {
          peers.delete(userId);
          affected.push({ roomCode, userId, peers: Array.from(peers.values()) });
        }
      }
      if (peers.size === 0) {
        this.rooms.delete(roomCode);
      }
    }
    return affected;
  }
}

export const voiceRoomService = new VoiceRoomService();
