'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Repeat,
  Download,
  Volume2,
} from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function InteractiveAudioPlayer({
  src,
  title,
  allowDownload = false,
  downloadUrl,
}: {
  src: string;
  title: string;
  allowDownload?: boolean;
  downloadUrl?: string | null;
}) {
  const { t } = useI18n();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => {
      const ct = audio.currentTime;
      setCurrentTime(ct);
      if (loopA !== null && loopB !== null && loopB > loopA && ct >= loopB) {
        audio.currentTime = loopA;
      }
    };
    const onLoaded = () => setDuration(audio.duration || 0);
    const onEnded = () => setPlaying(false);

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('ended', onEnded);
    };
  }, [loopA, loopB]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      await audio.play();
      setPlaying(true);
    }
  };

  const skip = (delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(duration || audio.duration || 0, audio.currentTime + delta));
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const handleLoopClick = () => {
    if (loopA === null) {
      setLoopA(currentTime);
    } else if (loopB === null) {
      if (currentTime > loopA + 0.5) {
        setLoopB(currentTime);
      } else {
        setLoopA(null);
      }
    } else {
      setLoopA(null);
      setLoopB(null);
    }
  };

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    setCurrentTime(next);
    if (audioRef.current) audioRef.current.currentTime = next;
  };

  return (
    <div
      className="rounded-2xl border border-[color:var(--domain-resource-border)] bg-[color:var(--domain-resource-soft)] p-4 space-y-3"
      onContextMenu={(e) => {
        if (!allowDownload) e.preventDefault();
      }}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Volume2 className="h-4 w-4 shrink-0 text-[color:var(--domain-resource)]" />
          <p className="truncate text-sm font-semibold">{title}</p>
        </div>
        {allowDownload && downloadUrl && (
          <a href={downloadUrl} download>
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs">
              <Download className="mr-1 h-3.5 w-3.5" /> {t.common.download}
            </Button>
          </a>
        )}
      </div>

      {/* Seeker */}
      <div className="space-y-1">
        <input
          type="range"
          min={0}
          max={duration || 100}
          step={0.1}
          value={currentTime}
          onChange={seek}
          aria-label="Audio progress"
          className="h-2 w-full cursor-pointer accent-primary"
        />
        <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
          <span>{formatTime(currentTime)}</span>
          {loopA !== null && (
            <span className="text-primary font-semibold">
              Loop: {formatTime(loopA)} → {loopB !== null ? formatTime(loopB) : '...'}
            </span>
          )}
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={() => skip(-5)} title="-5s">
            <RotateCcw className="h-3.5 w-3.5 mr-1" /> 5s
          </Button>
          <Button type="button" size="sm" onClick={togglePlay} className="px-4">
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => skip(5)} title="+5s">
            5s <RotateCw className="h-3.5 w-3.5 ml-1" />
          </Button>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={cycleSpeed}
            className="font-mono text-xs"
          >
            {speed}x
          </Button>
          <Button
            type="button"
            variant={loopA !== null ? 'default' : 'outline'}
            size="sm"
            onClick={handleLoopClick}
            className={cn('text-xs')}
          >
            <Repeat className="mr-1 h-3.5 w-3.5" />
            {loopA === null ? 'Set A' : loopB === null ? 'Set B' : t.classroom.audioClearLoop}
          </Button>
        </div>
      </div>
    </div>
  );
}
