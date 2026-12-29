'use client';

import React, { useEffect, useState } from 'react';
import { Radio, Clock } from 'lucide-react';
import { useI18n } from '@/i18n/provider';
import { Badge } from '@/components/ui/badge';

export function LiveClassBadge({
  status,
  effectiveStartAt,
}: {
  status: 'scheduled' | 'starting' | 'live' | 'ended' | 'cancelled';
  effectiveStartAt: string;
}) {
  const { t } = useI18n();
  const [elapsedMin, setElapsedMin] = useState(0);

  useEffect(() => {
    const compute = () => {
      const diffMs = Date.now() - new Date(effectiveStartAt).getTime();
      setElapsedMin(Math.max(0, Math.floor(diffMs / 60_000)));
    };
    compute();
    const id = setInterval(compute, 15_000);
    return () => clearInterval(id);
  }, [effectiveStartAt]);

  if (status === 'live') {
    return (
      <Badge variant="live" className="gap-1.5">
        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
        <Radio className="h-3 w-3" />
        {t.dashboard.classRunningFor} {elapsedMin}m
      </Badge>
    );
  }

  if (status === 'starting') {
    return (
      <Badge variant="starting" className="gap-1.5">
        <Clock className="h-3 w-3" />
        {t.dashboard.classStartingSoon}
      </Badge>
    );
  }

  return null;
}
