import { store, log } from '../store.js';

export async function runAllocator() {
  store.agents.allocator.status = 'running';
  log('Allocator', 'Generating allocation plan...');

  store.currentAllocations = store.ranked.map(p => ({
    pool: `${p.protocol} ${p.name}`,
    protocol: p.protocol,
    percentage: p.suggestedAllocation,
    apy: p.apy,
    estimatedYield: parseFloat((p.apy * p.suggestedAllocation / 100).toFixed(3)),
  }));

  const blendedAPY = store.currentAllocations.reduce((s, a) => s + a.estimatedYield, 0);
  log('Allocator', `Allocation complete. Blended APY: ${blendedAPY.toFixed(2)}%`);

  store.agents.allocator.status = 'done';
  store.agents.allocator.lastRun = new Date().toISOString();
  return store.currentAllocations;
}
