import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Film,
  Link2,
  Maximize2,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  ShieldAlert,
  ShieldCheck,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getAccounts,
  getSessionIp,
  getWatchParty,
  saveWatchParty,
  scanWatchPartyContent,
  triggerSentinelaShutdown,
  type AuthUser,
  type SentinelaAlert,
  type SentinelaParticipant,
  type WatchPartyState,
} from '@/store';
import { Avatar } from '@/components/Avatar';
import { formatDuration } from '@/utils/format';

interface WatchPartyModalProps {
  open: boolean;
  roomId: string;
  roomTitle: string;
  initialVideoUrl?: string;
  user: AuthUser;
  participants: { id: string; name: string; handle?: string; avatar?: string; sessionIp?: string }[];
  onSentinelaTriggered?: () => void;
  onClose: () => void;
}

function extractYouTubeId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.replace('/', '').split('/')[0] || null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/')[2] || null;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return parsed.pathname.split('/')[2] || null;
      }
      return parsed.searchParams.get('v');
    }
    return null;
  } catch {
    return null;
  }
}

function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

export function WatchPartyModal({
  open,
  roomId,
  roomTitle,
  initialVideoUrl,
  user,
  participants,
  onSentinelaTriggered,
  onClose,
}: WatchPartyModalProps) {
  const [party, setParty] = useState<WatchPartyState>(() => getWatchParty(roomId));
  const [urlInput, setUrlInput] = useState('');
  const [chatText, setChatText] = useState('');
  const [muted, setMuted] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);

  const buildForensicParticipants = (): SentinelaParticipant[] => {
    const accounts = getAccounts();
    const map = new Map<string, SentinelaParticipant>();

    map.set(user.id, {
      uid: user.id,
      name: user.name,
      handle: user.handle,
      sessionIp: getSessionIp(),
    });

    for (const p of participants) {
      const acct = accounts.find((a) => a.id === p.id);
      map.set(p.id, {
        uid: p.id,
        name: p.name,
        handle: p.handle || acct?.handle || `@${p.name.toLowerCase().replace(/\s+/g, '')}`,
        sessionIp: p.sessionIp || acct?.lastSessionIp || '187.42.19.104',
      });
    }
    return Array.from(map.values());
  };

  const executeSentinelaKillSwitch = (params: {
    offendingLink: string;
    trigger: SentinelaAlert['detectedTrigger'];
    reason: string;
  }) => {
    const forensicPeers = buildForensicParticipants();
    const ownerEntry: SentinelaParticipant = party.ownerId
      ? forensicPeers.find((p) => p.uid === party.ownerId) ?? {
          uid: party.ownerId,
          name: party.ownerName || user.name,
          handle: party.ownerHandle || user.handle,
          sessionIp: user.lastSessionIp || getSessionIp(),
        }
      : {
          uid: user.id,
          name: user.name,
          handle: user.handle,
          sessionIp: getSessionIp(),
        };

    const uploaderEntry: SentinelaParticipant = {
      uid: user.id,
      name: user.name,
      handle: user.handle,
      sessionIp: getSessionIp(),
    };

    const alert = triggerSentinelaShutdown({
      roomId,
      roomTitle,
      offendingLink: params.offendingLink,
      detectedTrigger: params.trigger,
      reason: params.reason,
      roomOwner: ownerEntry,
      uploader: uploaderEntry,
      participants: forensicPeers,
    });

    setParty({
      ...party,
      videoUrl: '',
      playing: false,
      currentTime: 0,
      roomShutdown: true,
      shutdownAlertId: alert.id,
      updatedAt: Date.now(),
    });
    setUrlInput('');
    onSentinelaTriggered?.();
  };

  useEffect(() => {
    if (!open) return;
    const loaded = getWatchParty(roomId);
    if (!loaded.ownerId) {
      loaded.ownerId = user.id;
      loaded.ownerName = user.name;
      loaded.ownerHandle = user.handle;
    }

    if (initialVideoUrl && isSafeMediaUrl(initialVideoUrl)) {
      const scan = scanWatchPartyContent(`${initialVideoUrl} ${roomTitle}`);
      if (!scan.safe) {
        triggerSentinelaShutdown({
          roomId,
          roomTitle,
          offendingLink: initialVideoUrl,
          detectedTrigger: 'link',
          reason: scan.reason || 'CRITICAL_CSAM signature detected.',
          roomOwner: {
            uid: loaded.ownerId || user.id,
            name: loaded.ownerName || user.name,
            handle: loaded.ownerHandle || user.handle,
            sessionIp: getSessionIp(),
          },
          uploader: {
            uid: user.id,
            name: user.name,
            handle: user.handle,
            sessionIp: getSessionIp(),
          },
          participants: buildForensicParticipants(),
        });
        setParty(getWatchParty(roomId));
        setUrlInput('');
        onSentinelaTriggered?.();
        return;
      }
      loaded.videoUrl = initialVideoUrl;
      saveWatchParty(loaded);
    } else {
      saveWatchParty(loaded);
    }

    setParty(loaded);
    setUrlInput(loaded.videoUrl);
  }, [open, roomId, initialVideoUrl]);

  useEffect(() => {
    if (!open) return;
    const handleStorage = (e: StorageEvent) => {
      if (e.key && e.key.endsWith(roomId) && e.newValue) {
        try {
          const synced = JSON.parse(e.newValue) as WatchPartyState;
          setParty(synced);
          if (videoRef.current && !synced.roomShutdown) {
            if (Math.abs(videoRef.current.currentTime - synced.currentTime) > 1.5) {
              videoRef.current.currentTime = synced.currentTime;
            }
            if (synced.playing && videoRef.current.paused) {
              void videoRef.current.play().catch(() => {});
            } else if (!synced.playing && !videoRef.current.paused) {
              videoRef.current.pause();
            }
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [open, roomId]);

  const ytId = useMemo(() => extractYouTubeId(party.videoUrl), [party.videoUrl]);

  if (!open) return null;

  const updateParty = (patch: Partial<WatchPartyState>) => {
    const next: WatchPartyState = {
      ...party,
      ...patch,
      updatedAt: Date.now(),
    };
    setParty(next);
    saveWatchParty(next);
  };

  const togglePlay = () => {
    if (party.roomShutdown) return;
    const nextPlaying = !party.playing;
    if (videoRef.current) {
      if (nextPlaying) void videoRef.current.play().catch(() => {});
      else videoRef.current.pause();
    }
    updateParty({
      playing: nextPlaying,
      currentTime: videoRef.current?.currentTime ?? currentTime,
    });
  };

  const applyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (party.roomShutdown) return;
    const trimmed = urlInput.trim();
    const scan = scanWatchPartyContent(`${trimmed} ${roomTitle}`);
    if (!scan.safe) {
      executeSentinelaKillSwitch({
        offendingLink: trimmed,
        trigger: 'link',
        reason: scan.reason || 'CRITICAL_CSAM signature detected in stream URL.',
      });
      return;
    }

    if (!isSafeMediaUrl(trimmed)) return;
    updateParty({
      videoUrl: trimmed,
      uploaderId: user.id,
      uploaderName: user.name,
      uploaderHandle: user.handle,
      playing: true,
      currentTime: 0,
    });
  };

  const onLocalVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || party.roomShutdown) return;

    const scan = scanWatchPartyContent(file.name);
    if (!scan.safe) {
      executeSentinelaKillSwitch({
        offendingLink: `local-file://${file.name}`,
        trigger: 'title',
        reason: scan.reason || 'CRITICAL_CSAM signature detected in local video filename.',
      });
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    const blobUrl = URL.createObjectURL(file);
    setUrlInput(file.name);
    updateParty({
      videoUrl: blobUrl,
      title: file.name,
      uploaderId: user.id,
      uploaderName: user.name,
      uploaderHandle: user.handle,
      playing: true,
      currentTime: 0,
    });
  };

  const sendMessage = () => {
    if (party.roomShutdown || !chatText.trim()) return;
    const scan = scanWatchPartyContent(chatText);
    if (!scan.safe) {
      executeSentinelaKillSwitch({
        offendingLink: party.videoUrl || `chat://${chatText.trim().slice(0, 60)}`,
        trigger: 'chat',
        reason: scan.reason || 'CRITICAL_CSAM signature detected in Watch Party chat.',
      });
      setChatText('');
      return;
    }

    updateParty({
      messages: [
        ...party.messages,
        {
          id: `wp-${Date.now()}`,
          sender: user.handle,
          text: chatText.trim(),
          createdAt: Date.now(),
        },
      ],
    });
    setChatText('');
  };

  const allVoicePeers = [
    { id: user.id, name: user.name, avatar: user.avatar },
    ...participants.filter((p) => p.id !== user.id),
  ];

  // Emergency Shutdown Screen when IA Sentinela locks down the room
  if (party.roomShutdown) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 px-5">
        <div className="w-full max-w-sm space-y-4 rounded-3xl border border-down/40 bg-[#0B0B0D] p-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-down/15 text-down">
            <ShieldAlert size={28} />
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-down">
              CRITICAL_CSAM · IA Sentinela
            </div>
            <h2 className="text-lg font-bold text-white">Room Immediately Shut Down</h2>
            <p className="text-xs leading-relaxed text-text-2">
              This Watch Party room was terminated and its stream link purged. Forensic session metadata (UID, @handle, and IP dossier) has been logged for administration.
            </p>
          </div>
          {party.shutdownAlertId && (
            <div className="rounded-xl bg-surface-1 px-3 py-2 font-mono text-[11px] text-text-3 hairline">
              Dossier ID: {party.shutdownAlertId}
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-full bg-white text-xs font-semibold text-black"
          >
            Exit Cinema Room
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95">
      <div className="flex h-full w-full max-w-md flex-col bg-[#0B0B0D]">
        <header className="flex items-center justify-between px-4 py-3 hairline-b">
          <div className="flex min-w-0 items-center gap-2">
            <Film size={17} className="shrink-0 text-up" />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">Watch Party · {roomTitle}</div>
              <div className="flex items-center gap-1.5 text-[11px] text-up">
                <ShieldCheck size={11} className="shrink-0" />
                <span>IA Sentinela · Monitored / Safe</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Leave Watch Party"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-text-2 hover:text-white"
          >
            <X size={18} />
          </button>
        </header>

        {/* Cinema Screen (Starts 100% empty until link or local video is loaded) */}
        <div ref={screenRef} className="relative aspect-video w-full bg-black hairline-b">
          {!party.videoUrl ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
              <Film size={26} className="text-text-3" />
              <p className="text-xs font-medium text-text-2">No video loaded yet</p>
              <p className="text-[11px] text-text-3">
                Paste a YouTube or video URL below, or choose a local video file.
              </p>
            </div>
          ) : ytId ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=${party.playing ? 1 : 0}&rel=0`}
              title="YouTube Watch Party Player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          ) : (
            <video
              ref={videoRef}
              src={party.videoUrl}
              playsInline
              muted={muted}
              onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime ?? 0)}
              onLoadedMetadata={() => {
                const dur = videoRef.current?.duration ?? 0;
                setDuration(dur);
                // Frame / metadata integrity check via IA Sentinela
                const scan = scanWatchPartyContent(`${party.title} ${party.videoUrl}`);
                if (!scan.safe) {
                  executeSentinelaKillSwitch({
                    offendingLink: party.videoUrl,
                    trigger: 'frame',
                    reason: scan.reason || 'CRITICAL_CSAM signature detected in stream metadata.',
                  });
                }
              }}
              onPlay={() => !party.playing && updateParty({ playing: true })}
              onPause={() => party.playing && updateParty({ playing: false })}
              className="h-full w-full object-contain"
            />
          )}

          {/* Floating Voice-Chat Avatars Overlay */}
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2">
            {allVoicePeers.slice(0, 4).map((peer, idx) => (
              <div key={peer.id} className="rounded-full bg-black/60 p-0.5 backdrop-blur-sm">
                <Avatar
                  name={peer.name}
                  src={peer.avatar}
                  size={28}
                  ring
                  speaking={idx === 0 ? micOn : false}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Synced Transport Bar */}
        {party.videoUrl && !ytId && (
          <div className="space-y-2 bg-surface-1 px-4 py-2.5 hairline-b">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={party.playing ? 'Pause for room' : 'Play for room'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-black"
              >
                {party.playing ? <Pause size={15} /> : <Play size={15} fill="currentColor" className="ml-0.5" />}
              </button>

              <div
                onClick={(e) => {
                  if (!videoRef.current || !duration) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                  const nextTime = pct * duration;
                  videoRef.current.currentTime = nextTime;
                  setCurrentTime(nextTime);
                  updateParty({ currentTime: nextTime });
                }}
                className="h-2 flex-1 cursor-pointer overflow-hidden rounded-full bg-surface-3"
              >
                <div
                  className="h-full bg-up transition-[width] duration-150"
                  style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
                />
              </div>

              <span className="font-mono text-[11px] tabular-nums text-text-2">
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </span>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute video' : 'Mute video'}
                className="text-text-2 hover:text-white"
              >
                {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>

              <button
                type="button"
                onClick={() => {
                  void screenRef.current?.requestFullscreen?.().catch(() => {});
                }}
                aria-label="Fullscreen"
                className="text-text-2 hover:text-white"
              >
                <Maximize2 size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Source Loader */}
        <div className="space-y-2 bg-surface-1/60 px-4 py-2.5 hairline-b">
          <form onSubmit={applyUrl} className="flex items-center gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 hairline">
              <Link2 size={14} className="shrink-0 text-text-3" />
              <input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste YouTube or video URL…"
                className="w-full bg-transparent text-xs text-white outline-none placeholder:text-text-3"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-black whitespace-nowrap shrink-0"
            >
              Load
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Load local video file"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-white hairline hover:bg-surface-3"
            >
              <Upload size={14} />
            </button>
            <input ref={fileRef} type="file" accept="video/*" className="hidden" onChange={onLocalVideo} />
          </form>

          <div className="flex items-center justify-between text-xs">
            <span className="text-text-2">Voice Channel ({allVoicePeers.length} connected)</span>
            <button
              type="button"
              onClick={() => setMicOn((m) => !m)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium ${
                micOn ? 'bg-up/15 text-up' : 'bg-surface-3 text-text-3'
              }`}
            >
              {micOn ? <Mic size={12} /> : <MicOff size={12} />}
              {micOn ? 'Mic Live' : 'Mic Muted'}
            </button>
          </div>
        </div>

        {/* Live Cinema Chat */}
        <div className="thin-scroll flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
          {party.messages.length === 0 ? (
            <p className="py-8 text-center text-xs text-text-3">
              Cinema chat is live. Send a message while watching.
            </p>
          ) : (
            party.messages.map((m) => (
              <div key={m.id} className="text-xs leading-relaxed">
                <span className="mr-2 font-semibold text-white">{m.sender}</span>
                <span className="text-text-2">{m.text}</span>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center gap-2 px-3 py-2.5 hairline-t">
          <input
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="Chat in cinema room…"
            className="flex-1 rounded-full bg-surface-2 px-4 py-2.5 text-xs text-white outline-none placeholder:text-text-3"
          />
          <button
            type="button"
            onClick={sendMessage}
            disabled={!chatText.trim()}
            aria-label="Send cinema chat"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black disabled:opacity-30"
          >
            <Send size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
