import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { store, log } from './store.js';
import { runScout } from './agents/scout.js';
import { runAnalyst } from './agents/analyst.js';
import { runAllocator } from './agents/allocator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Request logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.path} ${res.statusCode} ${ms}ms`);
  });
  next();
});

// Serve built frontend
app.use(express.static(path.join(process.cwd(), 'dist')));

// ─── Helpers ────────────────────────────────────────────────────────────────

function isAnyAgentRunning() {
  return Object.values(store.agents).some(a => a.status === 'running');
}

async function runAllAgents() {
  try {
    store.agents.scout.status = 'running';
    await runScout();
  } catch (err) {
    store.agents.scout.status = 'error';
    log('Scout', `Fatal error: ${err.message}`);
  }

  try {
    store.agents.analyst.status = 'running';
    await runAnalyst();
  } catch (err) {
    store.agents.analyst.status = 'error';
    log('Analyst', `Fatal error: ${err.message}`);
  }

  try {
    store.agents.allocator.status = 'running';
    await runAllocator();
  } catch (err) {
    store.agents.allocator.status = 'error';
    log('Allocator', `Fatal error: ${err.message}`);
  }

  // Save history entry
  const historyEntry = {
    timestamp: new Date().toISOString(),
    topPick: store.topPick ? { ...store.topPick } : null,
    topApy: store.topPick?.apy ?? null,
    riskLevel: store.riskLevel,
    poolCount: store.pools.length,
    agentLog: [...store.agentLog.slice(0, 20)],
  };
  store.history.unshift(historyEntry);
  if (store.history.length > 50) store.history.pop();

  log('System', `Run complete. History entries: ${store.history.length}`);
}

function scheduleNextRun() {
  store.nextRun = new Date(Date.now() + SIX_HOURS_MS).toISOString();
  log('System', `Next auto-run scheduled for ${store.nextRun}`);
}

// ─── Routes ─────────────────────────────────────────────────────────────────

// GET /health
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// GET /api
app.get('/api', (req, res) => {
  res.json({
    name: 'YieldHawk API',
    version: '1.0.0',
    description: 'Multi-agent DeFi yield optimizer — scouts live APY data, scores risk, and allocates capital.',
    endpoints: {
      'GET /health': 'Health check',
      'GET /api': 'Service info',
      'GET /api/pools': 'Current pool data from Scout agent',
      'GET /api/analysis': 'Latest scored & ranked pools from Analyst agent',
      'POST /api/analysis/run': 'Trigger a full agent run (optionally pass { riskLevel })',
      'GET /api/agents/status': 'Agent statuses and next scheduled run',
      'POST /api/allocate': 'Submit a manual allocation ({ allocations: [{ pool, percentage }] })',
      'GET /api/history': 'Historical run results',
      'GET /docs': 'API documentation',
    },
    health: '/health',
  });
});

// GET /api/pools
app.get('/api/pools', (req, res) => {
  res.json({ success: true, data: { pools: store.pools } });
});

// GET /api/analysis
app.get('/api/analysis', (req, res) => {
  res.json({
    success: true,
    data: {
      ranked: store.ranked,
      topPick: store.topPick,
      riskLevel: store.riskLevel,
      currentAllocations: store.currentAllocations,
    },
  });
});

// POST /api/analysis/run
app.post('/api/analysis/run', async (req, res) => {
  if (isAnyAgentRunning()) {
    return res.status(409).json({
      success: false,
      error: { code: 'AGENTS_BUSY', message: 'Agents are already running' },
    });
  }

  // Update risk level if provided
  const { riskLevel } = req.body || {};
  if (riskLevel) {
    if (!['low', 'medium', 'high'].includes(riskLevel)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_RISK_LEVEL', message: 'riskLevel must be one of: low, medium, high' },
      });
    }
    store.riskLevel = riskLevel;
    log('System', `Risk level updated to: ${riskLevel}`);
  }

  // Run agents asynchronously but await completion before responding
  try {
    await runAllAgents();
    scheduleNextRun();
  } catch (err) {
    log('System', `Unexpected error during agent run: ${err.message}`);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message },
    });
  }

  res.json({
    success: true,
    data: {
      ranked: store.ranked,
      topPick: store.topPick,
      riskLevel: store.riskLevel,
      agentLog: [...store.agentLog.slice(0, 30)],
    },
  });
});

// GET /api/agents/status
app.get('/api/agents/status', (req, res) => {
  res.json({
    success: true,
    data: {
      scout:    { ...store.agents.scout },
      analyst:  { ...store.agents.analyst },
      allocator:{ ...store.agents.allocator },
      nextRun:  store.nextRun,
    },
  });
});

