'use client';

import React from 'react';
import { BD_DISTRICTS } from '@/lib/constants/districts';
import { useI18n } from '@/i18n/provider';
import { CustomSelect } from '@/components/ui/custom-select';

interface DistrictSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  triggerClassName?: string;
  disabled?: boolean;
  required?: boolean;
  size?: 'sm' | 'default' | 'lg';
}

export function DistrictSelect({
  id,
  value,
  onChange,
  className,
  triggerClassName,
  disabled,
  required,
  size = 'default',
}: DistrictSelectProps) {
  const { t, locale } = useI18n();

  const options = BD_DISTRICTS.map((d) => ({
    value: d.value,
    label: locale === 'bn' ? `${d.labelBn} (${d.value})` : d.value,
  }));

  return (
    <CustomSelect
      id={id}
      value={value}
      onChange={onChange}
      options={options}
      searchable
      placeholder={t.auth.districtPlaceholder}
      searchPlaceholder={locale === 'bn' ? 'জেলা খুঁজুন...' : 'Search district...'}
      emptyText={locale === 'bn' ? 'কোনো জেলা পাওয়া যায়নি' : 'No district found'}
      className={className}
      triggerClassName={triggerClassName}
      disabled={disabled}
      required={required}
      size={size}
    />
  );
}
