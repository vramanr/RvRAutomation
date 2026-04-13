const GRADIENT_ID = 'atb-grad';

export default function LogoIcon({ size = 32, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={GRADIENT_ID} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6366F1" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>

      {/* Squircle */}
      <rect width="48" height="48" rx="12" fill={`url(#${GRADIENT_ID})`} />

      {/* Lightning bolt */}
      <path
        d="M27.5 7L14 26h8.5L19 41 35 22h-8.5L27.5 7z"
        fill="#fff"
        fillOpacity="0.95"
      />

      {/* Circuit nodes */}
      <circle cx="37" cy="13" r="2.2" fill="#fff" fillOpacity="0.5" />
      <circle cx="41" cy="19.5" r="1.6" fill="#fff" fillOpacity="0.35" />
      <path
        d="M34.8 13H31M39.5 18.5l-1.8-4"
        stroke="#fff"
        strokeWidth="1.1"
        strokeOpacity="0.4"
        strokeLinecap="round"
      />

      {/* Checkmark accent */}
      <path
        d="M10 34l2.5 2.5L17 32"
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.45"
      />
    </svg>
  );
}
