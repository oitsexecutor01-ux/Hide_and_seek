import { useEffect, useRef, useState, useCallback } from 'react';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

export function useThiefVoiceChat(roomCode, isThief) {
  const { socket } = useSocket();
  const { user } = useAuth();
  const [joined, setJoined] = useState(false);
  const [muted, setMuted] = useState(false);
  const [peers, setPeers] = useState([]);
  const [error, setError] = useState('');

  const localStreamRef = useRef(null);
  const pcMapRef = useRef(new Map());
  const audioElsRef = useRef(new Map());

  const cleanupPeer = useCallback((peerUserId) => {
    const pc = pcMapRef.current.get(peerUserId);
    if (pc) {
      pc.close();
      pcMapRef.current.delete(peerUserId);
    }
    const audio = audioElsRef.current.get(peerUserId);
    if (audio) {
      audio.srcObject = null;
      audioElsRef.current.delete(peerUserId);
    }
  }, []);

  const createPeerConnection = useCallback(
    (targetUserId, initiator) => {
      if (pcMapRef.current.has(targetUserId)) {
        return pcMapRef.current.get(targetUserId);
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcMapRef.current.set(targetUserId, pc);

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (e) => {
        if (e.candidate && socket) {
          socket.emit('voice:signal', {
            roomCode,
            targetUserId,
            signal: { candidate: e.candidate },
          });
        }
      };

      pc.ontrack = (e) => {
        let audio = audioElsRef.current.get(targetUserId);
        if (!audio) {
          audio = new Audio();
          audio.autoplay = true;
          audioElsRef.current.set(targetUserId, audio);
        }
        audio.srcObject = e.streams[0];
      };

      if (initiator) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer))
          .then(() => {
            socket?.emit('voice:signal', {
              roomCode,
              targetUserId,
              signal: { sdp: pc.localDescription },
            });
          })
          .catch(() => {});
      }

      return pc;
    },
    [roomCode, socket]
  );

  const joinVoice = async () => {
    if (!socket || !isThief) return;
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;

      socket.emit('voice:join', { roomCode }, (res) => {
        if (!res?.ok) {
          setError(res?.message || 'Unable to join Thief voice channel');
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        setJoined(true);
        setPeers(res.peers || []);
        for (const p of res.peers || []) {
          if (p.userId !== user?.id) {
            createPeerConnection(p.userId, true);
          }
        }
      });
    } catch {
      setError('Microphone access denied or unavailable');
    }
  };

  const leaveVoice = useCallback(() => {
    if (socket && joined) {
      socket.emit('voice:leave', { roomCode });
    }
    for (const uid of Array.from(pcMapRef.current.keys())) {
      cleanupPeer(uid);
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setJoined(false);
    setMuted(false);
    setPeers([]);
  }, [socket, joined, roomCode, cleanupPeer]);

  const toggleMute = () => {
    const nextMuted = !muted;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    setMuted(nextMuted);
    socket?.emit('voice:mute', { roomCode, isMuted: nextMuted });
  };

  useEffect(() => {
    if (!socket || !joined) return;

    const onPeers = ({ peers: updatedPeers }) => {
      setPeers(updatedPeers || []);
      const activeIds = new Set((updatedPeers || []).map((p) => p.userId));
      for (const uid of Array.from(pcMapRef.current.keys())) {
        if (!activeIds.has(uid)) cleanupPeer(uid);
      }
    };

    const onSignal = async ({ fromUserId, signal }) => {
      const pc = createPeerConnection(fromUserId, false);
      if (signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        if (signal.sdp.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('voice:signal', {
            roomCode,
            targetUserId: fromUserId,
            signal: { sdp: pc.localDescription },
          });
        }
      } else if (signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      }
    };

    socket.on('voice:peers', onPeers);
    socket.on('voice:signal', onSignal);

    return () => {
      socket.off('voice:peers', onPeers);
      socket.off('voice:signal', onSignal);
    };
  }, [socket, joined, roomCode, createPeerConnection, cleanupPeer]);

  useEffect(() => {
    return () => {
      if (joined) leaveVoice();
    };
  }, [joined, leaveVoice]);

  return { joined, muted, peers, error, joinVoice, leaveVoice, toggleMute };
}
