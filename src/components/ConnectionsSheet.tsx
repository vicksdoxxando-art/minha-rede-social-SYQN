import { useEffect, useState } from 'react';
import { Check, Gamepad2, Link2, Music2, Unlink } from 'lucide-react';
import {
  DEFAULT_CONNECTIONS,
  updateUser,
  type AuthUser,
  type ConnectionPlatform,
  type MusicTrack,
  type UserConnection,
} from '@/store';
import { Sheet } from '@/components/Sheet';
import { MusicPickerSheet } from '@/components/MusicPickerSheet';

interface ConnectionsSheetProps {
  open: boolean;
  onClose: () => void;
  user: AuthUser;
  onSaved: (user: AuthUser) => void;
}

export const PLATFORM_META: Record<
  ConnectionPlatform,
  { label: string; color: string; isMusic?: boolean }
> = {
  spotify: { label: 'Spotify', color: '#00D18F', isMusic: true },
  steam: { label: 'Steam', color: '#66C0F4' },
  playstation: { label: 'PlayStation', color: '#3B82F6' },
  xbox: { label: 'Xbox', color: '#22C55E' },
  riot: { label: 'Riot Games', color: '#EF4444' },
  roblox: { label: 'Roblox', color: '#E5E7EB' },
};

export function ConnectionsSheet({ open, onClose, user, onSaved }: ConnectionsSheetProps) {
  const [connections, setConnections] = useState<UserConnection[]>(
    () => user.connections || DEFAULT_CONNECTIONS
  );
  const [spotifyActive, setSpotifyActive] = useState(user.spotifyActivity.active);
  const [spotifyTrack, setSpotifyTrack] = useState(user.spotifyActivity);
  const [musicPickerOpen, setMusicPickerOpen] = useState(false);

  useEffect(() => {
    if (open) {
      setConnections(user.connections || DEFAULT_CONNECTIONS);
      setSpotifyActive(user.spotifyActivity.active);
      setSpotifyTrack(user.spotifyActivity);
    }
  }, [open, user]);

  const patchConn = (platform: ConnectionPlatform, patch: Partial<UserConnection>) => {
    setConnections((prev) =>
      prev.map((c) => (c.platform === platform ? { ...c, ...patch } : c))
    );
  };

  const handlePickSpotifyTrack = (track: MusicTrack) => {
    setSpotifyTrack({
      title: track.title,
      artist: track.artist,
      album: track.artist,
      cover: track.cover,
      elapsedSec: track.startSec ?? 0,
      durationSec: 210,
      previewUrl: track.previewUrl,
      active: true,
    });
    setSpotifyActive(true);
    patchConn('spotify', { connected: true, showOnProfile: true });
  };

  const saveAll = () => {
    const next = updateUser(user.id, {
      connections,
      spotifyActivity: { ...spotifyTrack, active: spotifyActive },
    });
    if (next) onSaved(next);
    onClose();
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Connections (Conexões)" maxHeight="90vh">
        <div className="space-y-3.5 p-4 pb-8">
          <p className="text-xs leading-relaxed text-text-2">
            Connect your Spotify and gaming accounts to display badges and live activity cards on your Profile and in Chat.
          </p>

          {connections.map((conn) => {
            const meta = PLATFORM_META[conn.platform];
            return (
              <div key={conn.platform} className="space-y-2.5 rounded-2xl bg-surface-2 p-3.5 hairline">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-3"
                      style={{ color: meta.color }}
                    >
                      {meta.isMusic ? <Music2 size={16} /> : <Gamepad2 size={16} />}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-white">{meta.label}</div>
                      <div className="text-[11px] text-text-3">
                        {conn.connected ? conn.username || 'Linked' : 'Not linked'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      patchConn(conn.platform, {
                        connected: !conn.connected,
                        playingNow: !conn.connected ? conn.playingNow : false,
                      })
                    }
                    className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      conn.connected
                        ? 'bg-surface-3 text-text-2 hover:text-down'
                        : 'bg-white text-black'
                    }`}
                  >
                    {conn.connected ? <Unlink size={12} /> : <Link2 size={12} />}
                    {conn.connected ? 'Unlink' : 'Link'}
                  </button>
                </div>

                {conn.connected && (
                  <div className="space-y-2 pt-1">
                    <input
                      value={conn.username}
                      onChange={(e) => patchConn(conn.platform, { username: e.target.value })}
                      placeholder={`${meta.label} username / gamer tag`}
                      className="w-full rounded-xl bg-surface-3 px-3 py-2 text-xs text-white outline-none placeholder:text-text-3"
                    />

                    {meta.isMusic ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-3 px-3 py-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-white">
                            {spotifyTrack.title}
                          </div>
                          <div className="truncate text-[11px] text-text-3">
                            {spotifyTrack.artist}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setMusicPickerOpen(true)}
                            className="rounded-lg bg-surface-2 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-black/40"
                          >
                            Change Track
                          </button>
                          <button
                            type="button"
                            onClick={() => setSpotifyActive((a) => !a)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                              spotifyActive ? 'bg-up text-black' : 'bg-surface-2 text-text-3'
                            }`}
                          >
                            {spotifyActive ? 'Live' : 'Paused'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          value={conn.currentGame || ''}
                          onChange={(e) =>
                            patchConn(conn.platform, { currentGame: e.target.value })
                          }
                          placeholder="Current game (e.g. Valorant, Elden Ring)"
                          className="flex-1 rounded-xl bg-surface-3 px-3 py-2 text-xs text-white outline-none placeholder:text-text-3"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nextPlaying = !conn.playingNow;
                            patchConn(conn.platform, {
                              playingNow: nextPlaying,
                              startedAt: nextPlaying ? Date.now() : undefined,
                            });
                          }}
                          className={`rounded-xl px-3 py-2 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                            conn.playingNow
                              ? 'bg-up text-black'
                              : 'bg-surface-3 text-text-2 hover:text-white'
                          }`}
                        >
                          {conn.playingNow ? 'Playing Now' : 'Set Playing'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={saveAll}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-semibold text-black"
          >
            <Check size={16} />
            Save Connections
          </button>
        </div>
      </Sheet>

      <MusicPickerSheet
        open={musicPickerOpen}
        onClose={() => setMusicPickerOpen(false)}
        onSelect={handlePickSpotifyTrack}
        title="Select Spotify Activity Track"
      />
    </>
  );
}
