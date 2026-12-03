import type { CombatReportEntry } from '../cards/card'

export function CombatReportModal({
  bossName,
  winner,
  entries,
  onClose,
}: {
  bossName: string
  winner: 'party' | 'boss' | null
  entries: CombatReportEntry[]
  onClose?: () => void
}) {
  if (!entries.length) return null
  const maxScore = Math.max(
    1,
    ...entries.map((e) => e.directDamage + e.buffDamageGiven + e.healingDone + e.shieldBlocked),
  )

  return (
    <aside className="combat-report-panel" role="region" aria-label="Taistelun loppuraportti">
      <div className="combat-report-head">
        <div>
          <strong>{winner === 'party' ? `🏆 ${bossName} kukistettu!` : `💀 ${bossName} voitti!`}</strong>
          <span>Loppuraportti · Vahinko, Support-buffit, Parannus &amp; Luutti</span>
        </div>
        {onClose && (
          <button type="button" className="combat-report-close" onClick={onClose} aria-label="Sulje raportti">
            ×
          </button>
        )}
      </div>

      <div className="combat-report-list">
        {entries.map((e, idx) => {
          const total = e.directDamage + e.buffDamageGiven
          const directPct = Math.round((e.directDamage / maxScore) * 100)
          const buffPct = Math.round((e.buffDamageGiven / maxScore) * 100)
          const healPct = Math.round((e.healingDone / maxScore) * 100)
          const shieldPct = Math.round((e.shieldBlocked / maxScore) * 100)
          return (
            <div key={e.slotId} className={`report-row${idx === 0 ? ' mvp' : ''}`}>
              <div className="report-row-top">
                <span className="report-name">
                  {idx === 0 && <em className="mvp-crown" title="MVP (#1 · +7% kultabonus)">👑 </em>}
                  {idx === 1 && <em className="mvp-crown" title="#2 · +5% kultabonus">🥈 </em>}
                  {idx === 2 && <em className="mvp-crown" title="#3 · +3% kultabonus">🥉 </em>}
                  <b>{e.name}</b> <small>{e.heroName} · {e.role}</small>
                </span>
                <span className="report-loot-tags">
                  {(e.goldWon ?? 0) > 0 && (
                    <span
                      className="loot-badge gold"
                      title={e.goldBonusPct ? `Sisältää Top-${idx + 1} bonuksen (+${e.goldBonusPct}%)` : 'Tasajako-osuus potista'}
                    >
                      🪙 +{e.goldWon!.toFixed(2).replace(/\.?0+$/, '')}
                      {e.goldBonusPct ? ` (+${e.goldBonusPct}%)` : ''}
                    </span>
                  )}
                  {e.equipPacksWon > 0 && <span className="loot-badge equip">🎁 ×{e.equipPacksWon}</span>}
                  {e.heroPacksWon > 0 && <span className="loot-badge hero">🌟 ×{e.heroPacksWon}</span>}
                  {e.doubleAttacks > 0 && <span className="loot-badge dbl">⚡ ×{e.doubleAttacks}</span>}
                </span>
              </div>

              <div className="report-bars">
                <div className="report-bar-track">
                  {directPct > 0 && <span className="bar-seg direct" style={{ width: `${directPct}%` }} title={`Suora vahinko: ${e.directDamage}`} />}
                  {buffPct > 0 && <span className="bar-seg support" style={{ width: `${buffPct}%` }} title={`Buff-vahinko (Support): +${e.buffDamageGiven}`} />}
                  {healPct > 0 && <span className="bar-seg heal" style={{ width: `${healPct}%` }} title={`Parannus: ${e.healingDone}`} />}
                  {shieldPct > 0 && <span className="bar-seg shield" style={{ width: `${shieldPct}%` }} title={`Kilpi torjui: ${e.shieldBlocked}`} />}
                </div>
              </div>

              <div className="report-metrics">
                <span className="m-dmg">⚔ {total}{e.buffDamageGiven > 0 ? ` (${e.directDamage} + ${e.buffDamageGiven} buff)` : ''}</span>
                {e.healingDone > 0 && <span className="m-heal">💚 +{e.healingDone}</span>}
                {e.shieldBlocked > 0 && <span className="m-shield">🛡 {e.shieldBlocked}</span>}
              </div>
            </div>
          )
        })}
      </div>
    </aside>
  )
}
