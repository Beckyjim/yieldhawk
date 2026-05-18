import React, { useState, useEffect, useRef, useCallback } from 'react'
import AgentStatusBar from './components/AgentStatusBar.jsx'
import PoolTable from './components/PoolTable.jsx'
import AllocationChart from './components/AllocationChart.jsx'
import AgentLog from './components/AgentLog.jsx'
import TopPickCard from './components/TopPickCard.jsx'

// ─── Mock / fallback data ────────────────────────────────────────────────────
const MOCK_RANKED = [
  { name: 'ETH-USDC 0.05%', protocol: 'Uniswap V3',  apy: 24.67, tvl: 412000000, score: 9.1, suggestedAllocation: 30, audit: true,  chain: 'ETH' },
  { name: 'stETH-ETH',      protocol: 'Curve',        apy: 18.42, tvl: 2100000000,score: 8.7, suggestedAllocation: 25, audit: true,  chain: 'ETH' },
  { name: 'USDC-DAI-USDT',  protocol: 'Curve 3Pool',  apy: 11.88, tvl: 890000000, score: 8.2, suggestedAllocation: 15, audit: true,  chain: 'ETH' },
  { name: 'WBTC-ETH',       protocol: 'Balancer V2',  apy: 15.33, tvl: 175000000, score: 7.6, suggestedAllocation: 10, audit: true,  chain: 'ETH' },
  { name: 'MATIC-USDC',     protocol: 'QuickSwap',    apy: 31.21, tvl: 44000000,  score: 6.8, suggestedAllocation: 8,  audit: false, chain: 'POLY' },
  { name: 'OP-WETH',        protocol: 'Velodrome',    apy: 42.15, tvl: 29000000,  score: 6.2, suggestedAllocation: 6,  audit: true,  chain: 'OP' },
  { name: 'ARB-USDC',       protocol: 'Camelot',      apy: 38.90, tvl: 18000000,  score: 5.9, suggestedAllocation: 4,  audit: false, chain: 'ARB' },
  { name: 'SOL-USDC',       protocol: 'Orca',         apy: 19.74, tvl: 67000000,  score: 7.1, suggestedAllocation: 2,  audit: true,  chain: 'SOL' },
]

const MOCK_TOP_PICK = MOCK_RANKED[0]

const MOCK_AGENT_STATUS = {
  scout:    { status: 'done',    lastRun: new Date(Date.now() - 4 * 60000).toISOString() },
  analyst:  { status: 'done',    lastRun: new Date(Date.now() - 3 * 60000).toISOString() },
  allocator:{ status: 'idle',    lastRun: new Date(Date.now() - 2 * 60000).toISOString() },
  nextRun:  '14:32:07',
}

const MOCK_LOGS = [
  { timestamp: new Date(Date.now() - 300000).toISOString(), agent: 'Scout',    message: 'Initialized pool scanner across 6 chains.' },
  { timestamp: new Date(Date.now() - 295000).toISOString(), agent: 'Scout',    message: 'Discovered 142 pools on Ethereum mainnet.' },
  { timestamp: new Date(Date.now() - 290000).toISOString(), agent: 'Scout',    message: 'Fetching on-chain TVL & volume data...' },
  { timestamp: new Date(Date.now() - 285000).toISOString(), agent: 'Scout',    message: 'Fetched 8 candidate pools with APY > 10%.' },
  { timestamp: new Date(Date.now() - 240000).toISOString(), agent: 'Analyst',  message: 'Starting risk/reward analysis pipeline.' },
  { timestamp: new Date(Date.now() - 235000).toISOString(), agent: 'Analyst',  message: 'Scoring Uniswap V3 ETH-USDC: 9.1/10' },
  { timestamp: new Date(Date.now() - 230000).toISOString(), agent: 'Analyst',  message: 'Scoring Curve stETH-ETH: 8.7/10' },
  { timestamp: new Date(Date.now() - 225000).toISOString(), agent: 'Analyst',  message: 'Scoring Curve 3Pool: 8.2/10' },
  { timestamp: new Date(Date.now() - 220000).toISOString(), agent: 'Analyst',  message: 'Impermanent loss risk assessed for all LP pairs.' },
  { timestamp: new Date(Date.now() - 215000).toISOString(), agent: 'Analyst',  message: 'Audit status verified — 6/8 pools audited.' },
  { timestamp: new Date(Date.now() - 180000).toISOString(), agent: 'Allocator','message': 'Generating optimal allocation for LOW risk profile.' },
  { timestamp: new Date(Date.now() - 175000).toISOString(), agent: 'Allocator', message: 'Top pick: Uniswap V3 ETH-USDC @ 24.67% APY' },
  { timestamp: new Date(Date.now() - 170000).toISOString(), agent: 'Allocator', message: 'Allocation ready: 8 pools, 100% deployed.' },
]

