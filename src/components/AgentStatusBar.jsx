import React from 'react'

const STATUS_CONFIG = {
  idle:    { color: '#6b7280', label: 'IDLE',    dot: '#6b7280' },
  running: { color: '#facc15', label: 'RUNNING', dot: '#facc15' },
  done:    { color: '#00ff88', label: 'DONE',    dot: '#00ff88' },
  error:   { color: '#ef4444', label: 'ERROR',   dot: '#ef4444' },
}

function formatLastRun(isoString) {
  if (!isoString) return 'Never'
  const diff = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000)
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  return `${Math.floor(diff / 3600)}h ago`
}

function AgentPill({ icon, name, agentData }) {
  const status = agentData?.status || 'idle'
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.idle
  const isRunning = status === 'running'

  return (
    <div
      className="mono"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '8px 16px',
        background: '#0d1529',
        border: `1px solid ${isRunning ? cfg.color + '88' : '#1a2540'}`,
        borderRadius: '999px',
        fontSize: '12px',
        transition: 'all 0.3s',
        animation: isRunning ? (name === 'Scout' ? 'pulse-blue 1.5s ease-in-out infinite' : 'pulse-green 1.5s ease-in-out infinite') : 'none',
        boxShadow: isRunning ? `0 0 12px ${cfg.color}44, 0 0 24px ${cfg.color}22` : '0 0 4px #00000044',
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ fontSize: '16px' }}>{icon}</span>
      <span style={{ color: '#a0aec0', fontWeight: 600, letterSpacing: '0.05em' }}>{name}</span>
      <span
        style={{
          width: '7px',
          height: '7px',
          borderRadius: '50%',
          background: cfg.dot,
          boxShadow: `0 0 6px ${cfg.dot}`,
          display: 'inline-block',
          flexShrink: 0,
        }}
      />
      <span style={{ color: cfg.color, fontWeight: 700, fontSize: '11px', letterSpacing: '0.08em' }}>
        {cfg.label}
      </span>
      <span style={{ color: '#4b5563', fontSize: '11px' }}>
        | Last: {formatLastRun(agentData?.lastRun)}
      </span>
    </div>
  )
}

export default function AgentStatusBar({ agentStatus }) {
  const scout    = agentStatus?.scout    || {}
  const analyst  = agentStatus?.analyst  || {}
  const allocator = agentStatus?.allocator || {}

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '12px 24px',
        background: '#080d1c',
        borderBottom: '1px solid #1a2540',
        flexWrap: 'wrap',
      }}
    >
      <span style={{ color: '#4b5563', fontSize: '11px', fontFamily: 'JetBrains Mono, monospace', marginRight: '4px', letterSpacing: '0.1em' }}>
        AGENTS
      </span>
      <AgentPill icon="🔍" name="Scout"    agentData={scout} />
      <AgentPill icon="📊" name="Analyst"  agentData={analyst} />
      <AgentPill icon="💸" name="Allocator" agentData={allocator} />
      {agentStatus?.nextRun && (
        <span style={{ marginLeft: 'auto', color: '#4b5563', fontSize: '11px', fontFamily: 'JetBrains Mono, monospace' }}>
          NEXT AUTO-RUN: <span style={{ color: '#00c8ff' }}>{agentStatus.nextRun}</span>
        </span>
      )}
    </div>
  )
}
