import React, { useEffect, useRef } from 'react'

const AGENT_COLORS = {
  Scout:    '#00c8ff',
  Analyst:  '#facc15',
  Allocator: '#00ff88',
  ERROR:    '#ef4444',
  SYSTEM:   '#a0aec0',
}

function getAgentColor(agent) {
  if (!agent) return '#a0aec0'
  const upper = agent.toUpperCase()
  if (upper.includes('ERROR')) return AGENT_COLORS.ERROR
  if (upper.includes('SCOUT')) return AGENT_COLORS.Scout
  if (upper.includes('ANALYST')) return AGENT_COLORS.Analyst
  if (upper.includes('ALLOCATOR')) return AGENT_COLORS.Allocator
  return AGENT_COLORS.SYSTEM
}

function getAgentIcon(agent) {
  if (!agent) return '◆'
  const upper = agent.toUpperCase()
  if (upper.includes('ERROR')) return '✖'
  if (upper.includes('SCOUT')) return '🔍'
  if (upper.includes('ANALYST')) return '📊'
  if (upper.includes('ALLOCATOR')) return '💸'
  return '●'
}

function formatTimestamp(ts) {
  if (!ts) return '??:??:??'
  try {
    const d = new Date(ts)
    return d.toTimeString().slice(0, 8)
  } catch {
    return '??:??:??'
  }
}

export default function AgentLog({ logs = [] }) {
  const bottomRef = useRef(null)
  const containerRef = useRef(null)

  // Autoscroll to bottom when new logs arrive
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logs.length])

  // Show last 50 entries
  const visible = logs.slice(-50)

  return (
    <div
      ref={containerRef}
      style={{
        background: '#050810',
        border: '1px solid #1a2540',
        borderRadius: '6px',
        padding: '0',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        height: '260px',
      }}
    >
      {/* Terminal header */}
      <div style={{
        padding: '8px 14px',
        background: '#080d1c',
        borderBottom: '1px solid #1a2540',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        flexShrink: 0,
      }}>
        <span style={{ color: '#ef4444', fontSize: '10px' }}>●</span>
        <span style={{ color: '#facc15', fontSize: '10px' }}>●</span>
        <span style={{ color: '#00ff88', fontSize: '10px' }}>●</span>
        <span style={{
          color: '#4b5563',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: '11px',
          marginLeft: '8px',
          letterSpacing: '0.1em',
        }}>
          AGENT LOG — {visible.length} entries
        </span>
        <span style={{
          marginLeft: 'auto',
          width: '8px',
          height: '8px',
          background: logs.length > 0 ? '#00ff88' : '#4b5563',
          borderRadius: '50%',
          boxShadow: logs.length > 0 ? '0 0 6px #00ff88' : 'none',
          display: 'inline-block',
          flexShrink: 0,
        }} />
      </div>

      {/* Log body */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 14px',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: '12px',
          lineHeight: '1.6',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px',
        }}
      >
        {visible.length === 0 ? (
          <div style={{ color: '#2d3748', paddingTop: '40px', textAlign: 'center' }}>
            <span style={{ color: '#00ff8844' }}>{'>'}</span>
            <span style={{ color: '#2d3748' }}> Awaiting agent activity...</span>
            <span style={{ color: '#00ff88', animation: 'none' }}>█</span>
          </div>
        ) : (
          visible.map((entry, idx) => {
            const agentColor = getAgentColor(entry.agent)
            const icon = getAgentIcon(entry.agent)
            const isError = entry.agent?.toUpperCase().includes('ERROR')
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  gap: '8px',
                  alignItems: 'flex-start',
                  padding: '2px 4px',
                  borderRadius: '3px',
                  background: isError ? '#ef444408' : 'transparent',
                  borderLeft: isError ? '2px solid #ef444444' : '2px solid transparent',
                }}
              >
                <span style={{ color: '#2d3748', flexShrink: 0, fontSize: '11px', paddingTop: '1px' }}>
                  [{formatTimestamp(entry.timestamp)}]
                </span>
                <span style={{ flexShrink: 0, fontSize: '11px' }}>{icon}</span>
                <span style={{
                  color: agentColor,
                  fontWeight: 700,
                  flexShrink: 0,
                  fontSize: '11px',
                  textShadow: `0 0 6px ${agentColor}66`,
                  minWidth: '72px',
                }}>
                  {entry.agent || 'SYSTEM'}:
                </span>
                <span style={{
                  color: isError ? '#fca5a5' : '#8899bb',
                  flex: 1,
                  wordBreak: 'break-word',
                  fontSize: '11px',
                }}>
                  {entry.message}
                </span>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
