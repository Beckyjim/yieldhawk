import React from 'react'

function formatTVL(tvl) {
  if (!tvl && tvl !== 0) return '—'
  const n = Number(tvl)
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`
  return `$${n.toFixed(0)}`
}

function RiskBadge({ riskLevel }) {
  const risk = (riskLevel || 'medium').toLowerCase()
  const config = {
    low:    { color: '#00ff88', bg: '#00ff8812', label: '▼ LOW RISK' },
    medium: { color: '#facc15', bg: '#facc1512', label: '◆ MED RISK' },
    high:   { color: '#ef4444', bg: '#ef444412', label: '▲ HIGH RISK' },
  }
  const cfg = config[risk] || config.medium
  return (
    <span style={{
      background: cfg.bg,
      border: `1px solid ${cfg.color}44`,
      color: cfg.color,
      padding: '3px 10px',
      borderRadius: '4px',
      fontFamily: 'JetBrains Mono, monospace',
      fontSize: '11px',
      fontWeight: 700,
      letterSpacing: '0.08em',
      textShadow: `0 0 6px ${cfg.color}66`,
    }}>
      {cfg.label}
    </span>
  )
}

export default function TopPickCard({ topPick, riskLevel, onAllocate }) {
  if (!topPick) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        padding: '40px 24px',
        textAlign: 'center',
        minHeight: '240px',
      }}>
        <div style={{ fontSize: '48px' }}>🎯</div>
        <div style={{ color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', fontSize: '13px' }}>
          No top pick yet
        </div>
        <div style={{ color: '#2d3748', fontFamily: 'JetBrains Mono, monospace', fontSize: '11px' }}>
          Run agents to analyze yield opportunities
        </div>
      </div>
    )
  }

  const apy = topPick.apy != null ? Number(topPick.apy).toFixed(2) : '—'
  const [apyInt, apyDec] = apy.includes('.') ? apy.split('.') : [apy, '00']

  return (
    <div style={{ padding: '4px' }}>
      {/* Trophy header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '16px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '18px' }}>🏆</span>
          <span style={{
            color: '#00ff88',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: '13px',
            fontWeight: 700,
            letterSpacing: '0.15em',
            textShadow: '0 0 10px #00ff8888',
          }}>
            TOP PICK
          </span>
        </div>
        <RiskBadge riskLevel={riskLevel} />
      </div>

      {/* Protocol + Pool name */}
      <div style={{ marginBottom: '12px' }}>
        <div style={{
          color: '#00c8ff',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: '11px',
          fontWeight: 700,
          letterSpacing: '0.12em',
          textShadow: '0 0 8px #00c8ff66',
          marginBottom: '4px',
        }}>
          {topPick.protocol || '—'}
        </div>
        <div style={{
          color: '#e0e8ff',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: '14px',
          fontWeight: 600,
        }}>
          {topPick.name || '—'}
        </div>
      </div>

      {/* Giant APY */}
      <div style={{
        display: 'flex',
        alignItems: 'flex-end',
        gap: '4px',
        marginBottom: '20px',
        padding: '16px',
        background: '#00ff8806',
        border: '1px solid #00ff8822',
        borderRadius: '8px',
        boxShadow: 'inset 0 0 24px #00ff8806',
      }}>
        <div>
          <div style={{ color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px', marginBottom: '2px', letterSpacing: '0.12em' }}>
            ANNUAL YIELD
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0' }}>
            <span style={{
              color: '#00ff88',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: '52px',
              fontWeight: 800,
              lineHeight: 1,
              textShadow: '0 0 20px #00ff8899, 0 0 40px #00ff8855, 0 0 60px #00ff8833',
              letterSpacing: '-2px',
            }}>
              {apyInt}
            </span>
            <span style={{
              color: '#00ff88',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: '28px',
              fontWeight: 800,
              lineHeight: 1,
              textShadow: '0 0 12px #00ff8899',
              opacity: 0.8,
            }}>
              .{apyDec}%
            </span>
          </div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', paddingBottom: '4px' }}>
          {topPick.chain && (
            <span style={{
              background: '#1a2540',
              color: '#a0aec0',
              padding: '2px 8px',
              borderRadius: '4px',
              fontSize: '11px',
              fontFamily: 'JetBrains Mono, monospace',
            }}>
              {topPick.chain}
            </span>
          )}
          {topPick.audit != null && (
            <span style={{
              color: topPick.audit ? '#00ff88' : '#facc15',
              fontSize: '11px',
              fontFamily: 'JetBrains Mono, monospace',
            }}>
              {topPick.audit ? '✓ Audited' : '⚠ Unaudited'}
            </span>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr 1fr',
        gap: '8px',
        marginBottom: '16px',
      }}>
        {[
          { label: 'TVL', value: formatTVL(topPick.tvl) },
          { label: 'SCORE', value: topPick.score != null ? `${Number(topPick.score).toFixed(1)}/10` : '—' },
          { label: 'ALLOC', value: topPick.suggestedAllocation != null ? `${topPick.suggestedAllocation}%` : '—' },
        ].map(({ label, value }) => (
          <div key={label} style={{
            background: '#0a0f1e',
            border: '1px solid #1a2540',
            borderRadius: '6px',
            padding: '8px 10px',
            textAlign: 'center',
          }}>
            <div style={{ color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', fontSize: '9px', letterSpacing: '0.12em', marginBottom: '4px' }}>
              {label}
            </div>
            <div style={{ color: '#00c8ff', fontFamily: 'JetBrains Mono, monospace', fontSize: '13px', fontWeight: 700 }}>
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* Allocate button */}
      <button
        className="btn-green"
        onClick={() => onAllocate && onAllocate(topPick)}
        style={{
          width: '100%',
          padding: '12px',
          borderRadius: '6px',
          fontSize: '13px',
          letterSpacing: '0.1em',
        }}
      >
        💸 ALLOCATE HERE
      </button>
    </div>
  )
}
