'use client';

import * as React from 'react';
import { Switch as BaseSwitch } from '@base-ui/react/switch';
import { cn } from '@/lib/utils';

export function Switch({
    checked,
    onCheckedChange,
    disabled,
    className,
    id,
}: {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    disabled?: boolean;
    className?: string;
    id?: string;
}) {
    return (
        <BaseSwitch.Root
            id={id}
            checked={checked}
            onCheckedChange={onCheckedChange}
            disabled={disabled}
            className={cn(
                'inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tp-cta)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
                checked ? 'bg-[var(--tp-cta)]' : 'bg-slate-300 dark:bg-slate-600',
                className
            )}
        >
            <BaseSwitch.Thumb
                className={cn(
                    'pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm transition-transform',
                    checked ? 'translate-x-5' : 'translate-x-0'
                )}
            />
        </BaseSwitch.Root>
    );
}
