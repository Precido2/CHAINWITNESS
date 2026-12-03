/** ChainWitness mark: a block (hexagon) holding a witness eye. Flat, single accent. */
export function LogoMark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path d="M16 2.5 27.6 9.25v13.5L16 29.5 4.4 22.75V9.25L16 2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 16C11.2 11.6 13.9 10 16 10s4.8 1.6 7.5 6c-2.7 4.4-5.4 6-7.5 6s-4.8-1.6-7.5-6Z" fill="#F05A36" />
      <circle cx="16" cy="16" r="2.9" fill="#090A0E" />
    </svg>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={26} className="text-text" />
      <span className="text-[15px] font-semibold tracking-tight text-text">ChainWitness</span>
    </span>
  );
}
