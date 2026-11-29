import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Film,
  Image as ImageIcon,
  Music2,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Video,
  X,
} from 'lucide-react';
import {
  prepareFile,
  type MusicTrack,
  type PreparedMedia,
  type TextOverlayItem,
} from '@/store';
import { MusicPickerSheet } from '@/components/MusicPickerSheet';

export interface MediaFilterPreset {
  id: string;
  label: string;
  css: string;
}

export const MEDIA_FILTERS: MediaFilterPreset[] = [
  { id: 'normal', label: 'Normal', css: 'none' },
  { id: 'paris', label: 'Paris', css: 'saturate(1.18) brightness(1.06) contrast(0.96)' },
  { id: 'oslo', label: 'Oslo B&W', css: 'grayscale(1) contrast(1.22)' },
  { id: 'tokyo', label: 'Tokyo Neon', css: 'saturate(1.45) contrast(1.14) hue-rotate(-8deg)' },
  { id: 'vintage', label: 'Vintage', css: 'sepia(0.38) contrast(0.94) brightness(1.03)' },
  { id: 'sunset', label: 'Warm Sunset', css: 'sepia(0.24) saturate(1.35) brightness(1.04)' },
  { id: 'cinema', label: 'Cinema', css: 'contrast(1.24) saturate(0.86) brightness(0.95)' },
];

const OVERLAY_COLORS = ['#FFFFFF', '#00D18F', '#F59E0B', '#EF4444', '#60A5FA'];

interface MediaCaptureEditorProps {
  initialMode?: 'foto' | 'boomerang' | 'reels';
  allowVideo?: boolean;
  onConfirm: (result: { media: PreparedMedia; music?: MusicTrack; mode: 'foto' | 'boomerang' | 'reels' }) => void;
  onCancel?: () => void;
  confirmLabel?: string;
}

