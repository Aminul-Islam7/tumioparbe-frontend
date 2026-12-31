'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

interface CustomSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  size?: 'sm' | 'default' | 'lg';
  emptyText?: string;
  required?: boolean;
  name?: string;
}

export function CustomSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search...',
  searchable = false,
  disabled = false,
  className,
  triggerClassName,
  size = 'default',
  emptyText = 'No options found',
  required = false,
  name,
}: CustomSelectProps) {
  const reactId = useId();
  const controlId = id || reactId;
  const listboxId = `${controlId}-listbox`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      const idx = filtered.findIndex((o) => o.value === value);
      setHighlightIndex(idx >= 0 ? idx : 0);
      if (searchable) {
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    } else {
      setQuery('');
    }
  }, [open, searchable, filtered, value]);

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[highlightIndex];
      if (target) handleSelect(target.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  const sizeClass =
    size === 'sm' ? 'h-9 px-3 text-xs rounded-xl' : size === 'lg' ? 'h-12 px-4 text-sm rounded-2xl' : 'h-11 px-4 text-sm rounded-2xl';

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {name && (
        <input type="hidden" name={name} value={value} required={required} readOnly />
      )}
      <button
        id={controlId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex w-full items-center justify-between gap-2 bg-[var(--tp-surface-subtle)] text-left font-medium text-[var(--tp-ink)] transition-all ring-1 ring-transparent hover:ring-slate-900/10 dark:hover:ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tp-cta)] disabled:cursor-not-allowed disabled:opacity-55',
          sizeClass,
          open && 'bg-[var(--tp-surface)] ring-2 ring-[var(--tp-cta)]/60',
          triggerClassName
        )}
      >
        <span className={cn('truncate', !selected && 'text-[var(--tp-ink-muted)] font-normal')}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-[var(--tp-ink-muted)] transition-transform duration-150',
            open && 'rotate-180 text-[var(--tp-cta)]'
          )}
        />
      </button>

      {open && (
        <div
          className="absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-2xl bg-[var(--tp-surface)]/92 p-1.5 backdrop-blur-xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/8 dark:bg-[#131929]/92 dark:shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)] dark:ring-white/10"
        >
          {searchable && (
            <div className="relative mb-1.5 px-1 pt-0.5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tp-ink-muted)]" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-xl border-0 bg-[var(--tp-surface-subtle)] pl-8 pr-7 text-xs text-[var(--tp-ink)] placeholder:text-[var(--tp-ink-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--tp-cta)]/50"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--tp-ink-muted)] hover:text-[var(--tp-ink)]"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          <ul
            id={listboxId}
            role="listbox"
            className="m-0 max-h-60 list-none overflow-y-auto p-0 py-0.5 pl-0 scrollbar-thin"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-[var(--tp-ink-muted)]">
                {emptyText}
              </li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightIndex;
                return (
                  <li
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition-colors',
                      isSelected
                        ? 'bg-[var(--tp-cta-soft)] font-semibold text-[var(--tp-cta)]'
                        : isHighlighted
                          ? 'bg-[var(--tp-surface-subtle)] text-[var(--tp-ink)]'
                          : 'text-[var(--tp-ink)]'
                    )}
                  >
                    <div className="min-w-0">
                      <span className="block truncate">{opt.label}</span>
                      {opt.description && (
                        <span className="block truncate text-[11px] font-normal text-[var(--tp-ink-muted)]">
                          {opt.description}
                        </span>
                      )}
                    </div>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-[var(--tp-cta)]" />}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
