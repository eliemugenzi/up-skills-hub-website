/**
 * Line drawings for the S5 error pages, coloured with DESIGN.md tokens.
 * Both are decorative: the pages say the same thing in words.
 */

/** The "0" of 404: a learner reading a map inside the badge ring. */
export function LostLearner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 148 148" fill="none" aria-hidden className={className}>
      <circle cx="74" cy="74" r="64" className="fill-surface-alt" />
      <path d="M 10 74 A 64 64 0 0 0 138 74 Z" className="fill-surface-inverse" />
      <circle cx="74" cy="74" r="64" strokeWidth="11" className="stroke-primary" />
      <circle cx="74" cy="10" r="3" className="fill-surface-alt" />
      <g
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-on-surface"
      >
        <circle cx="62" cy="48" r="10" className="fill-surface-alt" />
        <path d="M 54 60 C 50 67 50 82 56 90 L 82 90 C 86 90 88 94 86 102" />
        <path d="M 62 60 C 66 68 66 80 62 90" />
        <path d="M 63 65 L 77 72" />
        <path d="M 53 66 L 73 74" />
      </g>
      <path
        d="M 74 64 L 86 60 L 97 65 L 107 61 L 107 81 L 97 85 L 86 80 L 74 84 Z"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className="fill-surface stroke-accent"
      />
      <g strokeWidth="1.6" strokeDasharray="2 2" className="stroke-accent">
        <line x1="86" y1="60" x2="86" y2="80" />
        <line x1="97" y1="65" x2="97" y2="85" />
      </g>
      <path
        d="M 79 75 C 83 71 91 74 101 69"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="2.5 2.5"
        className="stroke-primary"
      />
      <circle cx="101" cy="69" r="2.2" className="fill-primary" />
    </svg>
  );
}

/** The 500 page: a learner at a laptop whose screen shows a broken plug. */
export function BrokenPlug({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 176" fill="none" aria-hidden className={className}>
      <circle
        cx="110"
        cy="88"
        r="76"
        strokeWidth="1.5"
        strokeOpacity="0.25"
        className="fill-secondary-hover stroke-accent-on-dark"
      />
      <line
        x1="28"
        y1="146"
        x2="192"
        y2="146"
        strokeWidth="2"
        strokeOpacity="0.45"
        strokeLinecap="round"
        className="stroke-accent-on-dark"
      />
      <g
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-on-surface-inverse"
      >
        <circle cx="72" cy="56" r="14" />
        <path d="M 48 112 C 48 88 58 76 72 76 C 86 76 94 88 94 112" />
        <path d="M 86 92 L 108 114 L 122 114" />
      </g>
      <circle cx="94" cy="40" r="2.5" className="fill-accent-on-dark" />
      <circle cx="102" cy="34" r="1.8" className="fill-accent-on-dark" />
      <rect
        x="116"
        y="76"
        width="68"
        height="48"
        rx="6"
        strokeWidth="2.4"
        className="fill-on-surface stroke-on-surface-inverse"
      />
      <rect x="122" y="82" width="56" height="36" rx="3" className="fill-secondary-hover" />
      <path
        d="M 106 126 L 188 126 L 194 134 C 195 136 193 138 190 138 L 104 138 C 101 138 99 136 100 134 Z"
        strokeWidth="2.2"
        strokeLinejoin="round"
        className="fill-on-surface stroke-on-surface-inverse"
      />
      <g strokeLinecap="round" className="stroke-accent-on-dark">
        <path d="M 134 100 L 143 100" strokeWidth="2.2" />
        <rect x="142" y="95" width="7" height="10" rx="2" strokeWidth="2" />
        <line x1="149" y1="98" x2="152" y2="98" strokeWidth="1.8" />
        <line x1="149" y1="102" x2="152" y2="102" strokeWidth="1.8" />
      </g>
      <path
        d="M 152 91 L 154 95 M 153 106 L 151 110"
        strokeWidth="1.8"
        strokeLinecap="round"
        className="stroke-star"
      />
      <g className="stroke-on-surface-inverse">
        <rect x="155" y="95" width="7" height="10" rx="2" strokeWidth="2" />
        <path d="M 162 100 L 169 100" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