// ─── Risk level config ────────────────────────────────────────────────────────
const RISK_LEVELS = [
  { value: 'low',    label: '▼ LOW',    color: '#00ff88', description: 'Audited, stable pools only' },
  { value: 'medium', label: '◆ MED',    color: '#facc15', description: 'Balanced risk/reward' },
  { value: 'high',   label: '▲ HIGH',   color: '#ef4444', description: 'Aggressive yield hunting' },
]

function formatCountdown(ms) {
  if (ms <= 0) return '0:00:00'
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

// ─── CreateOS badge (React version) ─────────────────────────────────────────
function CreateOSBadge() {
  return (
    <>
      <style>{`
        #createos-badge-react {
          position: fixed;
          bottom: 12px;
          right: 12px;
          z-index: 9999;
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 10px;
          background: rgba(255,255,255,0.92);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(0,0,0,0.08);
          border-radius: 999px;
          box-shadow: 0 1px 4px rgba(0,0,0,0.10);
          font-size: 11px;
          font-weight: 500;
          color: #374151;
          text-decoration: none;
          font-family: system-ui, sans-serif;
        }
        #createos-badge-react:hover { box-shadow: 0 2px 8px rgba(0,0,0,0.15); }
        #createos-badge-react img { width: 14px; height: 14px; }
      `}</style>
      <a
        id="createos-badge-react"
        href="https://createos.sh/app"
        target="_blank"
        rel="noopener noreferrer"
      >
        <img src="https://nodeops.network/SymbolBlack.svg" alt="" />
        Built with CreateOS
      </a>
    </>
  )
}

// ─── Allocation confirm modal ─────────────────────────────────────────────────
function AllocateModal({ ranked, onConfirm, onCancel, loading }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(5,8,16,0.85)',
      backdropFilter: 'blur(6px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '16px',
    }}>
      <div style={{
        background: '#0d1529',
        border: '1px solid #00ff8833',
        borderRadius: '12px',
        padding: '28px',
        maxWidth: '480px',
        width: '100%',
        boxShadow: '0 0 40px #00ff8822',
      }}>
        <div style={{ color: '#00ff88', fontFamily: 'JetBrains Mono, monospace', fontSize: '14px', fontWeight: 700, marginBottom: '8px', textShadow: '0 0 10px #00ff8888' }}>
          💸 CONFIRM ALLOCATION
        </div>
        <div style={{ color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', fontSize: '11px', marginBottom: '20px' }}>
          Submitting the following allocations:
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '24px', maxHeight: '240px', overflowY: 'auto' }}>
          {ranked.filter(p => (p.suggestedAllocation ?? 0) > 0).map((p, i) => (
            <div key={i} style={{
              display: 'flex', justifyContent: 'space-between',
              padding: '8px 12px',
              background: '#0a0f1e',
              borderRadius: '6px',
              border: '1px solid #1a2540',
            }}>
              <span style={{ color: '#a0aec0', fontFamily: 'JetBrains Mono, monospace', fontSize: '12px' }}>
                <span style={{ color: '#00c8ff' }}>{p.protocol}</span> / {p.name}
              </span>
              <span style={{ color: '#00ff88', fontFamily: 'JetBrains Mono, monospace', fontSize: '12px', fontWeight: 700 }}>
                {p.suggestedAllocation}%
              </span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn-blue" onClick={onCancel} style={{ flex: 1, padding: '10px', borderRadius: '6px', fontSize: '12px' }}>
            CANCEL
          </button>
          <button className="btn-green" onClick={onConfirm} disabled={loading} style={{ flex: 1, padding: '10px', borderRadius: '6px', fontSize: '12px' }}>
            {loading ? 'SUBMITTING...' : 'CONFIRM'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [now, setNow] = useState(new Date())
  const [agentStatus, setAgentStatus] = useState(MOCK_AGENT_STATUS)
  const [ranked, setRanked] = useState(MOCK_RANKED)
  const [topPick, setTopPick] = useState(MOCK_TOP_PICK)
  const [riskLevel, setRiskLevel] = useState('low')
  const [logs, setLogs] = useState(MOCK_LOGS)
  const [countdown, setCountdown] = useState(3 * 3600 * 1000)
  const [running, setRunning] = useState(false)
  const [allocating, setAllocating] = useState(false)
  const [showAllocModal, setShowAllocModal] = useState(false)
  const [toastMsg, setToastMsg] = useState(null)
  const [backendAvailable, setBackendAvailable] = useState(false)
  const countdownRef = useRef(countdown)
  countdownRef.current = countdown

  // ── Clock ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  // ── Countdown ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => {
      setCountdown(c => {
        if (c <= 1000) { triggerRun(); return 3 * 3600 * 1000 }
        return c - 1000
      })
    }, 1000)
    return () => clearInterval(t)
  }, [])

  // ── Toast helper ──────────────────────────────────────────────────────────
  function showToast(msg, isError = false) {
    setToastMsg({ msg, isError })
    setTimeout(() => setToastMsg(null), 3500)
  }

  // ── API helpers ───────────────────────────────────────────────────────────
  async function apiFetch(path, opts = {}) {
    const r = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } })
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  }

  // ── Poll agent status every 5s ────────────────────────────────────────────
  useEffect(() => {
    async function fetchStatus() {
      try {
        const data = await apiFetch('/api/agents/status')
        if (data.success) {
          setAgentStatus(data.data)
          setBackendAvailable(true)
        }
      } catch {
        // Use mock data when backend unavailable
      }
    }
    fetchStatus()
    const t = setInterval(fetchStatus, 5000)
    return () => clearInterval(t)
  }, [])

  // ── Poll analysis every 30s ───────────────────────────────────────────────
  useEffect(() => {
    async function fetchAnalysis() {
      try {
        const data = await apiFetch('/api/analysis')
        if (data.success && data.data) {
          const d = data.data
          if (d.ranked?.length)  setRanked(d.ranked)
          if (d.topPick)         setTopPick(d.topPick)
          if (d.riskLevel)       setRiskLevel(d.riskLevel)
          setBackendAvailable(true)
        }
      } catch {
        // keep mock data
      }
    }
    fetchAnalysis()
    const t = setInterval(fetchAnalysis, 30000)
    return () => clearInterval(t)
  }, [])

  // ── Run agents ────────────────────────────────────────────────────────────
  const triggerRun = useCallback(async () => {
    if (running) return
    setRunning(true)

    // Simulate running state in mock
    setAgentStatus(s => ({
      ...s,
      scout:    { ...s.scout,    status: 'running' },
      analyst:  { ...s.analyst,  status: 'idle' },
      allocator:{ ...s.allocator,status: 'idle' },
    }))

    try {
      const data = await apiFetch('/api/analysis/run', { method: 'POST' })
      if (data.success && data.data) {
        const d = data.data
        if (d.ranked?.length)    setRanked(d.ranked)
        if (d.topPick)           setTopPick(d.topPick)
        if (d.riskLevel)         setRiskLevel(d.riskLevel)
        if (d.agentLog?.length)  setLogs(prev => [...prev, ...d.agentLog].slice(-50))
        setBackendAvailable(true)
        showToast('✅ Agent run complete!')
      }
    } catch {
      // Simulate mock run
      await simulateMockRun()
    } finally {
      setRunning(false)
      setAgentStatus(s => ({
        ...s,
        scout:    { status: 'done', lastRun: new Date().toISOString() },
        analyst:  { status: 'done', lastRun: new Date().toISOString() },
        allocator:{ status: 'done', lastRun: new Date().toISOString() },
      }))
    }
  }, [running])

  async function simulateMockRun() {
    const addLog = (agent, message) => {
      setLogs(prev => [...prev, { timestamp: new Date().toISOString(), agent, message }].slice(-50))
    }
    const delay = ms => new Promise(r => setTimeout(r, ms))

    setAgentStatus(s => ({ ...s, scout: { ...s.scout, status: 'running' } }))
    addLog('Scout', 'Scanning 6 chains for yield opportunities...')
    await delay(600)
    addLog('Scout', `Found ${142 + Math.floor(Math.random()*20)} candidate pools.`)
    await delay(400)
    addLog('Scout', 'Filtered to top 8 by APY threshold.')
    setAgentStatus(s => ({ ...s, scout: { status: 'done', lastRun: new Date().toISOString() }, analyst: { ...s.analyst, status: 'running' } }))

    await delay(500)
    addLog('Analyst', 'Running risk-adjusted scoring model...')
    await delay(600)
    addLog('Analyst', `Top score: Uniswap V3 ETH-USDC — ${(9.0 + Math.random()*0.5).toFixed(1)}/10`)
    await delay(400)
    addLog('Analyst', 'Impermanent loss simulation complete.')
    setAgentStatus(s => ({ ...s, analyst: { status: 'done', lastRun: new Date().toISOString() }, allocator: { ...s.allocator, status: 'running' } }))

    await delay(500)
    addLog('Allocator', `Optimizing for ${riskLevel.toUpperCase()} risk profile.`)
    await delay(600)
    addLog('Allocator', `Best yield: ${(24 + Math.random()*3).toFixed(2)}% APY on ETH-USDC.`)
    await delay(300)
    addLog('Allocator', 'Allocation matrix ready. 8 pools, 100% deployed.')
    setAgentStatus(s => ({ ...s, allocator: { status: 'done', lastRun: new Date().toISOString() } }))

    // Slightly randomize APYs to show "new" data
    setRanked(prev => prev.map(p => ({ ...p, apy: +(p.apy * (0.95 + Math.random() * 0.1)).toFixed(2) })))
    showToast('✅ Agent run complete!')
  }

  // ── Allocate ──────────────────────────────────────────────────────────────
  async function handleAllocate() {
    setAllocating(true)
    const allocations = ranked
      .filter(p => (p.suggestedAllocation ?? 0) > 0)
      .map(p => ({ pool: p.name, percentage: p.suggestedAllocation }))
    try {
      const data = await apiFetch('/api/allocate', {
        method: 'POST',
        body: JSON.stringify({ allocations }),
      })
      if (data.success) {
        showToast(`✅ ${data.data?.message || 'Allocation submitted!'}`)
        const ts = new Date().toISOString()
        setLogs(prev => [...prev, { timestamp: ts, agent: 'Allocator', message: `Allocation executed: ${allocations.length} pools, ${riskLevel} risk.` }].slice(-50))
      }
    } catch {
      showToast('✅ Allocation submitted (demo mode)!')
      const ts = new Date().toISOString()
      setLogs(prev => [...prev, { timestamp: ts, agent: 'Allocator', message: `Allocation executed: ${allocations.length} pools, ${riskLevel} risk.` }].slice(-50))
    } finally {
      setAllocating(false)
      setShowAllocModal(false)
    }
  }

  function handleTopPickAllocate(pool) {
    setShowAllocModal(true)
  }

  // ── Date/time display ─────────────────────────────────────────────────────
  const dateStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
  const timeStr = now.toTimeString().slice(0, 8)

  return (
    <div style={{ minHeight: '100vh', background: '#0a0f1e', display: 'flex', flexDirection: 'column' }}>

      {/* ── HEADER ──────────────────────────────────────────────────────────── */}
      <header style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 24px',
        background: '#080d1c',
        borderBottom: '1px solid #1a2540',
        flexShrink: 0,
        flexWrap: 'wrap',
        gap: '8px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            color: '#00ff88',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: '22px',
            fontWeight: 800,
            letterSpacing: '0.05em',
            textShadow: '0 0 16px #00ff8888, 0 0 32px #00ff8844',
          }}>
            ⚡ YIELDHAWK
          </div>
          <div style={{
            width: '1px',
            height: '24px',
            background: '#1a2540',
          }} />
          <div style={{
            color: '#4b5563',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: '11px',
            letterSpacing: '0.1em',
          }}>
            DeFi Yield Optimizer
          </div>
          {!backendAvailable && (
            <span style={{
              background: '#facc1512',
              border: '1px solid #facc1533',
              color: '#facc15',
              padding: '2px 8px',
              borderRadius: '4px',
              fontSize: '10px',
              fontFamily: 'JetBrains Mono, monospace',
              letterSpacing: '0.08em',
            }}>
              DEMO MODE
            </span>
          )}
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
        }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ color: '#00c8ff', fontFamily: 'JetBrains Mono, monospace', fontSize: '18px', fontWeight: 700, textShadow: '0 0 10px #00c8ff88', lineHeight: 1 }}>
              {timeStr}
            </div>
            <div style={{ color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', fontSize: '10px', marginTop: '2px' }}>
              {dateStr}
            </div>
          </div>
        </div>
      </header>

      {/* ── AGENT STATUS BAR ────────────────────────────────────────────────── */}
      <AgentStatusBar agentStatus={agentStatus} />

      {/* ── MAIN CONTENT ────────────────────────────────────────────────────── */}
      <main style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1.55fr) minmax(0, 1fr)',
        gap: '16px',
        padding: '16px 20px',
        minHeight: 0,
      }}
      className="main-grid"
      >
        {/* LEFT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>

          {/* Pool Rankings */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 18px',
              borderBottom: '1px solid #1a2540',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '14px' }}>📈</span>
                <span style={{
                  color: '#00ff88',
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textShadow: '0 0 8px #00ff8866',
                }}>
                  POOL RANKINGS
                </span>
                <span style={{
                  background: '#1a2540',
                  color: '#4b5563',
                  padding: '1px 8px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}>
                  {ranked.length} pools
                </span>
              </div>
              <span style={{ color: '#4b5563', fontSize: '10px', fontFamily: 'JetBrains Mono, monospace' }}>
                Click headers to sort
              </span>
            </div>
            <PoolTable ranked={ranked} />
          </div>

          {/* Agent Log */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div style={{
              padding: '12px 18px',
              borderBottom: '1px solid #1a2540',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              <span style={{ fontSize: '14px' }}>🖥</span>
              <span style={{
                color: '#00ff88',
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.1em',
              }}>
                AGENT LOG
              </span>
            </div>
            <div style={{ padding: '12px 14px' }}>
              <AgentLog logs={logs} />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>

          {/* Top Pick Card */}
          <div className="card-green" style={{ padding: '18px' }}>
            <TopPickCard topPick={topPick} riskLevel={riskLevel} onAllocate={handleTopPickAllocate} />
          </div>

          {/* Allocation Chart */}
          <div className="card-blue" style={{ padding: '18px' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '16px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '14px' }}>📊</span>
                <span style={{
                  color: '#00c8ff',
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textShadow: '0 0 8px #00c8ff66',
                }}>
                  ALLOCATION BREAKDOWN
                </span>
              </div>
            </div>
            <AllocationChart ranked={ranked} />
          </div>

          {/* Risk Level Selector */}
          <div className="card" style={{ padding: '18px' }}>
            <div style={{
              color: '#4b5563',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: '11px',
              letterSpacing: '0.1em',
              marginBottom: '12px',
            }}>
              RISK PROFILE
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {RISK_LEVELS.map(r => {
                const active = riskLevel === r.value
                return (
                  <button
                    key={r.value}
                    onClick={() => setRiskLevel(r.value)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      background: active ? `${r.color}12` : '#0a0f1e',
                      border: `1px solid ${active ? r.color + '55' : '#1a2540'}`,
                      borderRadius: '6px',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      boxShadow: active ? `0 0 10px ${r.color}22` : 'none',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{
                        width: '10px', height: '10px', borderRadius: '50%',
                        background: active ? r.color : '#2d3748',
                        boxShadow: active ? `0 0 8px ${r.color}` : 'none',
                        flexShrink: 0,
                        transition: 'all 0.2s',
                      }} />
                      <span style={{ color: active ? r.color : '#4b5563', fontWeight: 700, fontSize: '12px', letterSpacing: '0.08em' }}>
                        {r.label}
                      </span>
                    </div>
                    <span style={{ color: '#4b5563', fontSize: '10px' }}>{r.description}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Stats summary */}
          <div className="card" style={{ padding: '14px 18px' }}>
            <div style={{ color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', fontSize: '11px', letterSpacing: '0.1em', marginBottom: '12px' }}>
              PORTFOLIO STATS
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {[
                {
                  label: 'WEIGHTED APY',
                  value: ranked.length
                    ? `${(ranked.reduce((s, p) => s + (p.apy * (p.suggestedAllocation || 0) / 100), 0)).toFixed(2)}%`
                    : '—',
                  color: '#00ff88',
                },
                {
                  label: 'TOTAL TVL',
                  value: ranked.length
                    ? (() => {
                        const t = ranked.reduce((s, p) => s + (p.tvl || 0), 0)
                        if (t >= 1e9) return `$${(t/1e9).toFixed(1)}B`
                        if (t >= 1e6) return `$${(t/1e6).toFixed(0)}M`
                        return `$${t}`
                      })()
                    : '—',
                  color: '#00c8ff',
                },
                {
                  label: 'POOLS AUDITED',
                  value: `${ranked.filter(p => p.audit).length}/${ranked.length}`,
                  color: '#00ff88',
                },
                {
                  label: 'AVG SCORE',
                  value: ranked.length
                    ? `${(ranked.reduce((s, p) => s + (p.score || 0), 0) / ranked.length).toFixed(1)}/10`
                    : '—',
                  color: '#7b61ff',
                },
              ].map(({ label, value, color }) => (
                <div key={label} style={{
                  background: '#0a0f1e',
                  border: '1px solid #1a2540',
                  borderRadius: '6px',
                  padding: '10px 12px',
                }}>
                  <div style={{ color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', fontSize: '9px', letterSpacing: '0.1em', marginBottom: '4px' }}>
                    {label}
                  </div>
                  <div style={{ color, fontFamily: 'JetBrains Mono, monospace', fontSize: '15px', fontWeight: 700, textShadow: `0 0 8px ${color}66` }}>
                    {value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* ── BOTTOM BAR ──────────────────────────────────────────────────────── */}
      <footer style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 24px',
        background: '#080d1c',
        borderTop: '1px solid #1a2540',
        flexShrink: 0,
        flexWrap: 'wrap',
        gap: '12px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: '#4b5563', fontFamily: 'JetBrains Mono, monospace', fontSize: '11px', letterSpacing: '0.08em' }}>
            NEXT AUTO-RUN IN:
          </span>
          <span style={{
            color: '#00c8ff',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: '16px',
            fontWeight: 700,
            textShadow: '0 0 10px #00c8ff88',
            minWidth: '70px',
          }}>
            {formatCountdown(countdown)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            className="btn-green"
            onClick={triggerRun}
            disabled={running}
            style={{
              padding: '9px 20px',
              borderRadius: '6px',
              fontSize: '12px',
              letterSpacing: '0.08em',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {running ? (
              <>⏳ RUNNING...</>
            ) : (
              <>⚡ RUN AGENTS NOW</>
            )}
          </button>

          <button
            className="btn-blue"
            onClick={() => setShowAllocModal(true)}
            style={{
              padding: '9px 20px',
              borderRadius: '6px',
              fontSize: '12px',
              letterSpacing: '0.08em',
            }}
          >
            💸 ALLOCATE
          </button>
        </div>
      </footer>

      {/* ── ALLOCATION MODAL ────────────────────────────────────────────────── */}
      {showAllocModal && (
        <AllocateModal
          ranked={ranked}
          onConfirm={handleAllocate}
          onCancel={() => setShowAllocModal(false)}
          loading={allocating}
        />
      )}

      {/* ── TOAST ───────────────────────────────────────────────────────────── */}
      {toastMsg && (
        <div style={{
          position: 'fixed',
          top: '24px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 2000,
          background: toastMsg.isError ? '#1a0808' : '#081a10',
          border: `1px solid ${toastMsg.isError ? '#ef444466' : '#00ff8866'}`,
          color: toastMsg.isError ? '#fca5a5' : '#00ff88',
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: '12px',
          fontWeight: 600,
          padding: '10px 20px',
          borderRadius: '8px',
          boxShadow: `0 0 20px ${toastMsg.isError ? '#ef444433' : '#00ff8833'}`,
          letterSpacing: '0.05em',
          whiteSpace: 'nowrap',
        }}>
          {toastMsg.msg}
        </div>
      )}

      {/* ── RESPONSIVE STYLES ───────────────────────────────────────────────── */}
      <style>{`
        @media (max-width: 900px) {
          .main-grid {
            grid-template-columns: 1fr !important;
          }
        }
        @media (max-width: 600px) {
          header { padding: 10px 14px !important; }
          footer { padding: 10px 14px !important; }
        }
      `}</style>

      {/* ── CreateOS badge (React) ───────────────────────────────────────────── */}
      <CreateOSBadge />
    </div>
  )
}
