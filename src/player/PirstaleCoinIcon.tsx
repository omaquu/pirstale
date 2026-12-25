import { useId } from 'react'

/**
 * Crisp inline SVG replica of the Casino's brushed-gold Pirstale coin:
 * milled rim, dotted inner ring, and stamped serif P with a vertical bar through it.
 */
export function PirstaleCoinIcon({ size = 18, className }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const faceId = `pc-face-${uid}`
  const rimId = `pc-rim-${uid}`
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
    >
      <defs>
        <radialGradient id={faceId} cx="34%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#fff4b8" />
          <stop offset="38%" stopColor="#f0bd48" />
          <stop offset="78%" stopColor="#c78820" />
          <stop offset="100%" stopColor="#8a550c" />
        </radialGradient>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff3b5" />
          <stop offset="50%" stopColor="#d99d2b" />
          <stop offset="100%" stopColor="#7a4809" />
        </linearGradient>
      </defs>
      {/* Outer milled rim */}
      <circle cx="32" cy="32" r="30" fill={`url(#${rimId})`} stroke="#6e4108" strokeWidth="2" />
      {/* Inner coin face */}
      <circle cx="32" cy="32" r="25.5" fill={`url(#${faceId})`} stroke="#ffebb0" strokeWidth="1" strokeOpacity="0.65" />
      {/* Fine dotted inner ring */}
      <circle
        cx="32"
        cy="32"
        r="22"
        fill="none"
        stroke="#fff3c4"
        strokeWidth="1.7"
        strokeDasharray="1.8 4.1"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />
      {/* Stamped P with vertical bar — shadow */}
      <g transform="translate(1.4, 1.4)" fill="#6b3e0b" stroke="#6b3e0b">
        <text x="33.5" y="42.5" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontWeight="700" fontSize="34" stroke="none">P</text>
        <line x1="29.5" y1="13.5" x2="29.5" y2="50.5" strokeWidth="3.2" strokeLinecap="round" />
      </g>
      {/* Stamped P with vertical bar — top highlight */}
      <g transform="translate(-0.7, -0.7)" fill="#fff7cc" stroke="#fff7cc">
        <text x="33.5" y="42.5" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontWeight="700" fontSize="34" stroke="none">P</text>
        <line x1="29.5" y1="13.5" x2="29.5" y2="50.5" strokeWidth="3.2" strokeLinecap="round" />
      </g>
      {/* Stamped P with vertical bar — gold face */}
      <g fill="#f5c653" stroke="#f5c653">
        <text x="33.5" y="42.5" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontWeight="700" fontSize="34" stroke="none">P</text>
        <line x1="29.5" y1="13.5" x2="29.5" y2="50.5" strokeWidth="2.8" strokeLinecap="round" />
      </g>
    </svg>
  )
}
