import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { VideoBriefing, VideoChapter } from '../types/campuspilot';
import { FLOAT_CARD_LARGE_HOVER, FLOAT_CARD_SPRING } from './liquidGlassMotion';

interface VideoBriefingPlayerProps {
  video: VideoBriefing;
  compact?: boolean;
  autoPlay?: boolean;
  onAskRovo?: (prompt: string) => void;
  onJumpToRef?: (ref: string) => void;
}

function formatSec(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  video: VideoBriefing,
  currentTime: number,
  chapterIndex: number,
  isPlaying: boolean
) {
  const progress = video.durationSec > 0 ? Math.min(1, currentTime / video.durationSec) : 0;

  // Deep Midnight Indigo editorial frame background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#070B19');
  bg.addColorStop(0.6, '#0E1530');
  bg.addColorStop(1, '#091124');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1;
  const step = 44;
  for (let gx = 0; gx < width; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 0; gy < height; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Top bar metadata inside video canvas
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText(
    `${video.code}  ·  ${video.source}  ·  ${video.department}`,
    28,
    34
  );

  // Speaker badge top-right inside frame
  const speakerLabel = `${video.speaker} · ${video.speakerRole}`;
  ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
  const textW = ctx.measureText(speakerLabel).width;
  drawRoundedRect(ctx, width - textW - 60, 16, textW + 36, 28, 8);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.stroke();

  ctx.fillStyle = video.speakerAccent;
  ctx.beginPath();
  ctx.arc(width - textW - 44, 30, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(video.speakerInitials, width - textW - 44, 33);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 11.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(speakerLabel, width - textW - 30, 34);

  // Scene-specific animated walkthrough content
  const contentTop = 64;
  const contentH = height - 156;

  if (video.sceneKind === 'sso-debug') {
    // Three-node flow: Okta IdP -> Redis Auth-Edge -> Student Portal
    const nodes = [
      { x: 90, label: 'Okta IdP', sub: 'reset_password webhook', color: '#7C3AED' },
      { x: width / 2 - 75, label: 'Redis Auth-Edge', sub: 'saml:sess:<uid>', color: '#06B6D4' },
      { x: width - 240, label: 'Student Portal', sub: '/sso/callback', color: chapterIndex === 2 ? '#10B981' : '#F43F5E' },
    ];

    // Connecting rails + animated packet
    const railY = contentTop + 52;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(235, railY);
    ctx.lineTo(width - 245, railY);
    ctx.stroke();

    const packetPhase = (currentTime * 0.65) % 1;
    const packetX = 240 + (width - 490) * packetPhase;
    ctx.fillStyle = chapterIndex === 2 ? '#10B981' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(packetX, railY, 5, 0, Math.PI * 2);
    ctx.fill();

    nodes.forEach((n, idx) => {
      const isHighlighted = idx === chapterIndex;
      drawRoundedRect(ctx, n.x, contentTop + 18, 150, 68, 10);
      ctx.fillStyle = isHighlighted ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.85)';
      ctx.fill();
      ctx.strokeStyle = isHighlighted ? n.color : 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = isHighlighted ? 2 : 1;
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(n.label, n.x + 14, contentTop + 44);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '400 11px "JetBrains Mono", monospace';
      ctx.fillText(n.sub, n.x + 14, contentTop + 66);
    });

    // Live terminal panel below
    const termY = contentTop + 106;
    const termH = Math.max(105, contentH - 110);
    drawRoundedRect(ctx, 48, termY, width - 96, termH, 10);
    ctx.fillStyle = 'rgba(7, 10, 22, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const terminalLines = [
      { step: 0, text: '$ curl -I https://portal.campus.internal/sso/callback', color: '#CBD5E1' },
      { step: 0, text: 'HTTP/2 302 Found -> /login?err=stale_saml_assertion  [LOOP]', color: '#FB7185' },
      { step: 1, text: '$ okta-audit tail --event user.account.reset_password --uid u418', color: '#CBD5E1' },
      { step: 1, text: 'OKTA_EVENT confirmed · webhook_worker_lag=412s (see AUTH-189)', color: '#FBBF24' },
      { step: 2, text: '$ redis-cli -n auth-edge DEL saml:sess:u418', color: '#38BDF8' },
      { step: 2, text: '(integer) 1  ·  GET /sso/callback -> HTTP/2 200 OK  [RESOLVED]', color: '#34D399' },
    ];

    ctx.font = '400 12px "JetBrains Mono", monospace';
    let lineY = termY + 26;
    terminalLines.forEach((line) => {
      if (chapterIndex >= line.step) {
        ctx.fillStyle = line.color;
        ctx.fillText(line.text, 66, lineY);
        lineY += 20;
      }
    });
  } else if (video.sceneKind === 'handover-walkthrough') {
    // ContextBridge AUTH-V3 visual checklist + canary timeline
    const cardW = (width - 116) / 2;
    drawRoundedRect(ctx, 48, contentTop + 12, cardW, contentH - 20, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('AUTH-V3 Handover Milestones', 68, contentTop + 42);

    const items = [
      { label: 'PR #284 SAML cache eviction', done: true },
      { label: 'JSM-418 Support verification', done: true },
      { label: '10% Portal edge test flag', done: true },
      { label: 'PgBouncer load test (Dec 14)', done: chapterIndex >= 2 },
      { label: 'Publish post-mortem runbook', done: false },
    ];
    items.forEach((item, idx) => {
      const y = contentTop + 72 + idx * 30;
      ctx.fillStyle = item.done ? '#10B981' : '#475569';
      ctx.beginPath();
      ctx.arc(76, y - 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = item.done ? '#E2E8F0' : '#94A3B8';
      ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(item.label, 92, y);
    });

    // Right panel: Canary Rollout Gauge & Blocker
    const rightX = 68 + cardW;
    drawRoundedRect(ctx, rightX, contentTop + 12, cardW, contentH - 20, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.strokeStyle = chapterIndex === 2 ? '#F59E0B' : 'rgba(124, 58, 237, 0.45)';
    ctx.stroke();

    ctx.fillStyle = '#A5B4FC';
    ctx.font = '500 11.5px "JetBrains Mono", monospace';
    ctx.fillText('PRIYA SEN  ->  DEV PATEL', rightX + 20, contentTop + 40);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText('99.94%', rightX + 20, contentTop + 82);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '400 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Staging Integration Suite Pass Rate', rightX + 20, contentTop + 102);

    // Animated progress bar
    const barW = cardW - 40;
    const fillW = barW * (0.6 + progress * 0.25);
    drawRoundedRect(ctx, rightX + 20, contentTop + 124, barW, 10, 5);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    drawRoundedRect(ctx, rightX + 20, contentTop + 124, fillW, 10, 5);
    ctx.fillStyle = '#7C3AED';
    ctx.fill();

    ctx.fillStyle = '#FBBF24';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Active Dependency Gate', rightX + 20, contentTop + 164);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '400 11.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Okta sandbox secret rotation before 50% rollout', rightX + 20, contentTop + 184);
  } else if (video.sceneKind === 'db-benchmark') {
    // Live PgBouncer & Latency Drop Chart
    drawRoundedRect(ctx, 48, contentTop + 10, width - 96, contentH - 18, 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.35)';
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PostgreSQL 16 + PgBouncer Transaction Pooling (4,500 req/s)', 70, contentTop + 40);

    // Metric readouts
    const latency = chapterIndex === 0 ? 412 : chapterIndex === 1 ? 131 : 118;
    ctx.fillStyle = chapterIndex === 0 ? '#FB7185' : '#34D399';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(`p99: ${latency} ms`, width - 210, contentTop + 42);

    // Animated waveform bars
    const chartLeft = 72;
    const chartBottom = contentTop + contentH - 36;
    const chartW = width - 144;
    const chartH = contentH - 108;
    const barCount = 26;
    const gap = chartW / barCount;

    for (let i = 0; i < barCount; i += 1) {
      const ratio = i / barCount;
      const beforeTune = ratio < 0.38;
      const wave = Math.sin(currentTime * 2.5 + i * 0.45) * 0.08;
      const normalizedH = beforeTune
        ? Math.min(0.95, 0.72 + wave + (i % 3) * 0.06)
        : Math.max(0.18, 0.3 + wave * 0.5);
      const bh = normalizedH * chartH;
      const bx = chartLeft + i * gap;
      const isActiveCursor = Math.abs(ratio - progress) < 0.04;
      ctx.fillStyle = beforeTune
        ? isActiveCursor
          ? '#F43F5E'
          : 'rgba(244, 63, 94, 0.65)'
        : isActiveCursor
          ? '#06B6D4'
          : 'rgba(6, 182, 212, 0.72)';
      drawRoundedRect(ctx, bx, chartBottom - bh, Math.max(8, gap - 6), bh, 3);
      ctx.fill();
    }

    // Playhead line on chart
    const cursorX = chartLeft + chartW * progress;
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cursorX, contentTop + 56);
    ctx.lineTo(cursorX, chartBottom);
    ctx.stroke();
  } else {
    // Rovo Governance Architecture Hub
    const cx = width / 2;
    const cy = contentTop + contentH / 2 - 4;
    const spokes = [
      { label: 'Incident Tracker', angle: -Math.PI * 0.75, color: '#6366F1' },
      { label: 'Runbooks', angle: -Math.PI * 0.25, color: '#06B6D4' },
      { label: 'Video Briefs', angle: Math.PI * 0.25, color: '#3B82F6' },
      { label: 'Expert Connect', angle: Math.PI * 0.75, color: '#10B981' },
    ];

    spokes.forEach((spoke, i) => {
      const rx = 215;
      const ry = 76;
      const sx = cx + Math.cos(spoke.angle) * rx;
      const sy = cy + Math.sin(spoke.angle) * ry;

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      // Moving pulse dot along spoke
      const t = (currentTime * 0.45 + i * 0.25) % 1;
      const px = cx + (sx - cx) * t;
      const py = cy + (sy - cy) * t;
      ctx.fillStyle = spoke.color;
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();

      drawRoundedRect(ctx, sx - 64, sy - 20, 128, 40, 10);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.fill();
      ctx.strokeStyle = spoke.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(spoke.label, sx, sy + 4);
      ctx.textAlign = 'left';
    });

    // Center Rovo Hub Core
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#1E1B4B';
    ctx.fill();
    ctx.strokeStyle = '#7C3AED';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Ops Pilot AI', cx, cy - 2);
    ctx.fillStyle = '#A5F3FC';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText('Human Gate', cx, cy + 14);
    ctx.textAlign = 'left';
  }

  // Subtle animated audio waveform indicator at bottom-right above scrim
  const waveX = width - 108;
  const waveY = height - 86;
  for (let b = 0; b < 12; b += 1) {
    const amp = isPlaying
      ? 4 + Math.abs(Math.sin(currentTime * 6 + b * 0.8)) * 14
      : 4;
    ctx.fillStyle = 'rgba(129, 140, 248, 0.78)';
    ctx.fillRect(waveX + b * 6, waveY - amp / 2, 3.5, amp);
  }
}

export function VideoBriefingPlayer({
  video,
  compact = false,
  autoPlay = false,
  onAskRovo,
  onJumpToRef,
}: VideoBriefingPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [narrationOn, setNarrationOn] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const isNativeVideo = Boolean(video.videoBlobUrl);

  const activeChapterIndex = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < video.chapters.length; i += 1) {
      if (currentTime >= video.chapters[i].timeSec) {
        idx = i;
      }
    }
    return idx;
  }, [video.chapters, currentTime]);

  const activeChapter: VideoChapter | undefined = video.chapters[activeChapterIndex];

  // Reset when switching videos
  useEffect(() => {
    setCurrentTime(0);
    setIsPlaying(autoPlay);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [video.id, autoPlay]);

  // Optional Web Speech API narration synced per chapter when user enables audio
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (!narrationOn || !isPlaying || !activeChapter || isNativeVideo) return;

    const utterance = new SpeechSynthesisUtterance(activeChapter.transcript);
    utterance.rate = Math.min(2, playbackRate);
    window.speechSynthesis.speak(utterance);

    return () => {
      window.speechSynthesis.cancel();
    };
  }, [narrationOn, isPlaying, activeChapter?.id, playbackRate, isNativeVideo]);

  // Procedural canvas animation loop for Loom briefings
  useEffect(() => {
    if (isNativeVideo) return;
    let rafId = 0;
    let lastTs = performance.now();

    const drawCurrent = (timeSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 720;
      const cssH = canvas.clientHeight || 405;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);

      let chIdx = 0;
      for (let i = 0; i < video.chapters.length; i += 1) {
        if (timeSec >= video.chapters[i].timeSec) chIdx = i;
      }
      renderVideoFrame(ctx, cssW, cssH, video, timeSec, chIdx, isPlaying);
      ctx.restore();
    };

    drawCurrent(currentTime);
    if (!isPlaying) return;

    let elapsed = currentTime;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000) * playbackRate;
      lastTs = now;
      elapsed += dt;
      if (elapsed >= video.durationSec) {
        elapsed = video.durationSec;
        setCurrentTime(elapsed);
        setIsPlaying(false);
        drawCurrent(elapsed);
        return;
      }
      setCurrentTime(elapsed);
      drawCurrent(elapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [video, isPlaying, playbackRate, isNativeVideo]);

  // Redraw single frame when scrubbed while paused
  useEffect(() => {
    if (isNativeVideo || isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 720;
    const cssH = canvas.clientHeight || 405;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    renderVideoFrame(ctx, cssW, cssH, video, currentTime, activeChapterIndex, false);
    ctx.restore();
  }, [currentTime, isPlaying, video, activeChapterIndex, isNativeVideo, expanded]);

  const handleTogglePlay = useCallback(() => {
    if (isNativeVideo && videoElRef.current) {
      if (videoElRef.current.paused) {
        void videoElRef.current.play().catch(() => undefined);
        setIsPlaying(true);
      } else {
        videoElRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    if (currentTime >= video.durationSec) {
      setCurrentTime(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  }, [isNativeVideo, currentTime, video.durationSec]);

  const handleSeek = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(video.durationSec, nextSec));
    setCurrentTime(clamped);
    if (isNativeVideo && videoElRef.current) {
      videoElRef.current.currentTime = clamped;
    }
  };

  const handleCycleSpeed = () => {
    const speeds = [1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
    setPlaybackRate(next);
    if (isNativeVideo && videoElRef.current) {
      videoElRef.current.playbackRate = next;
    }
  };

  const playerContent = (
    <motion.div
      whileHover={expanded ? undefined : FLOAT_CARD_LARGE_HOVER}
      transition={FLOAT_CARD_SPRING}
      className="rounded-2xl liquid-glass-float-card overflow-hidden"
    >
      {/* 16:9 Video Stage */}
      <div className="relative aspect-video w-full bg-[#06070B] overflow-hidden group">
        {isNativeVideo && video.videoBlobUrl ? (
          <video
            ref={videoElRef}
            src={video.videoBlobUrl}
            playsInline
            muted={!narrationOn}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onEnded={() => setIsPlaying(false)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <canvas
            ref={canvasRef}
            onClick={handleTogglePlay}
            className="w-full h-full block cursor-pointer"
            aria-label={`Interactive video briefing: ${video.title}`}
          />
        )}

        {/* Center Play Overlay when Paused */}
        {!isPlaying && (
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={`Play ${video.title}`}
            className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors"
          >
            <span className="w-14 h-14 rounded-full bg-[#FF6B1A]/95 text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform">
              <Play className="w-6 h-6 ml-0.5 fill-current" />
            </span>
          </button>
        )}

        {/* Measured Contrast Scrim + Captions & Scrubber */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent pt-8 pb-3 px-4 space-y-2">
          {activeChapter && !compact && (
            <p className="text-[12.5px] text-slate-100 leading-snug max-w-3xl">
              <span className="font-mono text-cyan-300 mr-1.5">
                [{formatSec(activeChapter.timeSec)}]
              </span>
              {activeChapter.transcript}
            </p>
          )}

          {/* Scrubber Bar with Chapter Tick Marks */}
          <div className="relative flex items-center">
            <input
              type="range"
              min={0}
              max={Math.max(1, video.durationSec)}
              step={0.1}
              value={Math.min(currentTime, video.durationSec)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Seek video timeline"
              className="w-full h-1.5 accent-[#FF6B1A] cursor-pointer"
            />
          </div>

          {/* Controls Row */}
          <div className="flex items-center justify-between gap-2 text-slate-200">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/15 transition-colors"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleSeek(0)}
                aria-label="Restart video"
                title="Restart"
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/15 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setNarrationOn((prev) => !prev)}
                aria-label={narrationOn ? 'Mute narration' : 'Enable voice narration'}
                title={narrationOn ? 'Mute audio' : 'Enable audio narration'}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/15 transition-colors"
              >
                {narrationOn ? (
                  <Volume2 className="w-4 h-4 text-cyan-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-white/90" />
                )}
              </button>
              <span className="text-[12px] font-mono tabular-nums text-slate-200 ml-1 whitespace-nowrap">
                {formatSec(currentTime)} / {formatSec(video.durationSec)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCycleSpeed}
                aria-label="Change playback speed"
                className="px-2 py-1 rounded-md text-[11.5px] font-mono tabular-nums bg-white/10 hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                {playbackRate}x
              </button>
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-label={expanded ? 'Exit expanded video player' : 'Expand video player'}
                title={expanded ? 'Minimize' : 'Expand'}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/15 transition-colors"
              >
                {expanded ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Metadata & Chapter Strip */}
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-700 dark:text-slate-200">
              <span className="font-mono font-semibold text-[#EA580C] dark:text-[#FF8542]">
                {video.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>{video.speaker}</span>
              <span aria-hidden="true">·</span>
              <span>{video.recordedAt}</span>
              {video.linkedIssueKey && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onJumpToRef?.(video.linkedIssueKey!)}
                    className="font-mono text-[#EA580C] dark:text-cyan-400 hover:underline"
                  >
                    {video.linkedIssueKey}
                  </button>
                </>
              )}
              {video.linkedDecisionCode && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onJumpToRef?.(video.linkedDecisionCode!)}
                    className="font-mono text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    {video.linkedDecisionCode}
                  </button>
                </>
              )}
            </div>
            <h3 className="text-[14.5px] font-semibold text-[#111827] dark:text-slate-100 mt-0.5">
              {video.title}
            </h3>
          </div>

          {onAskRovo && (
            <button
              type="button"
              onClick={() =>
                onAskRovo(
                  `Summarize video briefing ${video.code} ("${video.title}") around timestamp ${formatSec(
                    currentTime
                  )} and highlight linked incident & pipeline actions.`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] dark:bg-[#FF6B1A] dark:hover:bg-[#FF7B33] text-white text-[12px] font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask Ops Pilot AI about Video</span>
            </button>
          )}
        </div>

        {!compact && video.chapters.length > 0 && (
          <div className="pt-2 space-y-1.5">
            <p className="text-[12px] font-semibold text-slate-700 dark:text-slate-200">
              Synced Video Chapters ({video.chapters.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {video.chapters.map((chapter, idx) => {
                const active = idx === activeChapterIndex;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => {
                      handleSeek(chapter.timeSec);
                      setIsPlaying(true);
                    }}
                    className={`text-left p-2.5 rounded-xl transition-all ${
                      active
                        ? 'bg-orange-50/85 dark:bg-[#FF6B1A]/20 shadow-xs'
                        : 'liquid-glass-float-pill hover:scale-[1.01]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#EA580C] dark:text-[#FF8542]">
                      <span>{formatSec(chapter.timeSec)}</span>
                      {chapter.highlightRef && <span>{chapter.highlightRef}</span>}
                    </div>
                    <p className="text-[12.5px] font-medium text-[#111827] dark:text-slate-100 mt-0.5 line-clamp-1">
                      {chapter.label}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );

  if (expanded) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Expanded video player: ${video.title}`}
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
      >
        <div className="w-full max-w-4xl animate-modal-glass">{playerContent}</div>
      </div>
    );
  }

  return playerContent;
}
