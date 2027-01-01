import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tp-cta)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.98]',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--tp-cta)] text-white shadow-md shadow-[#E6327C]/25 hover:bg-[var(--tp-cta-hover)]',
        secondary:
          'bg-[var(--tp-course-accent)] text-white shadow-md shadow-sky-500/20 hover:bg-sky-600',
        destructive:
          'bg-red-600 text-white shadow-sm hover:bg-red-700',
        outline:
          'bg-[var(--tp-surface)] text-[var(--tp-ink)] shadow-sm ring-1 ring-black/8 dark:ring-white/12 hover:bg-[var(--tp-surface-subtle)]',
        ghost:
          'text-[var(--tp-ink-muted)] hover:bg-[var(--tp-surface-subtle)] hover:text-[var(--tp-ink)]',
        link: 'text-[var(--tp-course-accent)] underline-offset-4 hover:underline rounded-none',
      },
      size: {
        default: 'h-10 px-5 py-2',
        sm: 'h-9 px-4 text-xs',
        lg: 'h-12 px-7 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
