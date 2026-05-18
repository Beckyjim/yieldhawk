import React, { useState, useMemo } from 'react'

function ScoreBar({ score }) {
  const pct = Math.max(0, Math.min(10, score)) * 10
  // Color gradient: red(0) → yellow(5) → green(10)
  function scoreColor(s) {
    if (s >= 7.5) return '#00ff88'
    if (s >= 5)   return '#facc15'
    if (s >= 2.5) return '#f97316'
    return '#ef4444'
  }
  const color = scoreColor(score)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: '80px' }}>
      <div style={{ flex: 1, height: '6px', background: '#1a2540', borderRadius: '3px', overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: color,
            borderRadius: '3px',
            boxShadow: `0 0 6px ${color}88`,
            transition: 'width 0.4s ease',
          }}
        />
      </div>
      <span style={{ color, fontFamily: 'JetBrains Mono, monospace', fontSize: '11px', fontWeight: 700, minWidth: '22px' }}>
        {Number(score).toFixed(1)}
      </span>
    </div>
  )
}

function AuditBadge({ audited }) {
  if (audited) {
    return (
      <span style={{
        color: '#00ff88',
        fontSize: '13px',
        fontWeight: 700,
        textShadow: '0 0 8px #00ff8888',
      }} title="Audited">✓ Audited</span>
    )
  }
  return (
    <span style={{
      color: '#facc15',
      fontSize: '13px',
      fontWeight: 700,
      textShadow: '0 0 8px #facc1588',
    }} title="Not audited">⚠ Unaudited</span>
  )
}

