// Holds all shared state between agents
export const store = {
  pools: [],          // raw pools from Scout
  ranked: [],         // scored pools from Analyst
  topPick: null,
  currentAllocations: [],
  riskLevel: 'medium',
  agentLog: [],       // [{ timestamp, agent, message }]
  history: [],        // past runs
  agents: {
    scout:    { status: 'idle', lastRun: null },
    analyst:  { status: 'idle', lastRun: null },
    allocator:{ status: 'idle', lastRun: null },
  },
  nextRun: null,      // ISO string of next scheduled run
};

export function log(agent, message) {
  const entry = { timestamp: new Date().toISOString(), agent, message };
  store.agentLog.unshift(entry);  // newest first
  if (store.agentLog.length > 200) store.agentLog.pop();
  console.log(`[${entry.timestamp}] ${agent}: ${message}`);
}