// POST /api/allocate
app.post('/api/allocate', (req, res) => {
  const { allocations } = req.body || {};

  if (!allocations || !Array.isArray(allocations) || allocations.length === 0) {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_INPUT', message: 'allocations must be a non-empty array' },
    });
  }

  // Validate each allocation entry
  for (const alloc of allocations) {
    if (typeof alloc.pool !== 'string' || !alloc.pool.trim()) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'Each allocation must have a non-empty pool string' },
      });
    }
    if (typeof alloc.percentage !== 'number' || alloc.percentage < 0 || alloc.percentage > 100) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'Each allocation.percentage must be a number between 0 and 100' },
      });
    }
  }

  // Validate sum ~100 (within 0.5)
  const total = allocations.reduce((s, a) => s + a.percentage, 0);
  if (Math.abs(total - 100) > 0.5) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_ALLOCATION',
        message: `Allocations must sum to 100 (got ${total.toFixed(2)})`,
      },
    });
  }

  store.currentAllocations = allocations.map(a => ({
    pool: a.pool,
    protocol: a.protocol || a.pool.split(' ')[0],
    percentage: a.percentage,
    apy: a.apy ?? null,
    estimatedYield: a.apy != null
      ? parseFloat((a.apy * a.percentage / 100).toFixed(3))
      : null,
  }));

  log('Allocator', 'Manual allocation applied by user');

  const timestamp = new Date().toISOString();
  res.json({
    success: true,
    data: {
      message: 'Allocation saved',
      allocations: store.currentAllocations,
      timestamp,
    },
  });
});

// GET /api/history
app.get('/api/history', (req, res) => {
  res.json({ success: true, data: store.history });
});

