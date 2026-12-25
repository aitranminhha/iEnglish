interface IELogoProps {
  variant?: 'light' | 'dark';
  className?: string;
}

export function IELogo({ variant = 'light', className = 'h-11 w-11' }: IELogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="iEnglish Logo"
    >
      <defs>
        <linearGradient id="ieGradMain" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E3A8A" />
          <stop offset="55%" stopColor="#0F4C81" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
        <linearGradient id="ieGradGold" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={variant === 'dark' ? '#0D9488' : 'url(#ieGradMain)'} />
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        stroke="white"
        strokeOpacity="0.18"
        strokeWidth="1.5"
      />
      <path
        d="M12 49C18 45.5 25 45.5 32 49C39 45.5 46 45.5 52 49"
        stroke="white"
        strokeOpacity="0.25"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="17" y="24" width="6" height="20" rx="3" fill="white" />
      <circle cx="20" cy="17" r="3.8" fill="url(#ieGradGold)" />
      <path
        d="M30 22C30 20.3431 31.3431 19 33 19H46C47.6569 19 49 20.3431 49 22C49 23.6569 47.6569 25 46 25H36V29H44C45.6569 29 47 30.3431 47 32C47 33.6569 45.6569 35 44 35H36V38H46C47.6569 38 49 39.3431 49 41C49 42.6569 47.6569 44 46 44H33C31.3431 44 30 42.6569 30 41V22Z"
        fill="white"
      />
      <path
        d="M47 13L50 16L47 19"
        stroke="#FBBF24"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
