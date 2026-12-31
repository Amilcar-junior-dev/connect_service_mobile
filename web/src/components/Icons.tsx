interface IconProps {
  size?: number;
}

export const CheckIcon = ({ size = 16 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 8.5 6.5 12 13 4.5" />
  </svg>
);

export const ArrowIcon = ({ to }: { to: 'left' | 'right' }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={to === 'right' ? 'M7 3l6 6-6 6' : 'M11 3 5 9l6 6'} />
  </svg>
);

export const DoneIcon = () => (
  <svg viewBox="0 0 58 58" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="29" cy="29" r="26" />
    <path d="m18 30 8 8 15-17" />
  </svg>
);
