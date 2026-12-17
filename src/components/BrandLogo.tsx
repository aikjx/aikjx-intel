import { useId } from 'react'

interface BrandLogoProps {
  size?: number
  className?: string
  showBackdrop?: boolean
}

/**
 * AI科级星 (AIKJX.com) 品牌徽标：
 * 明暗立体科技星球 + 单向跃升轨迹弧 + 几何「A / Δ」AI 棱镜星标。
 * 完全避免十字形与对称眼形结构，兼顾 16px favicon 与大尺寸展示清晰度。
 */
export function BrandLogo({
  size = 40,
  className = '',
  showBackdrop = true,
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, '')
  const bgId = `aikjx-bg-${uid}`
  const borderId = `aikjx-border-${uid}`
  const planetId = `aikjx-planet-${uid}`
  const rimId = `aikjx-rim-${uid}`
  const arcId = `aikjx-arc-${uid}`
  const prismId = `aikjx-prism-${uid}`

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
        <linearGradient id={bgId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#070B14" />
          <stop offset="60%" stopColor="#10182F" />
          <stop offset="100%" stopColor="#1A133B" />
        </linearGradient>

        <linearGradient id={borderId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
          <stop offset="50%" stopColor="#818CF8" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#C084FC" stopOpacity="0.45" />
        </linearGradient>

        {/* 左上受光、右下入影的立体星球渐变 */}
        <radialGradient id={planetId} cx="28%" cy="24%" r="76%">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="30%" stopColor="#3B82F6" />
          <stop offset="68%" stopColor="#312E81" />
          <stop offset="100%" stopColor="#0B1024" />
        </radialGradient>

        {/* 星球左上月牙亮边 */}
        <linearGradient id={rimId} x1="12" y1="16" x2="36" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
        </linearGradient>

        {/* 单向跃升轨迹弧 */}
        <linearGradient id={arcId} x1="10" y1="50" x2="54" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.1" />
          <stop offset="45%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#E879F9" />
        </linearGradient>

        {/* 右上 AI 几何棱镜 A 字徽章 */}
        <linearGradient id={prismId} x1="34" y1="12" x2="52" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#BAE6FD" />
          <stop offset="100%" stopColor="#C4B5FD" />
        </linearGradient>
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
            stroke={`url(#${borderId})`}
            strokeWidth="1.5"
          />
        </>
      )}

      {/* 左下-中心主体科技星球（无中心圆点、无眼形线） */}
      <circle cx="27" cy="37" r="16.5" fill={`url(#${planetId})`} />
      {/* 星球左上角边缘辉光 */}
      <path
        d="M 13.5 27.5 A 16.5 16.5 0 0 1 39.5 26"
        stroke={`url(#${rimId})`}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />

      {/* 左下向右上飞跃的单向开放轨道弧 */}
      <path
        d="M 9 46 C 17 51, 37 44, 51 17"
        stroke={`url(#${arcId})`}
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />

      {/* 右上角 AI 锐角三角棱镜（「A」字跃升造型） */}
      <path
        d="M 42.5 12.5 L 53.5 31.5 L 47.6 31.5 L 42.5 22.2 L 37.4 31.5 L 31.5 31.5 Z"
        fill={`url(#${prismId})`}
      />
      {/* 棱镜底部斜切能量条 */}
      <path
        d="M 38.8 27.8 L 46.2 27.8 L 47.7 30.6 L 37.3 30.6 Z"
        fill="#38BDF8"
      />

      {/* 极简两颗不对称星点 */}
      <circle cx="15" cy="15.5" r="1.8" fill="#67E8F9" fillOpacity="0.9" />
      <circle cx="52.5" cy="45.5" r="1.4" fill="#C084FC" fillOpacity="0.85" />
    </svg>
  )
}
