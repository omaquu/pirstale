import { useEffect, useState } from 'react'

export function DamageNumber({
  damage,
  critical = false,
  delay = 420,
  target = 'Vartija',
  isHeal = false,
}: {
  damage: number
  critical?: boolean
  delay?: number
  target?: string
  isHeal?: boolean
}) {
  const [visible, setVisible] = useState(delay <= 0)
  const label = isHeal
    ? `${target} +${damage} HP`
    : `${target}${critical ? ' · Kriittinen osuma' : ''} −${damage} HP`

  useEffect(() => {
    if (delay <= 0) {
      setVisible(true)
      return
    }
    setVisible(false)
    const id = window.setTimeout(() => setVisible(true), delay)
    return () => clearTimeout(id)
  }, [delay, damage, critical, isHeal])

  if (!visible) return null

  return (
    <span
      className={`damage-pop-num${critical ? ' crit' : ''}${isHeal ? ' heal' : ''}`}
      role="img"
      aria-label={label}
    >
      {isHeal ? `+${damage}` : critical ? `${damage}!` : `-${damage}`}
    </span>
  )
}
