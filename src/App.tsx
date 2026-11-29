import { useEffect, useState } from 'react';
import { Ban, Home, LogOut, MessageCircle, TrendingUp, User } from 'lucide-react';
import {
  canAccessFounderDashboard,
  createChatThread,
  deletePost,
  getAccounts,
  getBrandName,
  getChatNotes,
  getChats,
  getCommunityRequests,
  getCryptoAssets,
  getCurrentUser,
  getHighlights,
  getLoginActivity,
  getNotifications,
  getPosts,
  getReports,
  getSentinelaAlerts,
  getStories,
  markChatRead,
  returnFromOfficialAccount,
  saveCryptoAssets,
  sendChatMessage,
  setCurrentUserId,
  toggleCryptoStar,
  toggleFollowUser,
  togglePostLike,
  togglePostSave,
  updateUser,
  type AuthUser,
  type ChatNote,
  type ChatThread,
  type CommunityRequest,
  type CryptoAsset,
  type LoginActivityEntry,
  type NotificationItem,
  type Post,
  type PreparedMedia,
  type ProfileHighlight,
  type ReportEntry,
  type SentinelaAlert,
  type StoryItem,
} from '@/store';
import { LoginView } from '@/components/LoginView';
import { FeedView } from '@/components/FeedView';
import { ReelsView } from '@/components/ReelsView';
import { ChatView } from '@/components/ChatView';
import { CryptoView } from '@/components/CryptoView';
import { ProfileView } from '@/components/ProfileView';
import { Composer } from '@/components/Composer';
import { CommentSheet } from '@/components/CommentSheet';
import { EditProfileSheet } from '@/components/EditProfileSheet';
import { OwnerPanelSheet } from '@/components/OwnerPanelSheet';
import { ConnectionsSheet } from '@/components/ConnectionsSheet';
import { MusicPickerSheet } from '@/components/MusicPickerSheet';
import { QrShareModal } from '@/components/QrShareModal';
import { PhotoPostModal } from '@/components/PhotoPostModal';
import { ReportModal, type ReportTarget } from '@/components/ReportModal';
import { WatchPartyModal } from '@/components/WatchPartyModal';
import { CallOverlay, type ActiveCallSession } from '@/components/CallOverlay';
import { NotificationsSheet } from '@/components/NotificationsSheet';
import { AppLockScreen } from '@/components/AppLockScreen';
import {
  HighlightComposerSheet,
  StoryComposerSheet,
  StoryViewerModal,
} from '@/components/StoryModals';

type TabKey = 'feed' | 'reels' | 'chat' | 'crypto' | 'profile';

