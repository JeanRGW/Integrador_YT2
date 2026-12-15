export function SableLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#050505" />
      <rect x="1" y="1" width="62" height="62" rx="13" stroke="#262626" strokeWidth="2" />
      <path d="M16 17H48V24.5H27L35.5 31H16V17Z" fill="#FFFFFF" />
      <path d="M48 47H16V39.5H37L28.5 33H48V47Z" fill="#FFFFFF" />
      <circle cx="44" cy="20.75" r="2.2" fill="#71717A" />
    </svg>
  );
}
