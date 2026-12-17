import { useId } from 'react'

interface BrandLogoProps {
  size?: number
  className?: string
  showBackdrop?: boolean
}

/**
 * AI科级星 (AIKJX.com) 品牌徽标：
 * 星球球体 + 3D 前后遮挡倾斜轨道环 + 四芒星智核 + 轨道脉冲卫星。
 */
export function BrandLogo({
  size = 40,
  className = '',
  showBackdrop = true,
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, '')
  const bgId = `aikjx-bg-${uid}`
  const planetId = `aikjx-planet-${uid}`
  const ringId = `aikjx-ring-${uid}`
  const starId = `aikjx-star-${uid}`
  const glowId = `aikjx-glow-${uid}`

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      role="img"
      aria-label="AI科级星 AIKJX Logo"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B1120" />
          <stop offset="55%" stopColor="#131B38" />
          <stop offset="100%" stopColor="#1E1445" />
        </linearGradient>

        <radialGradient id={planetId} cx="36%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="32%" stopColor="#4F46E5" />
          <stop offset="76%" stopColor="#312E81" />
          <stop offset="100%" stopColor="#0F172A" />
        </radialGradient>

        <linearGradient id={ringId} x1="8" y1="48" x2="56" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="48%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#E879F9" />
        </linearGradient>

        <linearGradient id={starId} x1="32" y1="18" x2="32" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#A5F3FC" />
        </linearGradient>

        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
        </radialGradient>
      </defs>

      {showBackdrop && (
        <>
          <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
          <rect
            x="2.75"
            y="2.75"
            width="58.5"
            height="58.5"
            rx="15.25"
            stroke={`url(#${ringId})`}
            strokeOpacity="0.38"
            strokeWidth="1.5"
          />
          <circle cx="32" cy="32" r="24" fill={`url(#${glowId})`} />
        </>
      )}

      {/* 轨道后半弧（被星球遮挡） */}
      <g transform="rotate(-24 32 32)">
        <path
          d="M 8 32 A 24 8.2 0 0 1 56 32"
          stroke={`url(#${ringId})`}
          strokeWidth="2.4"
          strokeOpacity="0.55"
          strokeLinecap="round"
        />
      </g>

      {/* 核心科技星球 */}
      <circle cx="32" cy="32" r="14.5" fill={`url(#${planetId})`} />
      {/* 星球边缘高光 */}
      <circle
        cx="32"
        cy="32"
        r="14.2"
        stroke="#A5F3FC"
        strokeOpacity="0.4"
        strokeWidth="0.7"
      />
      {/* 星球内部微纬线（科技感） */}
      <path
        d="M 20.5 27.5 Q 32 23 43.5 27.5"
        stroke="#BAE6FD"
        strokeOpacity="0.22"
        strokeWidth="0.8"
        fill="none"
      />
      <path
        d="M 20.5 36.5 Q 32 41 43.5 36.5"
        stroke="#C4B5FD"
        strokeOpacity="0.2"
        strokeWidth="0.8"
        fill="none"
      />

      {/* 轨道前半弧（凌驾星球之上） */}
      <g transform="rotate(-24 32 32)">
        <path
          d="M 56 32 A 24 8.2 0 0 1 8 32"
          stroke={`url(#${ringId})`}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        {/* 轨道前沿巡检卫星节点 */}
        <circle cx="51.2" cy="35.6" r="2.7" fill="#FFFFFF" />
        <circle cx="51.2" cy="35.6" r="4.6" fill="#38BDF8" fillOpacity="0.35" />
      </g>

      {/* 中央精密四芒星（科级星智核） */}
      <path
        d="M 32 20.5 L 34.5 29.5 L 43.5 32 L 34.5 34.5 L 32 43.5 L 29.5 34.5 L 20.5 32 L 29.5 29.5 Z"
        fill={`url(#${starId})`}
      />
      <circle cx="32" cy="32" r="2" fill="#38BDF8" />

      {/* 右上角微星点 */}
      <circle cx="50" cy="14" r="1.3" fill="#E0F2FE" fillOpacity="0.9" />
      <circle cx="15" cy="49" r="1" fill="#A5B4FC" fillOpacity="0.7" />
    </svg>
  )
}
