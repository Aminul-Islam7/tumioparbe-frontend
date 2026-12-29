import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
    {
        variants: {
            variant: {
                default:
                    'border-transparent bg-[var(--color-primary)] text-[var(--color-primary-foreground)]',
                secondary:
                    'border-transparent bg-[var(--color-secondary)] text-[var(--color-secondary-foreground)]',
                outline: 'border-[hsl(var(--border))] text-[hsl(var(--foreground))]',
                course: 'border-[var(--course-border)] bg-[var(--course-badge-bg)] text-[var(--course-badge-text)]',
                live: 'border-[var(--classroom-live-border)] bg-[var(--classroom-live-surface)] text-[var(--classroom-live-accent)]',
                starting:
                    'border-[var(--classroom-starting-border)] bg-[var(--classroom-starting-surface)] text-[var(--classroom-starting-accent)]',
                success:
                    'border-transparent bg-[var(--payment-success-bg)] text-[var(--payment-success-text)]',
                warning:
                    'border-[var(--emergency-border)] bg-[var(--emergency-surface)] text-[var(--emergency-text)]',
                destructive:
                    'border-transparent bg-[var(--payment-due-bg)] text-[var(--payment-due-text)]',
                resource:
                    'border-[var(--resource-border)] bg-[var(--resource-surface)] text-[var(--resource-accent)]',
                membership:
                    'border-[var(--membership-border)] bg-[var(--membership-surface)] text-[var(--membership-accent)]',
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