export function MediaCaptureEditor({
  initialMode = 'foto',
  allowVideo = true,
  onConfirm,
  confirmLabel = 'Apply Media',
}: MediaCaptureEditorProps) {
  const [sourceTab, setSourceTab] = useState<'camera' | 'gallery'>('camera');
  const [captureMode, setCaptureMode] = useState<'foto' | 'boomerang' | 'reels'>(initialMode);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [filterId, setFilterId] = useState<string>('normal');

  const [camError, setCamError] = useState('');
  const [recording, setRecording] = useState(false);
  const [boomerangProgress, setBoomerangProgress] = useState(0);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [busy, setBusy] = useState(false);

  // Editor state after capture or upload
  const [draftMedia, setDraftMedia] = useState<PreparedMedia | null>(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [overlays, setOverlays] = useState<TextOverlayItem[]>([]);
  const [textDraft, setTextDraft] = useState('');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [addingText, setAddingText] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [music, setMusic] = useState<MusicTrack | undefined>(undefined);
  const [musicPickerOpen, setMusicPickerOpen] = useState(false);
  const [editorTool, setEditorTool] = useState<'filters' | 'adjust' | 'text'>('filters');

  const videoPreviewRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const activeFilter = MEDIA_FILTERS.find((f) => f.id === filterId) ?? MEDIA_FILTERS[0];
  const combinedFilterCss = [
    activeFilter.css !== 'none' ? activeFilter.css : '',
    brightness !== 100 ? `brightness(${brightness / 100})` : '',
    contrast !== 100 ? `contrast(${contrast / 100})` : '',
  ]
    .filter(Boolean)
    .join(' ') || 'none';

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (sourceTab !== 'camera' || draftMedia) {
      stopCamera();
      return;
    }

    let cancelled = false;
    setCamError('');

    const initCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCamError('Camera not available in this browser. Switch to Gallery.');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1080 }, height: { ideal: 1440 } },
          audio: captureMode === 'reels',
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
          await videoPreviewRef.current.play().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setCamError('Camera access denied or unavailable. Use Gallery upload.');
        }
      }
    };

    void initCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [sourceTab, facingMode, captureMode, draftMedia]);

  useEffect(() => {
    if (!recording || captureMode !== 'reels') return;
    const t = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording, captureMode]);

  const capturePhoto = () => {
    const vid = videoPreviewRef.current;
    if (!vid || !vid.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.filter = activeFilter.css;
    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);

    setDraftMedia({
      kind: 'image',
      dataUrl: canvas.toDataURL('image/jpeg', 0.9),
      mimeType: 'image/jpeg',
      name: `camera_${Date.now()}.jpg`,
      exifStripped: true,
      filter: filterId,
    });
  };

  const captureBoomerang = async () => {
    const vid = videoPreviewRef.current;
    if (!vid || !vid.videoWidth || busy) return;
    setBusy(true);
    setBoomerangProgress(5);

    const width = Math.min(540, vid.videoWidth);
    const height = Math.round((vid.videoHeight / vid.videoWidth) * width);
    const offCanvas = document.createElement('canvas');
    offCanvas.width = width;
    offCanvas.height = height;
    const offCtx = offCanvas.getContext('2d');
    if (!offCtx) {
      setBusy(false);
      return;
    }

    const frames: ImageData[] = [];
    const totalFrames = 12;
    const stepMs = 120; // 1.44s rapid burst

    for (let i = 0; i < totalFrames; i++) {
      offCtx.save();
      offCtx.filter = activeFilter.css;
      if (facingMode === 'user') {
        offCtx.translate(width, 0);
        offCtx.scale(-1, 1);
      }
      offCtx.drawImage(vid, 0, 0, width, height);
      offCtx.restore();
      frames.push(offCtx.getImageData(0, 0, width, height));
      setBoomerangProgress(Math.round(((i + 1) / totalFrames) * 70));
      await new Promise((r) => setTimeout(r, stepMs));
    }

    // Forward + backward ping-pong sequence (twice for clean loop)
    const sequence = [
      ...frames,
      ...frames.slice(1, -1).reverse(),
      ...frames,
      ...frames.slice(1, -1).reverse(),
    ];

    try {
      const stream = offCanvas.captureStream(16);
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
          ? 'video/webm;codecs=vp8'
          : 'video/webm',
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<string>((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        };
      });

      recorder.start();
      for (let i = 0; i < sequence.length; i++) {
        offCtx.putImageData(sequence[i], 0, 0);
        setBoomerangProgress(70 + Math.round(((i + 1) / sequence.length) * 30));
        await new Promise((r) => setTimeout(r, 60));
      }
      recorder.stop();
      const videoDataUrl = await done;
      setDraftMedia({
        kind: 'video',
        dataUrl: videoDataUrl,
        mimeType: 'video/webm',
        name: `boomerang_${Date.now()}.webm`,
        isBoomerang: true,
        filter: filterId,
      });
    } catch {
      // Fallback: save first filtered frame as image if MediaRecorder unsupported
      offCtx.putImageData(frames[0], 0, 0);
      setDraftMedia({
        kind: 'image',
        dataUrl: offCanvas.toDataURL('image/jpeg', 0.9),
        mimeType: 'image/jpeg',
        name: `boomerang_frame_${Date.now()}.jpg`,
        exifStripped: true,
        isBoomerang: true,
        filter: filterId,
      });
    } finally {
      setBusy(false);
      setBoomerangProgress(0);
    }
  };

  const toggleReelRecording = () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    const stream = streamRef.current;
    if (!stream) return;

    recordedChunksRef.current = [];
    setRecordSeconds(0);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType });
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: mimeType });
      const reader = new FileReader();
      reader.onload = () => {
        setDraftMedia({
          kind: 'video',
          dataUrl: String(reader.result),
          mimeType,
          name: `reel_${Date.now()}.webm`,
          filter: filterId,
        });
      };
      reader.readAsDataURL(blob);
    };

    recorder.start();
    setRecording(true);
  };

  const onGalleryFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const prepared = await prepareFile(file);
      setDraftMedia(prepared);
      if (prepared.kind === 'video') setCaptureMode('reels');
      else setCaptureMode('foto');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addTextOverlay = () => {
    if (!textDraft.trim()) return;
    setOverlays((prev) => [
      ...prev,
      {
        id: `txt-${Date.now()}`,
        text: textDraft.trim(),
        color: textColor,
        x: 50,
        y: 45,
      },
    ]);
    setTextDraft('');
    setAddingText(false);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingId || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.min(92, Math.max(8, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(92, Math.max(8, ((e.clientY - rect.top) / rect.height) * 100));
    setOverlays((prev) => prev.map((o) => (o.id === draggingId ? { ...o, x, y } : o)));
  };

  const bakeAndConfirm = async () => {
    if (!draftMedia) return;
    setBusy(true);
    try {
      if (draftMedia.kind === 'image') {
        const bakedUrl = await new Promise<string>((resolve) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(draftMedia.dataUrl);
              return;
            }
            ctx.filter = combinedFilterCss;
            ctx.drawImage(img, 0, 0);
            ctx.filter = 'none';

            // Bake draggable text overlays onto canvas
            for (const ov of overlays) {
              const px = (ov.x / 100) * canvas.width;
              const py = (ov.y / 100) * canvas.height;
              const fontSize = Math.max(22, Math.round(canvas.width * 0.055));
              ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.shadowColor = 'rgba(0,0,0,0.85)';
              ctx.shadowBlur = 10;
              ctx.fillStyle = ov.color;
              ctx.fillText(ov.text, px, py);
            }

            resolve(canvas.toDataURL('image/jpeg', 0.9));
          };
          img.onerror = () => resolve(draftMedia.dataUrl);
          img.src = draftMedia.dataUrl;
        });

        onConfirm({
          media: {
            ...draftMedia,
            dataUrl: bakedUrl,
            exifStripped: true,
            filter: filterId,
            textOverlays: overlays,
          },
          music,
          mode: captureMode,
        });
      } else {
        onConfirm({
          media: {
            ...draftMedia,
            filter: combinedFilterCss,
            textOverlays: overlays,
          },
          music,
          mode: captureMode,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  // RENDER MEDIA EDITOR once media is captured or chosen
  if (draftMedia) {
    return (
      <div className="space-y-3.5">
        <div
          ref={stageRef}
          onPointerMove={handleStagePointerMove}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => setDraggingId(null)}
          className="relative aspect-[4/5] max-h-[340px] w-full select-none overflow-hidden rounded-2xl bg-black hairline"
        >
          {draftMedia.kind === 'video' ? (
            <video
              src={draftMedia.dataUrl}
              autoPlay
              loop
              muted
              playsInline
              style={{ filter: combinedFilterCss }}
              className="h-full w-full object-cover"
            />
          ) : (
            <img
              src={draftMedia.dataUrl}
              alt="Edited media preview"
              style={{ filter: combinedFilterCss }}
              className="h-full w-full object-cover"
            />
          )}

          {/* Draggable Text Overlays */}
          {overlays.map((ov) => (
            <div
              key={ov.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                setDraggingId(ov.id);
              }}
              style={{ left: `${ov.x}%`, top: `${ov.y}%`, color: ov.color }}
              className="absolute -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-lg px-2 py-1 text-lg font-bold drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] active:cursor-grabbing"
            >
              {ov.text}
            </div>
          ))}

          {/* Top Left Info + EXIF Strip Badge */}
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
            {draftMedia.isBoomerang ? 'Boomerang' : draftMedia.kind === 'video' ? 'Reel' : 'Photo'}
            {draftMedia.exifStripped && (
              <span className="inline-flex items-center gap-1 text-up">
                <ShieldCheck size={11} /> EXIF Wiped
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setDraftMedia(null);
              setOverlays([]);
              setBrightness(100);
              setContrast(100);
              setFilterId('normal');
            }}
            aria-label="Discard and retake"
            className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
          >
            <X size={15} />
          </button>

          {music && (
            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 rounded-full bg-black/75 px-3 py-1.5 backdrop-blur-md hairline">
              <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-white">
                <Music2 size={12} className="shrink-0 text-up" />
                <span className="truncate">
                  {music.title} — {music.artist} ({music.durationSec}s)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMusic(undefined)}
                aria-label="Remove music"
                className="text-text-3 hover:text-down"
              >
                <X size={13} />
              </button>
            </div>
          )}
        </div>

        {/* Editor Toolbar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1 rounded-xl bg-surface-2 p-1 hairline">
            <button
              type="button"
              onClick={() => setEditorTool('filters')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                editorTool === 'filters' ? 'bg-white text-black' : 'text-text-2'
              }`}
            >
              <Sparkles size={12} /> Filters
            </button>
            <button
              type="button"
              onClick={() => setEditorTool('adjust')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                editorTool === 'adjust' ? 'bg-white text-black' : 'text-text-2'
              }`}
            >
              <SlidersHorizontal size={12} /> Light
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorTool('text');
                setAddingText(true);
              }}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                editorTool === 'text' ? 'bg-white text-black' : 'text-text-2'
              }`}
            >
              <Type size={12} /> Aa
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMusicPickerOpen(true)}
            className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-up hairline hover:bg-surface-3"
          >
            <Music2 size={13} />
            {music ? 'Trocar Música' : 'Adicionar Música'}
          </button>
        </div>

        {editorTool === 'filters' && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {MEDIA_FILTERS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setFilterId(preset.id)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition hairline ${
                  filterId === preset.id
                    ? 'bg-white text-black'
                    : 'bg-surface-2 text-text-2 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        {editorTool === 'adjust' && (
          <div className="space-y-2.5 rounded-xl bg-surface-2 p-3 hairline">
            <div className="flex items-center justify-between text-xs text-text-2">
              <span>Brightness</span>
              <span className="font-mono text-white">{brightness}%</span>
            </div>
            <input
              type="range"
              min={60}
              max={145}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="w-full accent-white"
            />
            <div className="flex items-center justify-between text-xs text-text-2">
              <span>Contrast</span>
              <span className="font-mono text-white">{contrast}%</span>
            </div>
            <input
              type="range"
              min={65}
              max={150}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
              className="w-full accent-white"
            />
          </div>
        )}

        {editorTool === 'text' && (
          <div className="space-y-2.5 rounded-xl bg-surface-2 p-3 hairline">
            {addingText ? (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    value={textDraft}
                    onChange={(e) => setTextDraft(e.target.value)}
                    placeholder="Type overlay text (drag on photo)…"
                    maxLength={40}
                    className="flex-1 rounded-lg bg-surface-3 px-3 py-2 text-xs text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={addTextOverlay}
                    className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black"
                  >
                    Add
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {OVERLAY_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTextColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-6 w-6 rounded-full border-2 ${
                        textColor === c ? 'border-up scale-110' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingText(true)}
                className="w-full rounded-lg bg-surface-3 py-2 text-xs font-medium text-white"
              >
                + Add Text Overlay (Aa)
              </button>
            )}

            {overlays.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {overlays.map((ov) => (
                  <span
                    key={ov.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-surface-3 px-2.5 py-1 text-[11px] text-white"
                  >
                    {ov.text}
                    <button
                      type="button"
                      onClick={() => setOverlays((p) => p.filter((x) => x.id !== ov.id))}
                      className="text-text-3 hover:text-down"
                    >
                      <Trash2 size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={bakeAndConfirm}
          disabled={busy}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-white py-2.5 text-sm font-semibold text-black disabled:opacity-40"
        >
          <Check size={16} />
          {busy ? 'Rendering…' : confirmLabel}
        </button>

        <MusicPickerSheet
          open={musicPickerOpen}
          onClose={() => setMusicPickerOpen(false)}
          onSelect={(track) => setMusic(track)}
          title="Pesquisar músicas"
        />
      </div>
    );
  }

  // SOURCE PICKER: Camera (Câmera) vs Gallery (Galeria)
  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 hairline">
        <button
          type="button"
          onClick={() => setSourceTab('camera')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            sourceTab === 'camera' ? 'bg-white text-black' : 'text-text-2 hover:text-white'
          }`}
        >
          <Camera size={14} />
          Câmera
        </button>
        <button
          type="button"
          onClick={() => setSourceTab('gallery')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
            sourceTab === 'gallery' ? 'bg-white text-black' : 'text-text-2 hover:text-white'
          }`}
        >
          <ImageIcon size={14} />
          Galeria
        </button>
      </div>

      {sourceTab === 'camera' ? (
        <div className="space-y-3">
          <div className="relative aspect-[4/5] max-h-[340px] w-full overflow-hidden rounded-2xl bg-black hairline">
            {camError ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                <Camera size={26} className="text-text-3" />
                <p className="text-xs text-text-2">{camError}</p>
                <button
                  type="button"
                  onClick={() => setSourceTab('gallery')}
                  className="mt-1 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black"
                >
                  Open Galeria
                </button>
              </div>
            ) : (
              <video
                ref={videoPreviewRef}
                autoPlay
                playsInline
                muted
                style={{
                  filter: activeFilter.css,
                  transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
                }}
                className="h-full w-full object-cover"
              />
            )}

            {/* Flip Camera Button */}
            {!camError && (
              <button
                type="button"
                onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                aria-label="Flip front/back camera"
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md hover:bg-black"
              >
                <RefreshCw size={15} />
              </button>
            )}

            {/* Recording Timer / Boomerang Progress */}
            {recording && (
              <div className="absolute left-3 top-3 rounded-full bg-down px-2.5 py-1 font-mono text-[11px] font-semibold text-white">
                REC 00:{String(recordSeconds).padStart(2, '0')}
              </div>
            )}
            {boomerangProgress > 0 && (
              <div className="absolute inset-x-6 bottom-4 space-y-1 rounded-xl bg-black/75 p-2.5 backdrop-blur-md">
                <div className="text-center text-[11px] font-semibold text-white">
                  Capturing Boomerang (1.5s)… {boomerangProgress}%
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div
                    className="h-full bg-up transition-[width] duration-100"
                    style={{ width: `${boomerangProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Live Swipeable Filters */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {MEDIA_FILTERS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setFilterId(preset.id)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition hairline ${
                  filterId === preset.id
                    ? 'bg-white text-black'
                    : 'bg-surface-2 text-text-2 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Mode Selector + Shutter */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex gap-1 rounded-xl bg-surface-2 p-1 hairline">
              <button
                type="button"
                onClick={() => setCaptureMode('foto')}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold ${
                  captureMode === 'foto' ? 'bg-white text-black' : 'text-text-2'
                }`}
              >
                Foto
              </button>
              <button
                type="button"
                onClick={() => setCaptureMode('boomerang')}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold ${
                  captureMode === 'boomerang' ? 'bg-white text-black' : 'text-text-2'
                }`}
              >
                Boomerang
              </button>
              {allowVideo && (
                <button
                  type="button"
                  onClick={() => setCaptureMode('reels')}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold ${
                    captureMode === 'reels' ? 'bg-white text-black' : 'text-text-2'
                  }`}
                >
                  Reels
                </button>
              )}
            </div>

            {!camError && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (captureMode === 'foto') capturePhoto();
                  else if (captureMode === 'boomerang') void captureBoomerang();
                  else toggleReelRecording();
                }}
                aria-label="Capture media"
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-4 border-white/40 transition active:scale-95 ${
                  recording ? 'bg-down text-white' : 'bg-white text-black'
                }`}
              >
                {captureMode === 'reels' ? (
                  <Video size={18} />
                ) : captureMode === 'boomerang' ? (
                  <Film size={18} />
                ) : (
                  <Camera size={18} />
                )}
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-hairline bg-surface-2 py-14 text-text-2 transition hover:bg-surface-3 disabled:opacity-50"
        >
          <div className="flex gap-3 text-text-2">
            <ImageIcon size={22} />
            <Film size={22} />
          </div>
          <span className="text-sm font-medium text-white">
            {busy ? 'Stripping EXIF & loading…' : 'Choose photo, GIF, or video from Galeria'}
          </span>
          <span className="flex items-center gap-1 text-[11px] text-text-3">
            <ShieldCheck size={12} className="text-up" />
            GPS & camera EXIF metadata auto-stripped via Canvas
          </span>
        </button>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={onGalleryFile}
      />
    </div>
  );
}
