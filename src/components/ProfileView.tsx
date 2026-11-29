import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  ExternalLink,
  Gamepad2,
  Grid3X3,
  Lock,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  QrCode,
  Settings,
} from 'lucide-react';
import {
  FOUNDER_EMAIL,
  getOriginalCallerAccount,
  getReturnOwnerId,
  type AuthUser,
  type LoginActivityEntry,
  type Post,
  type ProfileHighlight,
  type StoryItem,
} from '@/store';
import { Avatar } from '@/components/Avatar';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { FollowListSheet } from '@/components/FollowListSheet';
import { UserProfileSheet } from '@/components/UserProfileSheet';
import { SettingsSheet } from '@/components/SettingsSheet';
import { PLATFORM_META } from '@/components/ConnectionsSheet';
import {
  displayDomain,
  formatCount,
  formatDuration,
  sanitizeExternalUrl,
} from '@/utils/format';
import { ambientPlayer } from '@/utils/audio';
import type { ReportTarget } from '@/components/ReportModal';

interface ProfileViewProps {
  user: AuthUser;
  accounts: AuthUser[];
  posts: Post[];
  stories: StoryItem[];
  highlights: ProfileHighlight[];
  loginActivity: LoginActivityEntry[];
  onEditProfile: () => void;
  onOpenOwnerPanel: () => void;
  onOpenConnections: () => void;
  onOpenBioMusicPicker: () => void;
  onReturnPersonalOwner?: () => void;
  onSwitchedAccount?: (user: AuthUser) => void;
  onOpenQrShare: () => void;
  onOpenStoryComposer: () => void;
  onOpenHighlightComposer: () => void;
  onViewStories: (items: StoryItem[], startIdx: number, title?: string, highlightId?: string | null) => void;
  onOpenPhotoPost: (post: Post) => void;
  onOpenReel: (reelId: string) => void;
  onToggleFollow: (targetUserId: string) => void;
  onRemoveFollower?: (followerId: string) => void;
  onStartDirectChat?: (peer: AuthUser) => void;
  onReport: (target: ReportTarget) => void;
  onSettingsUpdated: () => void;
  onLockNow: () => void;
  onLogout: () => void;
}

