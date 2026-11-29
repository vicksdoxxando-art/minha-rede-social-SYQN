import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { formatDuration } from '@/utils/format';

export interface ActiveCallSession {
  peerName: string;
  peerAvatar?: string;
  video: boolean;
}

interface CallOverlayProps {
  call: ActiveCallSession | null;
  onEnd: () => void;
}

export function CallOverlay({ call, onEnd }: CallOverlayProps) {
  const [callSec, setCallSec] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [camOn, setCamOn] = useState(call?.video ?? false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [pipMinimized, setPipMinimized] = useState(false);
  const [mediaNotice, setMediaNotice] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!call) {
      setCallSec(0);
      setPipMinimized(false);
      setScreenSharing(false);
      return;
    }
    setCamOn(call.video);
    const timer = window.setInterval(() => setCallSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [call]);

  // Real getUserMedia camera/audio acquisition
  useEffect(() => {
    if (!call) return;
    let active = true;

    const startMedia = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setMediaNotice('Camera/mic preview unavailable in this browser');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: call.video,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current && !screenSharing) {
          videoRef.current.srcObject = stream;
        }
        setMediaNotice('');
      } catch {
        setMediaNotice('Audio/camera permission declined — simulated call active');
      }
    };

    void startMedia();

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    };
  }, [call]);

  // Sync mute & camera track states
  useEffect(() => {
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }, [muted]);

  useEffect(() => {
    streamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = camOn;
    });
  }, [camOn]);

  const toggleScreenShare = async () => {
    if (screenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenSharing(false);
      if (videoRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      return;
    }

    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        setMediaNotice('Screen sharing not supported on this device');
        return;
      }
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      screenStreamRef.current = displayStream;
      setScreenSharing(true);
      setMediaNotice('Screen share live');
      if (videoRef.current) {
        videoRef.current.srcObject = displayStream;
      }
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setScreenSharing(false);
        if (videoRef.current) {
          videoRef.current.srcObject = streamRef.current;
        }
      });
    } catch {
      setMediaNotice('Screen share cancelled');
    }
  };

  if (!call) return null;

  // Picture-in-Picture Floating Mini-Player
  if (pipMinimized) {
    return (
      <div className="fixed bottom-20 right-4 z-50 w-44 overflow-hidden rounded-2xl bg-surface-1 shadow-2xl hairline">
        <div className="relative h-28 w-full bg-black">
          {(camOn || screenSharing) && streamRef.current ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Avatar name={call.peerName} src={call.peerAvatar} size={48} ring speaking={!muted} />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/90 to-transparent px-2.5 py-1.5">
            <span className="truncate font-mono text-[10px] text-white tabular-nums">
              {formatDuration(callSec)}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPipMinimized(false)}
                aria-label="Expand call"
                className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-white"
              >
                <Maximize2 size={11} />
              </button>
              <button
                type="button"
                onClick={onEnd}
                aria-label="End call"
                className="flex h-6 w-6 items-center justify-center rounded-full bg-down text-white"
              >
                <PhoneOff size={11} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 mx-auto flex w-full max-w-md flex-col justify-between bg-[#0B0B0D]/95 px-5 py-8 backdrop-blur-xl">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-up">
            {screenSharing
              ? 'Screen Share Active'
              : camOn
                ? 'Encrypted Video Call'
                : 'Encrypted Voice Call'}
          </p>
          <h2 className="mt-1 text-xl font-bold text-white">{call.peerName}</h2>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-text-2">
            {formatDuration(callSec)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPipMinimized(true)}
          aria-label="Picture in Picture mini-player"
          className="flex h-10 items-center gap-1.5 rounded-full bg-surface-2 px-3 text-xs font-medium text-white hairline hover:bg-surface-3"
        >
          <Minimize2 size={14} />
          Mini-Player
        </button>
      </div>

      {/* Camera / Screen Share Viewport */}
      <div className="relative my-4 flex flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl bg-black hairline">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover ${
            camOn || screenSharing ? 'block' : 'hidden'
          }`}
        />

        {!camOn && !screenSharing && (
          <div className="flex flex-col items-center gap-4 p-6 text-center">
            <Avatar name={call.peerName} src={call.peerAvatar} size={112} ring speaking={!muted} />
          </div>
        )}

        {mediaNotice && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 text-[11px] text-text-2 whitespace-nowrap">
            {mediaNotice}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3.5">
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? 'Unmute mic' : 'Mute mic'}
          className={`flex h-13 w-13 items-center justify-center rounded-full hairline transition ${
            muted ? 'bg-white text-black' : 'bg-surface-2 text-white'
          }`}
        >
          {muted ? <MicOff size={20} /> : <Mic size={20} />}
        </button>

        <button
          type="button"
          onClick={() => setCamOn((v) => !v)}
          aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
          className={`flex h-13 w-13 items-center justify-center rounded-full hairline transition ${
            !camOn ? 'bg-surface-2 text-text-3' : 'bg-white text-black'
          }`}
        >
          {camOn ? <Video size={20} /> : <VideoOff size={20} />}
        </button>

        <button
          type="button"
          onClick={toggleScreenShare}
          aria-label={screenSharing ? 'Stop screen share' : 'Share screen'}
          className={`flex h-13 w-13 items-center justify-center rounded-full hairline transition ${
            screenSharing ? 'bg-up text-black' : 'bg-surface-2 text-white'
          }`}
        >
          {screenSharing ? <MonitorOff size={20} /> : <Monitor size={20} />}
        </button>

        <button
          type="button"
          onClick={() => setSpeaker((s) => !s)}
          aria-label="Toggle speaker"
          className={`flex h-13 w-13 items-center justify-center rounded-full hairline transition ${
            speaker ? 'bg-surface-2 text-white' : 'bg-surface-1 text-text-3'
          }`}
        >
          <Volume2 size={20} />
        </button>

        <button
          type="button"
          onClick={onEnd}
          aria-label="End call"
          className="flex h-13 w-13 items-center justify-center rounded-full bg-down text-white transition active:scale-95"
        >
          <PhoneOff size={20} />
        </button>
      </div>
    </div>
  );
}