function formatTVL(tvl) {
  if (!tvl && tvl !== 0) return '—'
  const n = Number(tvl)
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`
  return `$${n.toFixed(0)}`
}

function formatAPY(apy) {
  if (apy === null || apy === undefined) return '—'
  return `${Number(apy).toFixed(2)}%`
}

const SORT_KEYS = ['apy', 'tvl', 'score', 'suggestedAllocation']

export default function PoolTable({ ranked = [] }) {
  const [sortKey, setSortKey] = useState('apy')
  const [sortDir, setSortDir] = useState('desc')
  const [hovered, setHovered] = useState(null)

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir(d => d === 'desc' ? 'asc' : 'desc')
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const sorted = useMemo(() => {
    return [...ranked].sort((a, b) => {
      const av = a[sortKey] ?? 0
      const bv = b[sortKey] ?? 0
      return sortDir === 'desc' ? bv - av : av - bv
    })
  }, [ranked, sortKey, sortDir])

  function SortIcon({ colKey }) {
    if (sortKey !== colKey) return <span style={{ color: '#2d3748', marginLeft: '4px' }}>⇅</span>
    return <span style={{ color: '#00ff88', marginLeft: '4px' }}>{sortDir === 'desc' ? '↓' : '↑'}</span>
  }

  const thStyle = (key) => ({
    padding: '10px 14px',
    textAlign: key === 'protocol' || key === 'name' || key === 'audit' || key === 'chain' ? 'left' : 'right',
    color: '#00ff88',
    fontFamily: 'JetBrains Mono, monospace',
    fontSize: '11px',
    fontWeight: 700,
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    cursor: SORT_KEYS.includes(key) ? 'pointer' : 'default',
    borderBottom: '1px solid #1a2540',
    background: '#080d1c',
    whiteSpace: 'nowrap',
    userSelect: 'none',
  })

  const tdStyle = (align = 'left') => ({
    padding: '10px 14px',
    textAlign: align,
    fontSize: '13px',
    borderBottom: '1px solid #0f1830',
    verticalAlign: 'middle',
    whiteSpace: 'nowrap',
  })

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      {sorted.length === 0 ? (
        <div style={{
          padding: '48px 24px',
          textAlign: 'center',
          color: '#4b5563',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: '13px',
        }}>
          <div style={{ fontSize: '32px', marginBottom: '12px' }}>📡</div>
          <div>No pool data — run agents to populate rankings</div>
        </div>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'auto' }}>
          <thead>
            <tr>
              <th style={thStyle('rank')}>#</th>
              <th style={thStyle('protocol')}>Protocol</th>
              <th style={thStyle('name')}>Pool</th>
              <th style={thStyle('chain')}>Chain</th>
              <th style={{ ...thStyle('apy'), textAlign: 'right', cursor: 'pointer' }} onClick={() => handleSort('apy')}>
                APY <SortIcon colKey="apy" />
              </th>
              <th style={{ ...thStyle('tvl'), textAlign: 'right', cursor: 'pointer' }} onClick={() => handleSort('tvl')}>
                TVL <SortIcon colKey="tvl" />
              </th>
              <th style={{ ...thStyle('score'), textAlign: 'right', cursor: 'pointer' }} onClick={() => handleSort('score')}>
                Score <SortIcon colKey="score" />
              </th>
              <th style={{ ...thStyle('suggestedAllocation'), textAlign: 'right', cursor: 'pointer' }} onClick={() => handleSort('suggestedAllocation')}>
                Alloc% <SortIcon colKey="suggestedAllocation" />
              </th>
              <th style={thStyle('audit')}>Audit</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((pool, idx) => {
              const isHovered = hovered === idx
              return (
                <tr
                  key={`${pool.name}-${pool.protocol}-${idx}`}
                  onMouseEnter={() => setHovered(idx)}
                  onMouseLeave={() => setHovered(null)}
                  style={{
                    background: isHovered ? '#00ff8806' : idx % 2 === 0 ? '#0a0f1e' : '#080d1c',
                    transition: 'background 0.15s',
                    boxShadow: isHovered ? 'inset 0 0 20px #00ff8806' : 'none',
                  }}
                >
                  <td style={{ ...tdStyle('center'), color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', width: '36px' }}>
                    {idx + 1}
                  </td>
                  <td style={{ ...tdStyle('left') }}>
                    <span style={{
                      color: '#00c8ff',
                      fontFamily: 'JetBrains Mono, monospace',
                      fontWeight: 700,
                      fontSize: '12px',
                      textShadow: isHovered ? '0 0 8px #00c8ff88' : 'none',
                    }}>
                      {pool.protocol || '—'}
                    </span>
                  </td>
                  <td style={{ ...tdStyle('left'), color: '#e0e8ff', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {pool.name || '—'}
                  </td>
                  <td style={{ ...tdStyle('left') }}>
                    <span style={{
                      background: '#1a2540',
                      color: '#a0aec0',
                      padding: '2px 8px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}>
                      {pool.chain || 'ETH'}
                    </span>
                  </td>
                  <td style={{ ...tdStyle('right') }}>
                    <span style={{
                      fontFamily: 'JetBrains Mono, monospace',
                      fontSize: '15px',
                      fontWeight: 700,
                      color: '#00ff88',
                      textShadow: isHovered ? '0 0 10px #00ff8899' : '0 0 6px #00ff8855',
                    }}>
                      {formatAPY(pool.apy)}
                    </span>
                  </td>
                  <td style={{ ...tdStyle('right'), color: '#a0aec0', fontFamily: 'JetBrains Mono, monospace', fontSize: '12px' }}>
                    {formatTVL(pool.tvl)}
                  </td>
                  <td style={{ ...tdStyle('right'), minWidth: '100px' }}>
                    <ScoreBar score={pool.score ?? 0} />
                  </td>
                  <td style={{ ...tdStyle('right') }}>
                    <span style={{
                      fontFamily: 'JetBrains Mono, monospace',
                      color: '#00c8ff',
                      fontSize: '13px',
                      fontWeight: 600,
                    }}>
                      {pool.suggestedAllocation != null ? `${pool.suggestedAllocation}%` : '—'}
                    </span>
                  </td>
                  <td style={{ ...tdStyle('left') }}>
                    <AuditBadge audited={pool.audit} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