// GET /docs — HTML documentation page
app.get('/docs', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>YieldHawk API Docs</title>
  <style>
    :root {
      --bg: #0d0f14;
      --surface: #161920;
      --border: #252a35;
      --accent: #00d4aa;
      --accent2: #7c6af7;
      --text: #e2e8f0;
      --muted: #64748b;
      --code-bg: #0a0c10;
      --green: #22c55e;
      --yellow: #f59e0b;
      --red: #ef4444;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', system-ui, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
    }
    header {
      background: linear-gradient(135deg, #0d0f14 0%, #161920 100%);
      border-bottom: 1px solid var(--border);
      padding: 2rem 3rem;
    }
    header h1 { font-size: 2rem; color: var(--accent); letter-spacing: -0.5px; }
    header p { color: var(--muted); margin-top: 0.25rem; }
    .badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-right: 0.5rem;
    }
    .badge-get    { background: #1a3a2a; color: var(--green); border: 1px solid #22c55e44; }
    .badge-post   { background: #2a1f0a; color: var(--yellow); border: 1px solid #f59e0b44; }
    .badge-delete { background: #2a0a0a; color: var(--red); border: 1px solid #ef444444; }
    main { max-width: 900px; margin: 0 auto; padding: 2rem 3rem 4rem; }
    h2 { font-size: 1.1rem; color: var(--accent2); text-transform: uppercase;
         letter-spacing: 0.1em; margin: 2.5rem 0 1rem; }
    .endpoint {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      margin-bottom: 1.5rem;
      overflow: hidden;
    }
    .endpoint-header {
      padding: 1rem 1.5rem;
      display: flex;
      align-items: center;
      gap: 0.75rem;
      border-bottom: 1px solid var(--border);
    }
    .endpoint-path { font-family: 'Courier New', monospace; font-size: 0.95rem; }
    .endpoint-desc { color: var(--muted); font-size: 0.875rem; margin-top: 0.2rem; }
    .endpoint-body { padding: 1.25rem 1.5rem; }
    pre {
      background: var(--code-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 1rem 1.25rem;
      overflow-x: auto;
      font-size: 0.8rem;
      line-height: 1.5;
      color: #a8d8c8;
      margin-top: 0.75rem;
    }
    .label { font-size: 0.75rem; text-transform: uppercase; color: var(--muted);
             letter-spacing: 0.08em; margin-bottom: 0.4rem; margin-top: 1rem; }
    .label:first-child { margin-top: 0; }
    .agents-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
      margin: 1rem 0;
    }
    .agent-card {
      background: var(--code-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 1rem;
    }
    .agent-card h4 { color: var(--accent); font-size: 0.9rem; }
    .agent-card p { color: var(--muted); font-size: 0.8rem; margin-top: 0.25rem; }
  </style>
</head>
<body>
<header>
  <h1>🦅 YieldHawk API</h1>
  <p>Multi-agent DeFi yield optimizer — v1.0.0 &nbsp;·&nbsp; Base URL: <code style="color:var(--accent)">/api</code></p>
</header>
<main>

  <h2>Agent Pipeline</h2>
  <div class="agents-grid">
    <div class="agent-card">
      <h4>🔭 Scout</h4>
      <p>Fetches live APY data from DeFi Llama. Falls back to curated pool list on API errors.</p>
    </div>
    <div class="agent-card">
      <h4>📊 Analyst</h4>
      <p>Scores each pool (0–10) based on APY, TVL, audit status, and protocol trust. Risk-aware ranking.</p>
    </div>
    <div class="agent-card">
      <h4>💼 Allocator</h4>
      <p>Converts ranked scores to portfolio weights and computes blended APY for the full allocation.</p>
    </div>
  </div>

  <h2>Endpoints</h2>

  <!-- GET /health -->
  <div class="endpoint">
    <div class="endpoint-header">
      <span class="badge badge-get">GET</span>
      <span class="endpoint-path">/health</span>
    </div>
    <div class="endpoint-body">
      <div class="endpoint-desc">Service health check.</div>
      <div class="label">Response</div>
      <pre>{ "status": "ok", "timestamp": "2026-05-18T12:00:00.000Z" }</pre>
    </div>
  </div>

  <!-- GET /api/pools -->
  <div class="endpoint">
    <div class="endpoint-header">
      <span class="badge badge-get">GET</span>
      <span class="endpoint-path">/api/pools</span>
    </div>
    <div class="endpoint-body">
      <div class="endpoint-desc">Returns raw pool data from the Scout agent.</div>
      <div class="label">Response</div>
      <pre>{
  "success": true,
  "data": {
    "pools": [
      { "name": "USDC Pool", "protocol": "Aave V3", "apy": 4.2,
        "tvl": 2100000000, "audit": true, "chain": "Ethereum" }
    ]
  }
}</pre>
    </div>
  </div>

  <!-- GET /api/analysis -->
  <div class="endpoint">
    <div class="endpoint-header">
      <span class="badge badge-get">GET</span>
      <span class="endpoint-path">/api/analysis</span>
    </div>
    <div class="endpoint-body">
      <div class="endpoint-desc">Returns Analyst-scored and Allocator-weighted results.</div>
      <div class="label">Response</div>
      <pre>{
  "success": true,
  "data": {
    "ranked": [
      { "name": "USDC Pool", "protocol": "Aave V3", "apy": 4.2,
        "tvl": 2100000000, "audit": true, "chain": "Ethereum",
        "score": 8.4, "suggestedAllocation": 40 }
    ],
    "topPick": { "protocol": "Aave V3", "name": "USDC Pool", "apy": 4.2, "score": 8.4 },
    "riskLevel": "medium",
    "currentAllocations": [
      { "pool": "Aave V3 USDC Pool", "protocol": "Aave V3",
        "percentage": 40, "apy": 4.2, "estimatedYield": 1.68 }
    ]
  }
}</pre>
    </div>
  </div>

  <!-- POST /api/analysis/run -->
  <div class="endpoint">
    <div class="endpoint-header">
      <span class="badge badge-post">POST</span>
      <span class="endpoint-path">/api/analysis/run</span>
    </div>
    <div class="endpoint-body">
      <div class="endpoint-desc">Triggers a full Scout → Analyst → Allocator pipeline run.</div>
      <div class="label">Request Body (optional)</div>
      <pre>{ "riskLevel": "low" | "medium" | "high" }</pre>
      <div class="label">Response</div>
      <pre>{
  "success": true,
  "data": {
    "ranked": [...],
    "topPick": { "protocol": "Aave V3", "name": "USDC Pool", "apy": 4.2, "score": 8.4 },
    "riskLevel": "medium",
    "agentLog": [
      { "timestamp": "2026-05-18T12:00:01Z", "agent": "Allocator",
        "message": "Allocation complete. Blended APY: 3.61%" }
    ]
  }
}
// 409 if agents already running:
{ "success": false, "error": { "code": "AGENTS_BUSY", "message": "Agents are already running" } }</pre>
      <div class="label">cURL Example</div>
      <pre>curl -X POST http://localhost:3000/api/analysis/run \\
  -H "Content-Type: application/json" \\
  -d '{"riskLevel":"medium"}'</pre>
    </div>
  </div>

  <!-- GET /api/agents/status -->
  <div class="endpoint">
    <div class="endpoint-header">
      <span class="badge badge-get">GET</span>
      <span class="endpoint-path">/api/agents/status</span>
    </div>
    <div class="endpoint-body">
      <div class="endpoint-desc">Current agent statuses and next scheduled auto-run time.</div>
      <div class="label">Response</div>
      <pre>{
  "success": true,
  "data": {
    "scout":    { "status": "done", "lastRun": "2026-05-18T12:00:00.000Z" },
    "analyst":  { "status": "done", "lastRun": "2026-05-18T12:00:01.000Z" },
    "allocator":{ "status": "done", "lastRun": "2026-05-18T12:00:01.500Z" },
    "nextRun":  "2026-05-18T18:00:01.500Z"
  }
}</pre>
    </div>
  </div>

  <!-- POST /api/allocate -->
  <div class="endpoint">
    <div class="endpoint-header">
      <span class="badge badge-post">POST</span>
      <span class="endpoint-path">/api/allocate</span>
    </div>
    <div class="endpoint-body">
      <div class="endpoint-desc">Submit a manual portfolio allocation. Percentages must sum to 100 (±0.5).</div>
      <div class="label">Request Body</div>
      <pre>{
  "allocations": [
    { "pool": "Aave V3 USDC Pool", "percentage": 60, "apy": 4.2 },
    { "pool": "Lido stETH",        "percentage": 40, "apy": 3.2 }
  ]
}</pre>
      <div class="label">Response</div>
      <pre>{
  "success": true,
  "data": {
    "message": "Allocation saved",
    "allocations": [...],
    "timestamp": "2026-05-18T12:05:00.000Z"
  }
}</pre>
    </div>
  </div>

  <!-- GET /api/history -->
  <div class="endpoint">
    <div class="endpoint-header">
      <span class="badge badge-get">GET</span>
      <span class="endpoint-path">/api/history</span>
    </div>
    <div class="endpoint-body">
      <div class="endpoint-desc">Returns the last 50 pipeline run results, most recent first.</div>
      <div class="label">Response</div>
      <pre>{
  "success": true,
  "data": [
    {
      "timestamp": "2026-05-18T12:00:01.500Z",
      "topPick": { "protocol": "Aave V3", "name": "USDC Pool", "apy": 4.2, "score": 8.4 },
      "topApy": 4.2,
      "riskLevel": "medium",
      "poolCount": 6,
      "agentLog": [...]
    }
  ]
}</pre>
    </div>
  </div>

</main>
</body>
</html>`);
});

// SPA fallback — serve index.html for all non-API routes
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path === '/health' || req.path === '/docs') {
    return next();
  }
  const indexPath = path.join(process.cwd(), 'dist', 'index.html');
  res.sendFile(indexPath, err => {
    if (err) {
      // dist not built yet — return a friendly message
      res.status(200).send('<h2>YieldHawk API is running. Frontend not yet built.</h2>');
    }
  });
});

// 404 handler for unmatched API routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` },
  });
});

