'use client';

import * as React from 'react';
import * as RechartsPrimitive from 'recharts';
import { cn } from '@/lib/utils';

const THEMES = { light: '', dark: '.dark' } as const;

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode;
    icon?: React.ComponentType;
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  );
};

type ChartContextProps = {
  config: ChartConfig;
};

const ChartContext = React.createContext<ChartContextProps | null>(null);

function useChart() {
  const context = React.useContext(ChartContext);
  if (!context) {
    throw new Error('useChart must be used within a <ChartContainer />');
  }
  return context;
}

const ChartContainer = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<'div'> & {
    config: ChartConfig;
    children: React.ComponentProps<
      typeof RechartsPrimitive.ResponsiveContainer
    >['children'];
  }
>(({ id, className, children, config, ...props }, ref) => {
  const uniqueId = React.useId();
  const chartId = `chart-${id || uniqueId.replace(/:/g, '')}`;

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-chart={chartId}
        ref={ref}
        className={cn(
          'flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-[var(--tp-ink-muted)] [&_.recharts-cartesian-grid_line[stroke="#ccc"]]:stroke-slate-200/70 dark:[&_.recharts-cartesian-grid_line[stroke="#ccc"]]:stroke-slate-700/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-slate-300 dark:[&_.recharts-curve.recharts-tooltip-cursor]:stroke-slate-600 [&_.recharts-dot[stroke="#fff"]]:stroke-transparent [&_.recharts-layer]:outline-none [&_.recharts-sector]:outline-none [&_.recharts-surface]:outline-none',
          className
        )}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer>
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  );
});
ChartContainer.displayName = 'Chart';

const ChartStyle = ({ id, config }: { id: string; config: ChartConfig }) => {
  const colorConfig = Object.entries(config).filter(
    ([, itemConfig]) => itemConfig.theme || itemConfig.color
  );

  if (!colorConfig.length) {
    return null;
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: Object.entries(THEMES)
          .map(
            ([theme, prefix]) => `
${prefix} [data-chart=${id}] {
${colorConfig
  .map(([key, itemConfig]) => {
    const color =
      itemConfig.theme?.[theme as keyof typeof itemConfig.theme] ||
      itemConfig.color;
    return color ? `  --color-${key}: ${color};` : null;
  })
  .filter(Boolean)
  .join('\n')}
}
`
          )
          .join('\n'),
      }}
    />
  );
};

const ChartTooltip = RechartsPrimitive.Tooltip;

type TooltipPayloadItem = {
  dataKey?: string | number;
  name?: string;
  value?: number | string;
  color?: string;
  payload?: Record<string, unknown> & { fill?: string };
};

const ChartTooltipContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<'div'> & {
    active?: boolean;
    payload?: TooltipPayloadItem[];
    label?: string | number;
    hideLabel?: boolean;
    hideIndicator?: boolean;
    indicator?: 'line' | 'dot' | 'dashed';
    nameKey?: string;
    labelKey?: string;
    labelFormatter?: (
      label: string | number | undefined,
      payload: TooltipPayloadItem[]
    ) => React.ReactNode;
    valueFormatter?: (value: number | string, name: string) => React.ReactNode;
  }
>(
  (
    {
      active,
      payload,
      className,
      indicator = 'dot',
      hideLabel = false,
      hideIndicator = false,
      label,
      labelFormatter,
      valueFormatter,
      nameKey,
      labelKey,
    },
    ref
  ) => {
    const { config } = useChart();

    if (!active || !payload?.length) {
      return null;
    }

    const first = payload[0];
    const resolvedLabel = (() => {
      if (hideLabel) return null;
      if (labelFormatter) return labelFormatter(label, payload);
      if (labelKey && first?.payload?.[labelKey]) {
        return String(first.payload[labelKey]);
      }
      return label !== undefined ? String(label) : null;
    })();

    return (
      <div
        ref={ref}
        className={cn(
          'grid min-w-[9.5rem] items-start gap-1.5 rounded-2xl bg-[var(--tp-surface)]/95 px-3.5 py-2.5 text-xs shadow-[0_12px_36px_rgba(15,23,42,0.16)] ring-1 ring-black/5 backdrop-blur-md dark:bg-slate-900/95 dark:shadow-[0_16px_44px_rgba(0,0,0,0.55)] dark:ring-white/10',
          className
        )}
      >
        {resolvedLabel && (
          <div className="font-bold text-[var(--tp-ink)]">{resolvedLabel}</div>
        )}
        <div className="grid gap-1.5">
          {payload.map((item, idx) => {
            const key = `${nameKey || item.dataKey || item.name || 'value'}`;
            const itemConfig = config[key];
            const indicatorColor =
              item.color || item.payload?.fill || `var(--color-${key})`;
            const displayLabel = itemConfig?.label || item.name || key;
            const rawVal = item.value ?? 0;

            return (
              <div
                key={`${key}-${idx}`}
                className="flex items-center justify-between gap-4 leading-none"
              >
                <div className="flex items-center gap-2">
                  {!hideIndicator && (
                    <span
                      className={cn(
                        'shrink-0 rounded-[2px]',
                        indicator === 'dot' && 'h-2.5 w-2.5 rounded-full',
                        indicator === 'line' && 'h-2.5 w-1',
                        indicator === 'dashed' &&
                          'h-0 w-3 border-t-2 border-dashed bg-transparent'
                      )}
                      style={
                        indicator === 'dashed'
                          ? { borderColor: indicatorColor }
                          : { backgroundColor: indicatorColor }
                      }
                    />
                  )}
                  <span className="text-[var(--tp-ink-muted)]">
                    {displayLabel}
                  </span>
                </div>
                <span className="font-mono font-bold tabular-nums text-[var(--tp-ink)]">
                  {valueFormatter
                    ? valueFormatter(rawVal, key)
                    : typeof rawVal === 'number'
                      ? rawVal.toLocaleString()
                      : rawVal}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);
ChartTooltipContent.displayName = 'ChartTooltip';

const ChartLegend = RechartsPrimitive.Legend;

type LegendPayloadItem = {
  value?: string;
  dataKey?: string | number;
  color?: string;
};

const ChartLegendContent = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<'div'> & {
    payload?: LegendPayloadItem[];
    hideIcon?: boolean;
    nameKey?: string;
  }
>(({ className, hideIcon = false, payload, nameKey }, ref) => {
  const { config } = useChart();

  if (!payload?.length) {
    return null;
  }

  return (
    <div
      ref={ref}
      className={cn('flex flex-wrap items-center justify-center gap-4 pt-2 text-xs', className)}
    >
      {payload.map((item, idx) => {
        const key = `${nameKey || item.dataKey || item.value || 'value'}`;
        const itemConfig = config[key];

        return (
          <div
            key={`${key}-${idx}`}
            className="flex items-center gap-1.5 font-medium text-[var(--tp-ink-muted)]"
          >
            {!hideIcon && (
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
              />
            )}
            <span>{itemConfig?.label || item.value}</span>
          </div>
        );
      })}
    </div>
  );
});
ChartLegendContent.displayName = 'ChartLegend';

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
};
