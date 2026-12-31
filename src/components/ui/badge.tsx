import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-transparent px-2.5 py-1 text-[11px] font-bold capitalize leading-none tracking-[0.01em] transition-colors',
  {
    variants: {
      variant: {
        default:
          'bg-[#E6327C]/12 text-[#C21D63] dark:bg-[#F0468C]/20 dark:text-[#F9A8D4]',
        secondary:
          'bg-slate-200/75 text-slate-700 dark:bg-slate-700/60 dark:text-slate-200',
        outline:
          'border-slate-300/80 bg-transparent text-slate-700 dark:border-slate-600 dark:text-slate-200',
        course:
          'bg-sky-500/12 text-sky-700 dark:bg-sky-400/20 dark:text-sky-300',
        live:
          'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300',
        starting:
          'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300',
        success:
          'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300',
        warning:
          'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300',
        destructive:
          'bg-rose-500/12 text-rose-700 dark:bg-rose-400/20 dark:text-rose-300',
        resource:
          'bg-violet-500/12 text-violet-700 dark:bg-violet-400/20 dark:text-violet-300',
        membership:
          'bg-orange-500/12 text-orange-700 dark:bg-orange-400/20 dark:text-orange-300',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
