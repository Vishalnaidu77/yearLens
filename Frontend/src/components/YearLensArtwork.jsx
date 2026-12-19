export function YearLensArtwork() {
  return (
    <svg className="year-artwork" viewBox="0 0 440 230" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="lens-fade" x1="0" y1="0" x2="440" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#B78D50" stopOpacity="0" />
          <stop offset=".3" stopColor="#B78D50" stopOpacity=".5" />
          <stop offset="1" stopColor="#F2CD8E" stopOpacity=".8" />
        </linearGradient>
        <pattern id="lens-grid" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M28 0H0V28" stroke="#E4C28C" strokeOpacity=".12" strokeWidth="1" />
        </pattern>
        <mask id="lens-grid-mask">
          <rect width="440" height="230" fill="url(#lens-fade)" />
        </mask>
      </defs>
      <rect width="440" height="230" fill="url(#lens-grid)" mask="url(#lens-grid-mask)" />
      <g transform="translate(250 113) rotate(-27)" stroke="url(#lens-fade)" strokeWidth="1.15">
        {Array.from({ length: 12 }, (_, index) => (
          <ellipse key={index} rx={30 + index * 12.5} ry={13 + index * 6.7} />
        ))}
      </g>
      <path d="M109 181L385 40" stroke="#E8BB75" strokeOpacity=".48" strokeDasharray="3 5" />
      <g fill="#F0BA69">
        <circle cx="159" cy="155" r="3.5" />
        <circle cx="336" cy="69" r="4" />
      </g>
      <circle cx="250" cy="113" r="5" fill="#F2D39A" />
      <circle cx="250" cy="113" r="10" stroke="#F2D39A" strokeOpacity=".65" />
    </svg>
  );
}