export function ProfileView({
  user,
  accounts,
  posts,
  stories,
  highlights,
  loginActivity,
  onEditProfile,
  onOpenOwnerPanel,
  onOpenConnections,
  onOpenBioMusicPicker,
  onReturnPersonalOwner,
  onSwitchedAccount,
  onOpenQrShare,
  onOpenStoryComposer,
  onOpenHighlightComposer,
  onViewStories,
  onOpenPhotoPost,
  onOpenReel,
  onToggleFollow,
  onRemoveFollower,
  onStartDirectChat,
  onReport,
  onSettingsUpdated,
  onLockNow,
  onLogout,
}: ProfileViewProps) {
  const [tab, setTab] = useState<'posts' | 'reels' | 'saved'>('posts');
  const [bioPlaying, setBioPlaying] = useState(false);
  const [spotifyPlaying, setSpotifyPlaying] = useState(false);
  const [spotifyElapsed, setSpotifyElapsed] = useState(user.spotifyActivity.elapsedSec);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingExternalUrl, setPendingExternalUrl] = useState<string | null>(null);
  const [followModalTab, setFollowModalTab] = useState<'followers' | 'following' | null>(null);
  const [inspectingAccountId, setInspectingAccountId] = useState<string | null>(null);

  const inspectingAccount = accounts.find((a) => a.id === inspectingAccountId) ?? null;

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const myStories = stories.filter((s) => s.authorId === user.id);
  const myHighlights = highlights.filter((h) => h.ownerId === user.id);
  const hasStoryRing = myStories.length > 0;
  const safeHref = sanitizeExternalUrl(user.link);

  const stopAllAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    ambientPlayer.stop();
  };

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, []);

  useEffect(() => {
    setSpotifyElapsed(user.spotifyActivity.elapsedSec);
    setBioPlaying(false);
    setSpotifyPlaying(false);
    stopAllAudio();
  }, [user.id, user.bioSong?.id, user.spotifyActivity.title]);

  // Live timer for Spotify progress & Discord Gaming elapsed time
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
      if (spotifyPlaying) {
        setSpotifyElapsed((prev) =>
          prev + 1 >= user.spotifyActivity.durationSec ? 0 : prev + 1
        );
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [spotifyPlaying, user.spotifyActivity.durationSec]);

  const startTrackAudio = (
    previewUrl: string | undefined,
    startSec: number,
    kind: 'bio' | 'spotify',
    onEnd: () => void
  ) => {
    stopAllAudio();
    if (previewUrl) {
      if (!audioRef.current) audioRef.current = new Audio();
      audioRef.current.src = previewUrl;
      audioRef.current.currentTime = startSec;
      audioRef.current.onended = onEnd;
      void audioRef.current.play().catch(() => {
        ambientPlayer.start(kind);
      });
    } else {
      ambientPlayer.start(kind);
    }
  };

  const toggleBioSong = () => {
    if (!user.bioSong) return;
    if (bioPlaying) {
      setBioPlaying(false);
      stopAllAudio();
    } else {
      setSpotifyPlaying(false);
      setBioPlaying(true);
      startTrackAudio(user.bioSong.previewUrl, user.bioSong.startSec ?? 0, 'bio', () =>
        setBioPlaying(false)
      );
    }
  };

  const toggleSpotify = () => {
    if (spotifyPlaying) {
      setSpotifyPlaying(false);
      stopAllAudio();
    } else {
      setBioPlaying(false);
      setSpotifyPlaying(true);
      startTrackAudio(user.spotifyActivity.previewUrl, 0, 'spotify', () =>
        setSpotifyPlaying(false)
      );
    }
  };

  const connectedPlatforms = (user.connections || []).filter((c) => c.connected && c.showOnProfile);
  const spotifyConn = (user.connections || []).find((c) => c.platform === 'spotify');
  const showSpotifyCard = Boolean(spotifyConn?.connected && user.spotifyActivity.active);
  const activeGames = (user.connections || []).filter(
    (c) => c.platform !== 'spotify' && c.connected && c.playingNow && c.currentGame?.trim()
  );
  const returnOwner = user.isOfficial ? getOriginalCallerAccount(user) : null;
  const canReturnOwner = Boolean(user.isOfficial && getReturnOwnerId() && onReturnPersonalOwner);

  const myPosts = posts.filter((p) => p.authorId === user.id);
  const myReels = myPosts.filter((p) => p.kind === 'reel');
  const savedPosts = posts.filter((p) => p.savedByIds.includes(user.id));
  const gridItems = tab === 'posts' ? myPosts : tab === 'reels' ? myReels : savedPosts;

  const spotifyPct = Math.min(
    100,
    Math.max(0, (spotifyElapsed / Math.max(1, user.spotifyActivity.durationSec)) * 100)
  );

  return (
    <div className="pb-24">
      {/* Pure 100% Unobstructed Cover Banner (Zero Buttons Floating Over Banner) */}
      <div className="relative h-36 w-full overflow-hidden bg-surface-2">
        {user.banner ? (
          <img
            src={user.banner}
            alt="Profile banner"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-surface-2 to-bg" />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/75 via-transparent to-transparent" />
      </div>

      {/* Avatar cleanly in front of banner (z-20) + Story ring + (+) Story Upload + Status Thought-Bubble */}
      <div className="relative px-4">
        <div className="flex items-end justify-between">
          <div className="relative z-20 -mt-12 flex items-end gap-3">
            <div className="relative z-20">
              <button
                type="button"
                onClick={() =>
                  hasStoryRing
                    ? onViewStories(myStories, 0, user.name, null)
                    : onOpenStoryComposer()
                }
                aria-label={hasStoryRing ? 'View your story' : 'Add a story'}
                className="block rounded-full bg-[#0B0B0D] p-[3px] shadow-xl"
              >
                <Avatar
                  name={user.name}
                  src={user.avatar}
                  size={84}
                  ring={hasStoryRing}
                />
              </button>

              <button
                type="button"
                onClick={onOpenStoryComposer}
                aria-label="Post to Story"
                title="Post to Story"
                className="absolute bottom-0.5 right-0.5 z-30 flex h-7 w-7 items-center justify-center rounded-full bg-white text-black shadow-md ring-[3px] ring-[#0B0B0D] transition active:scale-95"
              >
                <Plus size={15} strokeWidth={2.6} />
              </button>
            </div>

            {(user.statusBubble.text || user.statusBubble.emoji) && (
              <button
                type="button"
                onClick={onEditProfile}
                className="relative mb-2 max-w-[210px] text-left"
              >
                <div className="relative rounded-2xl bg-surface-2 px-3 py-1.5 text-xs text-text shadow-md hairline">
                  <span className="mr-1.5">{user.statusBubble.emoji}</span>
                  <span className="text-text-2">{user.statusBubble.text}</span>
                </div>
                <span className="absolute -bottom-1.5 left-2 h-2 w-2 rounded-full bg-surface-2 hairline" />
                <span className="absolute -bottom-3 left-0.5 h-1.5 w-1.5 rounded-full bg-surface-2 hairline" />
              </button>
            )}
          </div>
        </div>

        {/* Name, Verified Checkmark, Custom PNG/GIF Badges, Handle & Real Follower/Following Counts */}
        <div className="mt-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-white">{user.name}</h1>
            <VerifiedBadge
              tier={user.badgeTier}
              verified={user.verified}
              isOfficial={user.isOfficial}
              size={17}
              holderHandle={user.handle}
            />
            {user.badges.map((badge) => (
              <span key={badge.id} title={badge.label} className="inline-flex items-center">
                <img
                  src={badge.dataUrl}
                  alt={badge.label}
                  className="h-5 w-5 rounded-sm object-contain"
                />
              </span>
            ))}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-2">
            <span>{user.handle}</span>
            {user.isOfficial && (
              <span className="rounded bg-up/15 px-1.5 py-0.5 text-[10px] font-semibold text-up">
                Oficial SYNQ
              </span>
            )}
            {user.settings?.privateAccount && (
              <span className="inline-flex items-center gap-1 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-text-2 hairline">
                <Lock size={9} /> Privada
              </span>
            )}
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setFollowModalTab('followers')}
              className="tabular-nums hover:text-white transition"
            >
              <strong className="font-semibold text-white">
                {formatCount(user.followersList.length)}
              </strong>{' '}
              followers
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setFollowModalTab('following')}
              className="tabular-nums hover:text-white transition"
            >
              <strong className="font-semibold text-white">
                {formatCount(user.followingList.length)}
              </strong>{' '}
              following
            </button>
          </div>

          {canReturnOwner && (
            <button
              type="button"
              onClick={() => onReturnPersonalOwner?.()}
              className="mt-2.5 flex items-center gap-1.5 rounded-full bg-up/15 px-3 py-1.5 text-[11px] font-semibold text-up hover:bg-up/25"
            >
              <ArrowLeftRight size={12} />
              Voltar para {returnOwner?.email || returnOwner?.handle || FOUNDER_EMAIL}
            </button>
          )}
        </div>

        {/* Written Bio + Safe Link */}
        {user.bio && (
          <p className="mt-3 text-sm leading-relaxed text-text">{user.bio}</p>
        )}
        {safeHref && (
          user.settings?.confirmExternalLinks ? (
            <button
              type="button"
              onClick={() => setPendingExternalUrl(safeHref)}
              className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-up hover:underline"
            >
              <ExternalLink size={12} />
              {displayDomain(safeHref)}
            </button>
          ) : (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-up hover:underline"
            >
              <ExternalLink size={12} />
              {displayDomain(safeHref)}
            </a>
          )
        )}

        {/* Connected Platform Badges */}
        {connectedPlatforms.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {connectedPlatforms.map((conn) => {
              const meta = PLATFORM_META[conn.platform];
              return (
                <button
                  key={conn.platform}
                  type="button"
                  onClick={onOpenConnections}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-surface-1 px-2.5 py-1 text-[11px] font-medium text-text hairline hover:bg-surface-2"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span className="text-text-2">{meta.label}:</span>
                  <span className="text-white">{conn.username || 'Linked'}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* WIDGET 1: Slim Instagram-Style Bio Song Player right below written bio */}
        {user.bioSong ? (
          <div className="mt-3.5 flex items-center gap-3 rounded-xl bg-surface-1 px-3 py-2 hairline">
            <button
              type="button"
              onClick={onOpenBioMusicPicker}
              aria-label="Change bio song"
              className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-surface-2"
            >
              <img
                src={user.bioSong.cover}
                alt={user.bioSong.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </button>

            <button
              type="button"
              onClick={onOpenBioMusicPicker}
              className="min-w-0 flex-1 text-left"
            >
              <div className="flex items-center gap-2">
                <span className="truncate text-xs font-semibold text-white">
                  {user.bioSong.title}
                </span>
                {user.bioSong.explicit && (
                  <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[2px] bg-white/20 text-[8px] font-bold text-white">
                    E
                  </span>
                )}
                {bioPlaying && (
                  <span className="flex h-3 items-end gap-[2px] shrink-0" aria-hidden="true">
                    <span className="animate-eq-1 h-3 w-[2px] rounded-full bg-up" />
                    <span className="animate-eq-2 h-3 w-[2px] rounded-full bg-up" />
                    <span className="animate-eq-3 h-3 w-[2px] rounded-full bg-up" />
                  </span>
                )}
              </div>
              <div className="truncate text-[11px] text-text-2">
                {user.bioSong.artist} · {user.bioSong.durationSec}s
              </div>
            </button>

            <button
              type="button"
              onClick={toggleBioSong}
              aria-label={bioPlaying ? 'Pause bio song' : 'Play bio song'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-white transition hover:bg-surface-3"
            >
              {bioPlaying ? <Pause size={14} /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenBioMusicPicker}
            className="mt-3.5 flex w-full items-center justify-between rounded-xl bg-surface-1 px-3.5 py-2.5 text-left text-xs text-text-2 hairline transition hover:bg-surface-2 hover:text-white"
          >
            <span className="flex items-center gap-2">
              <Music2 size={14} className="text-up" />
              Add Bio Song (Pesquisar músicas · 15s–30s)
            </span>
            <Plus size={14} />
          </button>
        )}

        {/* Action Row Below Bio & Bio Song: Edit Profile, Share Profile (QR), Settings Gear (⚙) */}
        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={onEditProfile}
            className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-xs font-semibold text-white hairline transition hover:bg-surface-3"
          >
            <Pencil size={13} />
            Edit Profile
          </button>

          <button
            type="button"
            onClick={onOpenQrShare}
            className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-xs font-semibold text-white hairline transition hover:bg-surface-3"
          >
            <QrCode size={13} />
            Share Profile
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Profile Settings"
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-surface-2 text-white hairline transition hover:bg-surface-3"
          >
            <Settings size={15} />
          </button>

          {canReturnOwner && (
            <button
              type="button"
              onClick={onReturnPersonalOwner}
              aria-label="Return to Personal Owner"
              title="Return Owner"
              className="flex h-[38px] shrink-0 items-center gap-1 rounded-xl bg-up px-3 text-[11px] font-semibold text-black"
            >
              <ArrowLeftRight size={12} />
              Return
            </button>
          )}
        </div>

        {/* Horizontal Highlights (+ New) Row */}
        <div className="mt-4">
          <div className="no-scrollbar flex items-start gap-3.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={onOpenHighlightComposer}
              className="flex shrink-0 flex-col items-center gap-1.5"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-1 text-text-2 hairline transition hover:bg-surface-2 hover:text-white">
                <Plus size={20} />
              </span>
              <span className="text-[11px] text-text-2">New</span>
            </button>

            {myHighlights.map((hl) => (
              <button
                key={hl.id}
                type="button"
                onClick={() => onViewStories(hl.items, 0, hl.title, hl.id)}
                className="flex shrink-0 flex-col items-center gap-1.5"
              >
                <span className="h-14 w-14 overflow-hidden rounded-full bg-surface-1 p-[2px] hairline">
                  <img
                    src={hl.coverUrl}
                    alt={hl.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-full object-cover"
                  />
                </span>
                <span className="max-w-[60px] truncate text-[11px] text-text-2">{hl.title}</span>
              </button>
            ))}
          </div>
        </div>

        {/* WIDGET 2: Discord "Listening to Spotify" Activity Card (shown when Spotify is linked & active) */}
        {showSpotifyCard && (
          <div className="mt-4 rounded-2xl bg-surface-1 p-3.5 hairline">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 text-up"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12S6.2 22.5 12 22.5 22.5 17.8 22.5 12 17.8 1.5 12 1.5zm4.8 15.1c-.2.3-.6.4-.9.2-2.5-1.5-5.6-1.9-9.3-1-.4.1-.7-.1-.8-.5-.1-.4.1-.7.5-.8 4-.9 7.5-.5 10.3 1.2.3.2.4.6.2.9zm1.3-2.9c-.2.4-.7.5-1.1.3-2.8-1.7-7.1-2.2-10.5-1.2-.4.1-.9-.1-1-.5-.1-.4.1-.9.5-1 3.9-1.2 8.6-.6 11.8 1.4.4.2.5.7.3 1zm.1-3c-3.4-2-9-2.2-12.2-1.2-.5.2-1-.1-1.2-.6-.2-.5.1-1 .6-1.2 3.7-1.1 9.9-.9 13.8 1.4.5.3.6.9.4 1.3-.3.5-.9.6-1.4.3z" />
                </svg>
                <span className="text-[11px] font-semibold tracking-wide text-text-2">
                  Listening to Spotify
                </span>
              </div>

              <button
                type="button"
                onClick={toggleSpotify}
                aria-label={spotifyPlaying ? 'Pause Spotify track' : 'Play Spotify track'}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-2 text-white transition hover:bg-surface-3"
              >
                {spotifyPlaying ? (
                  <Pause size={12} />
                ) : (
                  <Play size={12} fill="currentColor" className="ml-0.5" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <img
                src={user.spotifyActivity.cover}
                alt={user.spotifyActivity.album}
                referrerPolicy="no-referrer"
                className="h-14 w-14 shrink-0 rounded-xl object-cover hairline"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-white">
                  {user.spotifyActivity.title}
                </div>
                <div className="truncate text-xs text-text-2">
                  by {user.spotifyActivity.artist}
                </div>
                <div className="truncate text-[11px] text-text-3">
                  on {user.spotifyActivity.album}
                </div>
              </div>
            </div>

            <div className="mt-3">
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                  setSpotifyElapsed(Math.round(ratio * user.spotifyActivity.durationSec));
                }}
                className="h-1.5 w-full cursor-pointer overflow-hidden rounded-full bg-surface-3"
              >
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-300"
                  style={{ width: `${spotifyPct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] tabular-nums text-text-3">
                <span>{formatDuration(spotifyElapsed)}</span>
                <span>{formatDuration(user.spotifyActivity.durationSec)}</span>
              </div>
            </div>
          </div>
        )}

        {/* WIDGET 3: Discord Gaming Activity Cards ("Playing [Game Name] — Elapsed Time") */}
        {activeGames.map((gameConn) => {
          const meta = PLATFORM_META[gameConn.platform];
          const elapsedSec = gameConn.startedAt
            ? Math.max(0, Math.floor((nowMs - gameConn.startedAt) / 1000))
            : 0;
          return (
            <div
              key={gameConn.platform}
              className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-surface-1 p-3.5 hairline"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2 hairline"
                  style={{ color: meta.color }}
                >
                  <Gamepad2 size={20} />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold tracking-wide text-text-2">
                    Playing on {meta.label}
                  </div>
                  <div className="truncate text-sm font-semibold text-white">
                    {gameConn.currentGame}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-up">
                    {formatDuration(elapsedSec)} elapsed
                  </div>
                </div>
              </div>
              {gameConn.username && (
                <span className="shrink-0 text-[11px] text-text-3">{gameConn.username}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Profile Content Tabs */}
      <div className="mt-5 grid grid-cols-3 hairline-t hairline-b">
        <button
          onClick={() => setTab('posts')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 text-xs font-medium transition ${
            tab === 'posts' ? 'border-b-2 border-white text-white' : 'text-text-3 hover:text-text-2'
          }`}
        >
          <Grid3X3 size={15} />
          Posts
        </button>
        <button
          onClick={() => setTab('reels')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 text-xs font-medium transition ${
            tab === 'reels' ? 'border-b-2 border-white text-white' : 'text-text-3 hover:text-text-2'
          }`}
        >
          <Play size={14} fill={tab === 'reels' ? 'currentColor' : 'none'} />
          Reels
        </button>
        <button
          onClick={() => setTab('saved')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 text-xs font-medium transition ${
            tab === 'saved' ? 'border-b-2 border-white text-white' : 'text-text-3 hover:text-text-2'
          }`}
        >
          <Bookmark size={15} />
          Saved
        </button>
      </div>

      {/* 3-Column Grid */}
      {gridItems.length === 0 ? (
        <div className="py-12 text-center text-xs text-text-3">
          {tab === 'saved' ? 'No saved posts yet.' : 'No uploads yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-0.5 pt-0.5">
          {gridItems.map((item) => {
            const imgSrc =
              item.media?.posterUrl ||
              (item.media?.kind !== 'video' ? item.media?.dataUrl : undefined);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.kind === 'reel') onOpenReel(item.id);
                  else onOpenPhotoPost(item);
                }}
                className="relative aspect-square overflow-hidden bg-surface-1 text-left"
              >
                {imgSrc ? (
                  <img
                    src={imgSrc}
                    alt={item.caption || 'Grid item'}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : item.media?.kind === 'video' ? (
                  <video
                    src={item.media.dataUrl}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-surface-2 to-bg p-2 text-center">
                    <span className="line-clamp-3 text-[11px] font-medium text-text-2">
                      {item.caption || item.authorHandle}
                    </span>
                  </div>
                )}
                {item.kind === 'reel' && (
                  <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white">
                    <Play size={10} fill="currentColor" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Full Basic & Advanced Settings Sheet */}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        user={user}
        posts={posts}
        loginActivity={loginActivity}
        connectedCount={connectedPlatforms.length}
        onEditProfile={onEditProfile}
        onOpenOwnerPanel={onOpenOwnerPanel}
        onOpenConnections={onOpenConnections}
        onOpenQrShare={onOpenQrShare}
        onReturnPersonalOwner={onReturnPersonalOwner}
        onSwitchedAccount={onSwitchedAccount}
        onReport={onReport}
        onSettingsUpdated={onSettingsUpdated}
        onLockNow={onLockNow}
        onLogout={onLogout}
      />

      {/* Safe External Link Warning Modal */}
      {pendingExternalUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-5 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-3 rounded-2xl bg-surface-1 p-5 hairline">
            <div className="flex items-center gap-2 text-xs font-semibold text-up">
              <ExternalLink size={14} />
              Verificação de Link Externo
            </div>
            <p className="text-xs leading-relaxed text-text-2">
              Você está saindo da SYNQ para acessar:
            </p>
            <div className="break-all rounded-xl bg-surface-2 px-3 py-2 font-mono text-[11px] text-white hairline">
              {pendingExternalUrl}
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingExternalUrl(null)}
                className="flex-1 rounded-full bg-surface-2 py-2 text-xs font-semibold text-white"
              >
                Cancelar
              </button>
              <a
                href={pendingExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setPendingExternalUrl(null)}
                className="flex-1 rounded-full bg-white py-2 text-center text-xs font-semibold text-black"
              >
                Continuar
              </a>
            </div>
          </div>
        </div>
      )}

      <FollowListSheet
        open={followModalTab !== null}
        onClose={() => setFollowModalTab(null)}
        targetUser={user}
        initialTab={followModalTab ?? 'followers'}
        currentUser={user}
        accounts={accounts}
        onToggleFollow={onToggleFollow}
        onRemoveFollower={onRemoveFollower}
        onSelectAccount={(acct) => setInspectingAccountId(acct.id)}
      />

      <UserProfileSheet
        open={Boolean(inspectingAccount)}
        onClose={() => setInspectingAccountId(null)}
        account={inspectingAccount}
        currentUser={user}
        accounts={accounts}
        posts={posts}
        onToggleFollow={onToggleFollow}
        onStartDirectChat={(peer) => onStartDirectChat?.(peer)}
        onOpenPhotoPost={onOpenPhotoPost}
        onOpenReel={onOpenReel}
        onSelectAccount={(acct) => setInspectingAccountId(acct.id)}
      />
    </div>
  );
}
