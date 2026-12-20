/** Default avatar image: a generic user silhouette. Decorative, so it is hidden from assistive tech. */
export function DefaultAvatar() {
  return (
    <svg
      className="ib-avatar"
      viewBox="0 0 32 32"
      width="24"
      height="24"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="16" cy="16" r="16" fill="currentColor" opacity="0.16" />
      <circle cx="16" cy="12.5" r="5" fill="currentColor" />
      <path d="M6.5 26c1.2-5 5.1-7.5 9.5-7.5s8.3 2.5 9.5 7.5a14 14 0 0 1-19 0z" fill="currentColor" />
    </svg>
  );
}
