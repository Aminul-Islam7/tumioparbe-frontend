import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  className?: string;
}

const Logo: React.FC<LogoProps> = ({ size = 'medium', className }) => {
  const dimensions = {
    small: { width: 40, height: 40 },
    medium: { width: 64, height: 64 },
    large: { width: 80, height: 80 },
  };

  const { width, height } = dimensions[size];

  return (
    <Link href="/" className={cn('flex items-center gap-2 sm:gap-3 group', className)}>
      <Image
        src="/logo.png"
        alt="Tumio Parbe Logo"
        width={width}
        height={height}
        className="transition-transform duration-200 group-hover:scale-105 object-contain"
        priority
      />
      <div className="flex flex-col">
        <span className="font-bold text-sm sm:text-base md:text-lg leading-[1.15] transition-colors text-brand-400 group-hover:text-brand/90 font-bengali">
          শিশু-কিশোর
        </span>
        <span className="font-bold text-sm sm:text-base md:text-lg leading-[1.15] transition-colors text-brand-400 group-hover:text-brand/90 font-bengali">
          পারফর্মিং প্ল্যাটফর্ম
        </span>
      </div>
    </Link>
  );
};

export default Logo;