function MinimalPlayIcon({ active }: { active: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill={active ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={active ? '1.6' : '1.9'}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 5.25a1 1 0 0 1 1.52-.85l10.25 6.75a1 1 0 0 1 0 1.7L8.52 19.6A1 1 0 0 1 7 18.75V5.25Z" />
    </svg>
  );
}

export default function App() {
  const [accounts, setAccounts] = useState<AuthUser[]>(() => getAccounts());
  const [user, setUser] = useState<AuthUser | null>(() => getCurrentUser());
  const [tab, setTab] = useState<TabKey>('profile');

  const [posts, setPosts] = useState<Post[]>(() => getPosts());
  const [stories, setStories] = useState<StoryItem[]>(() => getStories());
  const [highlights, setHighlights] = useState<ProfileHighlight[]>(() => getHighlights());
  const [chats, setChats] = useState<ChatThread[]>(() => getChats());
  const [chatNotes, setChatNotes] = useState<ChatNote[]>(() => getChatNotes());
  const [crypto, setCrypto] = useState<CryptoAsset[]>(() => getCryptoAssets());
  const [reports, setReports] = useState<ReportEntry[]>(() => getReports());
  const [requests, setRequests] = useState<CommunityRequest[]>(() => getCommunityRequests());
  const [sentinelaAlerts, setSentinelaAlerts] = useState<SentinelaAlert[]>(() => getSentinelaAlerts());
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => getNotifications());
  const [loginActivity, setLoginActivity] = useState<LoginActivityEntry[]>(() => getLoginActivity());

  const [composerOpen, setComposerOpen] = useState(false);
  const [composerKind, setComposerKind] = useState<'reel' | 'post'>('post');
  const [composerNiche, setComposerNiche] = useState<string>('');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [photoPostId, setPhotoPostId] = useState<string | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [bioMusicPickerOpen, setBioMusicPickerOpen] = useState(false);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [highlightComposerOpen, setHighlightComposerOpen] = useState(false);
  const [ownerPanelOpen, setOwnerPanelOpen] = useState(false);
  const [qrShareOpen, setQrShareOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const [targetReelId, setTargetReelId] = useState<string | null>(null);
  const [appLocked, setAppLocked] = useState<boolean>(() => {
    const initial = getCurrentUser();
    return Boolean(initial?.settings?.appLockEnabled && initial.security?.pinHash);
  });

  const [watchParty, setWatchParty] = useState<{
    open: boolean;
    roomId: string;
    title: string;
    initialVideoUrl?: string;
  }>({ open: false, roomId: 'cinema', title: 'Watch Party' });

  const [storyViewer, setStoryViewer] = useState<{
    open: boolean;
    items: StoryItem[];
    index: number;
    title?: string;
    highlightId?: string | null;
  }>({ open: false, items: [], index: 0, highlightId: null });

  const refreshAll = () => {
    setAccounts(getAccounts());
    setUser(getCurrentUser());
    setPosts(getPosts());
    setStories(getStories());
    setHighlights(getHighlights());
    setChats(getChats());
    setChatNotes(getChatNotes());
    setReports(getReports());
    setRequests(getCommunityRequests());
    setSentinelaAlerts(getSentinelaAlerts());
    setNotifications(getNotifications());
    setLoginActivity(getLoginActivity());
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCrypto((prev) => {
        const next = prev.map((asset) => {
          const drift = (Math.random() - 0.485) * 0.004;
          const nextPrice = Math.max(0.0001, asset.price * (1 + drift));
          const nextChange = Number((asset.change24h + drift * 100).toFixed(2));
          const nextSpark = [...asset.sparkline.slice(1), Number(nextPrice.toFixed(4))];
          return {
            ...asset,
            price: nextPrice,
            change24h: nextChange,
            sparkline: nextSpark,
          };
        });
        saveCryptoAssets(next);
        return next;
      });
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  // Auto-lock after inactivity when appLockTimeoutSec > 0
  useEffect(() => {
    const timeoutSec = user?.settings?.appLockTimeoutSec ?? 0;
    const lockActive = Boolean(user?.settings?.appLockEnabled && user.security?.pinHash);
    if (!user || !lockActive || timeoutSec === 0 || appLocked) return;

    let timer = window.setTimeout(() => setAppLocked(true), timeoutSec * 1000);
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAppLocked(true), timeoutSec * 1000);
    };
    window.addEventListener('pointerdown', resetTimer, { passive: true });
    window.addEventListener('keydown', resetTimer, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', resetTimer);
      window.removeEventListener('keydown', resetTimer);
    };
  }, [user?.id, user?.settings?.appLockEnabled, user?.settings?.appLockTimeoutSec, user?.security?.pinHash, appLocked]);

  const handleLogout = () => {
    setOwnerPanelOpen(false);
    setAppLocked(false);
    setCurrentUserId(null);
    setUser(null);
  };

  // Login screen (zero fake accounts, zero PINs)
  if (!user) {
    return (
      <div className="min-h-dvh bg-[#0B0B0D]">
        <LoginView
          onSuccess={(u) => {
            setUser(u);
            setAppLocked(Boolean(u.settings?.appLockEnabled && u.security?.pinHash));
            refreshAll();
          }}
        />
      </div>
    );
  }

  if (appLocked && user.settings?.appLockEnabled && user.security?.pinHash) {
    return (
      <AppLockScreen
        user={user}
        onUnlocked={() => {
          setAppLocked(false);
          refreshAll();
        }}
        onLogout={handleLogout}
      />
    );
  }

  const ownerPanelEl = canAccessFounderDashboard(user) ? (
    <OwnerPanelSheet
      open={ownerPanelOpen}
      onClose={() => setOwnerPanelOpen(false)}
      currentUser={user}
      accounts={accounts}
      reports={reports}
      requests={requests}
      sentinelaAlerts={sentinelaAlerts}
      onRefresh={refreshAll}
      onSwitchedAccount={(switched) => {
        setUser(switched);
        refreshAll();
      }}
    />
  ) : null;

  // Suspended / Banned Account Screen (Zero admin triggers exposed here)
  if (user.suspended) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center bg-[#0B0B0D] px-6 text-center text-text">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-down/15 text-down">
          <Ban size={28} />
        </div>
        <h1 className="mt-4 text-xl font-bold text-white">Account Suspended</h1>
        <p className="mt-2 text-sm text-text-2">
          {user.handle} has been suspended by {getBrandName()} administration.
        </p>
        {user.suspendedReason && (
          <p className="mt-2 rounded-xl bg-surface-1 px-4 py-2 text-xs text-text-3 hairline">
            Reason: {user.suspendedReason}
          </p>
        )}
        <div className="mt-6 flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-black"
          >
            <LogOut size={16} />
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  const reels = posts.filter((p) => p.kind === 'reel' || p.media?.kind === 'video');
  const commentPost = posts.find((p) => p.id === commentPostId) ?? null;
  const photoPost = posts.find((p) => p.id === photoPostId) ?? null;
  const unreadTotal = chats.reduce((acc, c) => acc + c.unread, 0);
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const handleToggleLike = (postId: string) => {
    setPosts(togglePostLike(postId, user.id));
  };

  const handleToggleSave = (postId: string) => {
    setPosts(togglePostSave(postId, user.id));
  };

  const handleDeletePost = (postId: string) => {
    setPosts(deletePost(postId));
  };

  const handleToggleFollow = (targetUserId: string) => {
    toggleFollowUser(user.id, targetUserId);
    refreshAll();
  };

  const handleOpenReel = (reelId: string) => {
    setTargetReelId(reelId);
    setTab('reels');
  };

  const handleSendChat = (chatId: string, text: string, media?: PreparedMedia) => {
    setChats(sendChatMessage(chatId, user.id, user.name, text, media));
  };

  const handleMarkChatRead = (chatId: string) => {
    setChats(markChatRead(chatId));
  };

  const handleToggleCryptoStar = (id: string) => {
    setCrypto(toggleCryptoStar(id));
  };

  return (
    <div className="min-h-dvh bg-[#070709] text-text">
      <div className="relative mx-auto min-h-dvh w-full max-w-md bg-[#0B0B0D] sm:border-x sm:border-white/[0.06]">
        <main className="min-h-dvh">
          {tab === 'feed' && (
            <FeedView
              user={user}
              accounts={accounts}
              posts={posts}
              stories={stories}
              unreadNotifications={unreadNotifs}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onToggleFollow={handleToggleFollow}
              onStartDirectChat={(peer) => {
                const thread = createChatThread({ currentUserId: user.id, peer });
                refreshAll();
                setActiveChatId(thread.id);
                setTab('chat');
              }}
              onOpenComments={(p) => setCommentPostId(p.id)}
              onOpenPhotoPost={(p) => setPhotoPostId(p.id)}
              onDeletePost={handleDeletePost}
              onReport={(target) => setReportTarget(target)}
              onOpenComposer={(defaultKind = 'post', defaultNiche = '') => {
                setComposerKind(defaultKind);
                setComposerNiche(defaultNiche);
                setComposerOpen(true);
              }}
              onOpenStoryComposer={() => setStoryComposerOpen(true)}
              onOpenNotifications={() => setNotificationsOpen(true)}
              onViewStories={(items, index, title) =>
                setStoryViewer({ open: true, items, index, title, highlightId: null })
              }
              onOpenReel={handleOpenReel}
            />
          )}

          {tab === 'reels' && (
            <ReelsView
              user={user}
              reels={reels}
              initialReelId={targetReelId}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onOpenComments={(p) => setCommentPostId(p.id)}
              onOpenComposer={() => {
                setComposerKind('reel');
                setComposerOpen(true);
              }}
              onDeletePost={handleDeletePost}
              onReport={(target) => setReportTarget(target)}
            />
          )}

          {tab === 'chat' && (
            <ChatView
              user={user}
              accounts={accounts}
              chats={chats}
              chatNotes={chatNotes}
              requests={requests}
              onSendMessage={handleSendChat}
              onMarkRead={handleMarkChatRead}
              onStartCall={(call) => setActiveCall(call)}
              onOpenWatchParty={(roomId, title, initialVideoUrl) =>
                setWatchParty({ open: true, roomId, title, initialVideoUrl })
              }
              onChatsChanged={refreshAll}
              onRequestsChanged={refreshAll}
              onReport={(target) => setReportTarget(target)}
              initialChatId={activeChatId}
            />
          )}

          {tab === 'crypto' && (
            <CryptoView assets={crypto} onToggleStar={handleToggleCryptoStar} />
          )}

          {tab === 'profile' && (
            <ProfileView
              user={user}
              accounts={accounts}
              posts={posts}
              stories={stories}
              highlights={highlights}
              loginActivity={loginActivity}
              onEditProfile={() => setEditProfileOpen(true)}
              onOpenOwnerPanel={() => setOwnerPanelOpen(true)}
              onOpenConnections={() => setConnectionsOpen(true)}
              onOpenBioMusicPicker={() => setBioMusicPickerOpen(true)}
              onReturnPersonalOwner={() => {
                const owner = returnFromOfficialAccount();
                if (owner) {
                  setUser(owner);
                  refreshAll();
                }
              }}
              onSwitchedAccount={(u) => {
                setUser(u);
                refreshAll();
              }}
              onOpenQrShare={() => setQrShareOpen(true)}
              onOpenStoryComposer={() => setStoryComposerOpen(true)}
              onOpenHighlightComposer={() => setHighlightComposerOpen(true)}
              onViewStories={(items, index, title, highlightId = null) =>
                setStoryViewer({ open: true, items, index, title, highlightId })
              }
              onOpenPhotoPost={(p) => setPhotoPostId(p.id)}
              onOpenReel={handleOpenReel}
              onToggleFollow={handleToggleFollow}
              onRemoveFollower={(followerId) => {
                toggleFollowUser(followerId, user.id);
                refreshAll();
              }}
              onStartDirectChat={(peer) => {
                const thread = createChatThread({ currentUserId: user.id, peer });
                refreshAll();
                setActiveChatId(thread.id);
                setTab('chat');
              }}
              onReport={(target) => setReportTarget(target)}
              onSettingsUpdated={refreshAll}
              onLockNow={() => setAppLocked(true)}
              onLogout={handleLogout}
            />
          )}
        </main>

        {/* Fixed Bottom Navigation Bar */}
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 left-1/2 z-40 grid h-16 w-full max-w-md -translate-x-1/2 grid-cols-5 items-center bg-[#0B0B0D]/95 px-2 backdrop-blur-lg hairline-t"
        >
          <button
            onClick={() => setTab('feed')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition whitespace-nowrap shrink-0 ${
              tab === 'feed' ? 'text-white' : 'text-text-3 hover:text-text-2'
            }`}
          >
            <Home size={20} strokeWidth={tab === 'feed' ? 2.2 : 1.75} />
            <span className="text-[10px] font-medium">Feed</span>
          </button>

          <button
            onClick={() => {
              setTargetReelId(null);
              setTab('reels');
            }}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition whitespace-nowrap shrink-0 ${
              tab === 'reels' ? 'text-white' : 'text-text-3 hover:text-text-2'
            }`}
          >
            <MinimalPlayIcon active={tab === 'reels'} />
            <span className="text-[10px] font-medium">Reels</span>
          </button>

          <button
            onClick={() => setTab('chat')}
            className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 transition whitespace-nowrap shrink-0 ${
              tab === 'chat' ? 'text-white' : 'text-text-3 hover:text-text-2'
            }`}
          >
            <div className="relative">
              <MessageCircle size={20} strokeWidth={tab === 'chat' ? 2.2 : 1.75} />
              {unreadTotal > 0 && (
                <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[9px] font-bold text-black tabular-nums">
                  {unreadTotal}
                </span>
              )}
            </div>
            <span className="text-[10px] font-medium">Chat</span>
          </button>

          <button
            onClick={() => setTab('crypto')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition whitespace-nowrap shrink-0 ${
              tab === 'crypto' ? 'text-white' : 'text-text-3 hover:text-text-2'
            }`}
          >
            <TrendingUp size={20} strokeWidth={tab === 'crypto' ? 2.2 : 1.75} />
            <span className="text-[10px] font-medium">Crypto</span>
          </button>

          <button
            onClick={() => setTab('profile')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition whitespace-nowrap shrink-0 ${
              tab === 'profile' ? 'text-white' : 'text-text-3 hover:text-text-2'
            }`}
          >
            <User size={20} strokeWidth={tab === 'profile' ? 2.2 : 1.75} />
            <span className="text-[10px] font-medium">Profile</span>
          </button>
        </nav>

        {/* Modals & Overlays */}
        <Composer
          open={composerOpen}
          onClose={() => {
            setComposerOpen(false);
            setComposerNiche('');
          }}
          user={user}
          defaultKind={composerKind}
          defaultNiche={composerNiche}
          onPosted={refreshAll}
        />

        <PhotoPostModal
          post={photoPost}
          user={user}
          onClose={() => setPhotoPostId(null)}
          onToggleLike={handleToggleLike}
          onToggleSave={handleToggleSave}
          onOpenComments={(p) => setCommentPostId(p.id)}
          onDeletePost={handleDeletePost}
          onReport={(target) => setReportTarget(target)}
        />

        <CommentSheet
          open={Boolean(commentPost)}
          onClose={() => setCommentPostId(null)}
          post={commentPost}
          user={user}
          onChanged={refreshAll}
        />

        <EditProfileSheet
          open={editProfileOpen}
          onClose={() => setEditProfileOpen(false)}
          user={user}
          onSaved={() => refreshAll()}
        />

        <ConnectionsSheet
          open={connectionsOpen}
          onClose={() => setConnectionsOpen(false)}
          user={user}
          onSaved={() => refreshAll()}
        />

        <MusicPickerSheet
          open={bioMusicPickerOpen}
          onClose={() => setBioMusicPickerOpen(false)}
          title="Bio Song (Pesquisar músicas)"
          onSelect={(track) => {
            updateUser(user.id, { bioSong: track });
            refreshAll();
          }}
        />

        <StoryComposerSheet
          open={storyComposerOpen}
          onClose={() => setStoryComposerOpen(false)}
          user={user}
          onCreated={refreshAll}
        />

        <HighlightComposerSheet
          open={highlightComposerOpen}
          onClose={() => setHighlightComposerOpen(false)}
          user={user}
          onCreated={refreshAll}
        />

        <StoryViewerModal
          open={storyViewer.open}
          items={storyViewer.items}
          initialIndex={storyViewer.index}
          title={storyViewer.title}
          highlightId={storyViewer.highlightId}
          currentUser={user}
          onClose={() => setStoryViewer((s) => ({ ...s, open: false }))}
          onViewed={refreshAll}
          onDeleted={refreshAll}
          onReply={(story, text) => {
            const peerThread = chats.find((c) => !c.isGroup && c.peerId === story.authorId);
            if (peerThread) {
              sendChatMessage(peerThread.id, user.id, user.name, `Story reply: ${text}`);
            }
            refreshAll();
          }}
          onReport={(target) => setReportTarget(target)}
        />

        <QrShareModal
          open={qrShareOpen}
          onClose={() => setQrShareOpen(false)}
          user={user}
        />

        <NotificationsSheet
          open={notificationsOpen}
          onClose={() => setNotificationsOpen(false)}
          notifications={notifications}
          onRefresh={refreshAll}
        />

        <ReportModal
          open={Boolean(reportTarget)}
          target={reportTarget}
          reporter={user}
          onClose={() => setReportTarget(null)}
          onSubmitted={refreshAll}
        />

        <WatchPartyModal
          open={watchParty.open}
          roomId={watchParty.roomId}
          roomTitle={watchParty.title}
          initialVideoUrl={watchParty.initialVideoUrl}
          user={user}
          participants={accounts
            .filter((a) => !a.suspended && !a.isOfficial)
            .slice(0, 4)
            .map((a) => ({
              id: a.id,
              name: a.name,
              handle: a.handle,
              avatar: a.avatar,
              sessionIp: a.lastSessionIp,
            }))}
          onSentinelaTriggered={refreshAll}
          onClose={() => setWatchParty((w) => ({ ...w, open: false }))}
        />

        <CallOverlay call={activeCall} onEnd={() => setActiveCall(null)} />

        {ownerPanelEl}
      </div>
    </div>
  );
}

