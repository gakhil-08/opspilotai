import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Check, Monitor, Square, Video, X } from 'lucide-react';
import type { Department, VideoBriefing } from '../types/campuspilot';
import { ALL_DEPARTMENTS } from '../data/seedData';
import { SOFT_MODAL_SPRING, SOFT_TAB_SPRING } from './liquidGlassMotion';

interface VideoRecorderModalProps {
  open: boolean;
  speakerName: string;
  speakerInitials: string;
  speakerRole: string;
  defaultIssueKey?: string;
  defaultHandoverId?: string;
  onSaveVideo: (video: VideoBriefing) => void;
  onClose: () => void;
}

type CaptureMode = 'canvas-briefing' | 'camera' | 'screen';

export function VideoRecorderModal({
  open,
  speakerName,
  speakerInitials,
  speakerRole,
  defaultIssueKey,
  defaultHandoverId,
  onSaveVideo,
  onClose,
}: VideoRecorderModalProps) {
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState<Department>('Engineering');
  const [linkedRef, setLinkedRef] = useState(defaultIssueKey || 'JSM-418');
  const [notes, setNotes] = useState('');
  const [captureMode, setCaptureMode] = useState<CaptureMode>('canvas-briefing');

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [statusError, setStatusError] = useState('');

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const canvasRafRef = useRef<number>(0);

  const stopStreams = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (canvasRafRef.current) {
      cancelAnimationFrame(canvasRafRef.current);
      canvasRafRef.current = 0;
    }
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((track) => track.stop());
      activeStreamRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopStreams();
      setIsRecording(false);
    }
    return () => stopStreams();
  }, [open]);

  const startCanvasPreviewLoop = (startTimeMs: number) => {
    const draw = () => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const t = (performance.now() - startTimeMs) / 1000;
      const w = canvas.width;
      const h = canvas.height;

      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#070B19');
      grad.addColorStop(1, '#131B3A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // Header bar
      ctx.fillStyle = '#38BDF8';
      ctx.font = '600 14px "JetBrains Mono", monospace';
      ctx.fillText(`OPS PILOT VIDEO BRIEFING  ·  ${linkedRef.toUpperCase()}`, 32, 42);

      // Main title
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(title.trim() || 'Live Context Walkthrough Recording', 32, 96);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${speakerName} · ${department}`, 32, 126);

      // Animated audio level bars
      for (let i = 0; i < 24; i += 1) {
        const barH = 14 + Math.abs(Math.sin(t * 4.5 + i * 0.5)) * 46;
        ctx.fillStyle = i % 2 === 0 ? '#7C3AED' : '#06B6D4';
        ctx.fillRect(32 + i * 16, h - 72 - barH, 10, barH);
      }

      // Timer readout
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '600 16px "JetBrains Mono", monospace';
      ctx.fillText(`REC  00:${Math.floor(t).toString().padStart(2, '0')}`, w - 132, h - 32);

      canvasRafRef.current = requestAnimationFrame(draw);
    };
    canvasRafRef.current = requestAnimationFrame(draw);
  };

  const handleStartRecording = async () => {
    setStatusError('');
    setRecordedUrl(null);
    chunksRef.current = [];
    setElapsedSec(0);

    try {
      let stream: MediaStream | null = null;

      if (captureMode === 'camera') {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera capture is unavailable in this browser context.');
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } else if (captureMode === 'screen') {
        if (!navigator.mediaDevices?.getDisplayMedia) {
          throw new Error('Screen capture is unavailable in this browser context.');
        }
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      } else {
        const canvas = previewCanvasRef.current;
        if (!canvas || typeof canvas.captureStream !== 'function') {
          throw new Error('Canvas stream recording is not supported in this browser.');
        }
        startCanvasPreviewLoop(performance.now());
        stream = canvas.captureStream(24);
      }

      activeStreamRef.current = stream;
      if (liveVideoRef.current && captureMode !== 'canvas-briefing') {
        liveVideoRef.current.srcObject = stream;
        void liveVideoRef.current.play().catch(() => undefined);
      }

      if (typeof MediaRecorder === 'undefined') {
        throw new Error('MediaRecorder API is unavailable in this browser.');
      }

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
        stopStreams();
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        setElapsedSec(Math.max(1, Math.floor((Date.now() - startedAt) / 1000)));
      }, 500);
    } catch (err) {
      stopStreams();
      setIsRecording(false);
      setStatusError(
        err instanceof Error
          ? `${err.message} Switch to "Workspace Slide Capture" to record without hardware permissions.`
          : 'Unable to start recording.'
      );
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setStatusError('Enter a clear title for your video briefing.');
      return;
    }
    if (!recordedUrl) {
      setStatusError('Record a short video clip first before saving.');
      return;
    }

    const code = `VID-${Math.floor(100 + Math.random() * 899)}`;
    const duration = Math.max(3, elapsedSec);
    const trimmedRef = linkedRef.trim().toUpperCase();

    const newVideo: VideoBriefing = {
      id: `vid-${Date.now()}`,
      code,
      title: title.trim(),
      speaker: speakerName,
      speakerRole,
      speakerInitials,
      speakerAccent: '#2563EB',
      department,
      durationSec: duration,
      recordedAt: 'Just now',
      source: 'Workspace Recording',
      sceneKind: 'custom-recording',
      linkedIssueKey: trimmedRef.startsWith('JSM') || trimmedRef.startsWith('ENG') || trimmedRef.startsWith('MKT') ? trimmedRef : defaultIssueKey,
      linkedHandoverId: defaultHandoverId,
      linkedDecisionCode: trimmedRef.startsWith('ADR') || trimmedRef.startsWith('DEC') ? trimmedRef : undefined,
      summary:
        notes.trim() ||
        `Recorded ${duration}s workspace walkthrough by ${speakerName} linked to ${trimmedRef || department}.`,
      chapters: [
        {
          id: `ch-rec-${Date.now()}`,
          timeSec: 0,
          label: 'Recorded walkthrough briefing',
          transcript:
            notes.trim() ||
            `Live workspace recording captured by ${speakerName} for ${trimmedRef || department}.`,
          highlightRef: trimmedRef || undefined,
        },
      ],
      videoBlobUrl: recordedUrl,
      allowedDepartments: ALL_DEPARTMENTS,
    };

    onSaveVideo(newVideo);
    setTitle('');
    setNotes('');
    setRecordedUrl(null);
    setElapsedSec(0);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="video-recorder-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isRecording) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SOFT_MODAL_SPRING}
            className="w-full max-w-2xl max-h-[90vh] rounded-[24px] liquid-glass shadow-2xl flex flex-col overflow-hidden"
          >
        <div className="px-6 py-4 border-b border-white/50 dark:border-white/[0.08] flex items-center justify-between gap-4">
          <div>
            <h2
              id="video-recorder-title"
              className="text-[16px] font-semibold text-[#111827] dark:text-slate-100 flex items-center gap-2"
            >
              <Video className="w-4 h-4 text-[#EA580C] dark:text-[#FF8542]" />
              <span>Record Video Briefing</span>
            </h2>
            <p className="text-[12.5px] text-slate-700 dark:text-slate-200 mt-0.5">
              Capture a walkthrough and attach it directly to Incidents, Handovers, or Video Briefings.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video recorder"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-700 hover:bg-neutral-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto workspace-scroll px-6 py-4 space-y-4">
          {statusError && (
            <p role="alert" className="text-[12.5px] text-rose-600 dark:text-rose-400">
              {statusError}
            </p>
          )}

          {/* Source Mode Selector */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full liquid-glass-pill">
            {(
              [
                { id: 'canvas-briefing', label: 'Workspace Capture', icon: Video },
                { id: 'screen', label: 'Screen Share', icon: Monitor },
                { id: 'camera', label: 'Camera + Mic', icon: Camera },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = captureMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isRecording}
                  onClick={() => {
                    setCaptureMode(opt.id);
                    setStatusError('');
                  }}
                  className={`relative inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-[12px] font-medium rounded-full transition-colors duration-200 whitespace-nowrap ${
                    active
                      ? 'text-[#111827] dark:text-slate-100'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="video-capture-mode-pill"
                      transition={SOFT_TAB_SPRING}
                      className="absolute inset-0 rounded-full bg-white dark:bg-[#1E2536] shadow-xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{opt.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Preview / Playback Surface */}
          <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#06070B] border border-[#E5E7EB] dark:border-white/[0.08]">
            {recordedUrl ? (
              <video src={recordedUrl} controls className="w-full h-full object-contain bg-black" />
            ) : captureMode === 'canvas-briefing' ? (
              <canvas
                ref={previewCanvasRef}
                width={640}
                height={360}
                className="w-full h-full block"
              />
            ) : (
              <video
                ref={liveVideoRef}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            )}

            {!isRecording && !recordedUrl && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-center p-4">
                <p className="text-[13px] font-medium text-white">
                  {captureMode === 'canvas-briefing'
                    ? 'Ready to capture an animated Ops Pilot briefing video'
                    : captureMode === 'screen'
                      ? 'Click Start Recording to select a screen or window'
                      : 'Click Start Recording to enable camera & microphone'}
                </p>
              </div>
            )}
          </div>

          {/* Record / Stop Action Row */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12.5px] font-mono tabular-nums text-slate-700 dark:text-slate-200">
              {isRecording
                ? `Recording · 00:${elapsedSec.toString().padStart(2, '0')}`
                : recordedUrl
                  ? `Recorded clip ready (${elapsedSec}s WebM)`
                  : 'Standby · 00:00'}
            </span>
            {isRecording ? (
              <button
                type="button"
                onClick={handleStopRecording}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[13px] font-medium transition-colors whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Recording</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartRecording}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#FF6B1A] dark:hover:bg-[#FF7B33] text-white text-[13px] font-medium transition-colors whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{recordedUrl ? 'Re-record Video' : 'Start Recording'}</span>
              </button>
            )}
          </div>

          {/* Metadata Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="vid-title"
                className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
              >
                Briefing Title
              </label>
              <input
                id="vid-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. JSM-418 Redis Flush Walkthrough"
                className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="vid-ref"
                className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
              >
                Linked Issue / ADR
              </label>
              <input
                id="vid-ref"
                type="text"
                value={linkedRef}
                onChange={(e) => setLinkedRef(e.target.value)}
                placeholder="JSM-418"
                className="w-full px-3 py-2 text-[13px] font-mono rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="vid-dept"
                className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
              >
                Department
              </label>
              <select
                id="vid-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department)}
                className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
              >
                {ALL_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="vid-notes"
                className="block text-[12px] font-medium text-neutral-600 dark:text-slate-300 mb-1"
              >
                Transcript / Summary Note
              </label>
              <input
                id="vid-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key steps covered in this recording for incident & runbook search..."
                className="w-full px-3 py-2 text-[13px] rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#111827] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5E7EB] dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-[13px] font-medium text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isRecording || !recordedUrl}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#111318] dark:bg-[#FF6B1A] dark:hover:bg-[#FF7B33] text-white text-[13px] font-medium hover:opacity-95 disabled:opacity-40 whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              <span>Save & Attach Video Briefing</span>
            </button>
          </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
