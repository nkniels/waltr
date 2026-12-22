import React from 'react';

export function WalterMonogram({ size = 32, dark = false, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill={dark ? '#ffffff' : '#171717'} />
      <path
        d="M9.5 14 L13.5 27.5 L19 16.5 L24.5 27.5 L28.5 14"
        stroke={dark ? '#171717' : '#ffffff'}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="31.5" cy="11.5" r="2.6" stroke="#f97316" strokeWidth="2" />
    </svg>
  );
}

const WORDMARK_SIZES = {
  xs: {
    text: 'text-[11px] tracking-[-0.045em]',
    ring: 'w-1.5 h-1.5 ml-0.5 mt-[1px] border-[1.25px]',
  },
  md: {
    text: 'text-lg tracking-[-0.045em]',
    ring: 'w-2 h-2 ml-0.5 mt-0.5 border-[1.75px]',
  },
  lg: {
    text: 'text-2xl tracking-[-0.055em]',
    ring: 'w-2.5 h-2.5 ml-0.5 mt-0.5 border-2',
  },
};

export function WalterWordmark({ size = 'md', as = 'span', className = '' }) {
  const Tag = as;
  const styles = WORDMARK_SIZES[size] || WORDMARK_SIZES.md;

  return (
    <Tag
      className={`inline-flex items-start leading-none font-bold text-neutral-950 ${styles.text} ${className}`}
    >
      <span>walter</span>
      <span
        className={`rounded-full border-[#f97316] inline-block shrink-0 ${styles.ring}`}
        aria-hidden="true"
      />
    </Tag>
  );
}

