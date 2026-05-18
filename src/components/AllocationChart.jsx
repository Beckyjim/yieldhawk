import React from 'react'

const BAR_COLORS = [
  '#00ff88',
  '#00c8ff',
  '#7b61ff',
  '#ff6b35',
  '#ffd700',
  '#ff4d8f',
  '#00e5cc',
  '#a855f7',
]

function formatTVL(tvl) {
  if (!tvl && tvl !== 0) return ''
  const n = Number(tvl)
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`
  return `$${n.toFixed(0)}`
}

export default function AllocationChart({ ranked = [] }) {
  // Filter pools with allocation > 0, normalize to sum to 100
  const pools = ranked.filter(p => (p.suggestedAllocation ?? 0) > 0)
  const total = pools.reduce((s, p) => s + (p.suggestedAllocation ?? 0), 0)

  // Normalize so they sum to 100 for display
  const normalized = pools.map(p => ({
    ...p,
    displayPct: total > 0 ? Math.round((p.suggestedAllocation / total) * 100 * 10) / 10 : 0,
  }))

  if (normalized.length === 0) {
    return (
      <div style={{
        padding: '32px 16px',
        textAlign: 'center',
        color: '#4b5563',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: '12px',
      }}>
        <div style={{ fontSize: '28px', marginBottom: '8px' }}>📊</div>
        <div>Run analysis to see allocations</div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {normalized.map((pool, idx) => {
        const color = BAR_COLORS[idx % BAR_COLORS.length]
        const pct = pool.displayPct
        return (
          <div key={`${pool.name}-${idx}`} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '8px',
                    height: '8px',
                    borderRadius: '2px',
                    background: color,
                    boxShadow: `0 0 6px ${color}`,
                    flexShrink: 0,
                  }}
                />
                <span style={{
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: '11px',
                  color: '#a0aec0',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  maxWidth: '120px',
                }} title={`${pool.protocol} — ${pool.name}`}>
                  <span style={{ color: color, fontWeight: 700 }}>{pool.protocol}</span>
                  <span style={{ color: '#4b5563' }}> / </span>
                  <span>{pool.name?.length > 12 ? pool.name.slice(0, 12) + '…' : pool.name}</span>
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                {pool.apy != null && (
                  <span style={{ color: '#00ff88', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px' }}>
                    {Number(pool.apy).toFixed(1)}% APY
                  </span>
                )}
                <span style={{
                  color,
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: '12px',
                  fontWeight: 700,
                  minWidth: '38px',
                  textAlign: 'right',
                  textShadow: `0 0 6px ${color}88`,
                }}>
                  {pct}%
                </span>
              </div>
            </div>
            <div style={{
              height: '8px',
              background: '#1a2540',
              borderRadius: '4px',
              overflow: 'hidden',
              position: 'relative',
            }}>
              <div
                style={{
                  height: '100%',
                  width: `${pct}%`,
                  background: color,
                  borderRadius: '4px',
                  boxShadow: `0 0 8px ${color}88, 0 0 16px ${color}44`,
                  transition: 'width 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
                  position: 'relative',
                }}
              >
                <div style={{
                  position: 'absolute',
                  right: 0,
                  top: 0,
                  bottom: 0,
                  width: '4px',
                  background: `${color}cc`,
                  filter: 'brightness(1.5)',
                }} />
              </div>
            </div>
          </div>
        )
      })}

      {/* Total verification row */}
      <div style={{
        marginTop: '8px',
        paddingTop: '10px',
        borderTop: '1px solid #1a2540',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <span style={{ color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}>
          TOTAL ALLOCATED
        </span>
        <span style={{
          color: '#00ff88',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: '13px',
          fontWeight: 700,
          textShadow: '0 0 8px #00ff8888',
        }}>
          {normalized.reduce((s, p) => s + p.displayPct, 0).toFixed(1)}%
        </span>
      </div>
    </div>
  )
}