// Global error handler
app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: err.message || 'An unexpected error occurred' },
  });
});

// ─── Startup ────────────────────────────────────────────────────────────────

const server = app.listen(PORT, '0.0.0.0', async () => {
  console.log(`🦅 YieldHawk API listening on port ${PORT}`);
  console.log(`   Docs:   http://localhost:${PORT}/docs`);
  console.log(`   Health: http://localhost:${PORT}/health`);

  // Initial run on startup
  log('System', 'Server started — running initial agent pipeline...');
  try {
    await runAllAgents();
  } catch (err) {
    log('System', `Startup pipeline error: ${err.message}`);
  }

  // Schedule auto-runs every 6 hours
  scheduleNextRun();
  setInterval(async () => {
    if (!isAnyAgentRunning()) {
      log('System', 'Scheduled auto-run triggered.');
      try {
        await runAllAgents();
      } catch (err) {
        log('System', `Scheduled run error: ${err.message}`);
      }
      scheduleNextRun();
    } else {
      log('System', 'Skipping scheduled run — agents already busy.');
    }
  }, SIX_HOURS_MS);
});

// ─── Graceful shutdown ───────────────────────────────────────────────────────

process.on('SIGTERM', () => {
  log('System', 'SIGTERM received — shutting down gracefully...');
  server.close(() => {
    log('System', 'HTTP server closed.');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  log('System', 'SIGINT received — shutting down gracefully...');
  server.close(() => {
    log('System', 'HTTP server closed.');
    process.exit(0);
  });
});
