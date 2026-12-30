import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  showTagline?: boolean;
  className?: string;
}

const Logo: React.FC<LogoProps> = ({ size = 'medium', showTagline = false, className }) => {
  const dimensions = {
    small: { width: 38, height: 38, text: 'text-xs sm:text-sm' },
    medium: { width: 46, height: 46, text: 'text-sm sm:text-base' },
    large: { width: 64, height: 64, text: 'text-base sm:text-lg' },
  };

  const { width, height, text } = dimensions[size];

  return (
    <Link href="/" className={cn('inline-flex items-center gap-2.5 group shrink-0', className)}>
      <Image
        src="/logo.png"
        alt="তুমিও পারবে লোগো"
        width={width}
        height={height}
        className="transition-transform duration-200 group-hover:scale-105 object-contain"
        priority
      />
      {showTagline && (
        <div className="flex flex-col leading-[1.15]">
          <span className={cn('font-bold text-[#C81E2B] dark:text-[#F87171]', text)}>
            শিশু-কিশোর
          </span>
          <span className={cn('font-bold text-[#C81E2B] dark:text-[#F87171]', text)}>
            পারফর্মিং প্ল্যাটফর্ম
          </span>
        </div>
      )}
    </Link>
  );
};

export default Logo;
