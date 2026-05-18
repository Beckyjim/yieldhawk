import { store, log } from '../store.js';

export async function runAnalyst() {
  store.agents.analyst.status = 'running';
  log('Analyst', `Scoring ${store.pools.length} pools (risk: ${store.riskLevel})...`);

  const scored = store.pools.map(pool => {
    let score = 5.0;

    // APY scoring — risk level controls cap on APY bonus
    const apyCap = store.riskLevel === 'low' ? 1 : 3;
    const apyBonus = Math.min(Math.max(0, (pool.apy - 3) * 1.0), apyCap);
    score += apyBonus;

    // TVL scoring
    if (pool.tvl > 1_000_000_000) score += 1.0;
    else if (pool.tvl > 500_000_000) score += 0.5;

    // Audit scoring
    score += pool.audit ? 1.0 : -2.0;

    // Protocol trust bonus
    if (pool.protocol.toLowerCase().includes('aave')) score += 0.5;
    else if (pool.protocol.toLowerCase().includes('lido')) score += 0.5;
    else if (pool.protocol.toLowerCase().includes('compound')) score += 0.3;

    // Cap score to 0–10
    score = Math.max(0, Math.min(10, score));

    return { ...pool, score: parseFloat(score.toFixed(1)) };
  });

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  // Assign allocations based on risk level
  let allocs;
  if (store.riskLevel === 'low') {
    allocs = [30, 30, 25];
  } else if (store.riskLevel === 'high') {
    allocs = [60, 30];
  } else {
    // medium
    allocs = [40, 35, 20];
  }

  const allocatedSum = allocs.reduce((a, b) => a + b, 0);
  const remaining = 100 - allocatedSum;
  const restCount = Math.max(0, scored.length - allocs.length);

  store.ranked = scored.map((pool, i) => {
    let suggestedAllocation;
    if (allocs[i] !== undefined) {
      suggestedAllocation = allocs[i];
    } else if (restCount > 0) {
      suggestedAllocation = parseFloat((remaining / restCount).toFixed(1));
    } else {
      suggestedAllocation = 0;
    }
    return { ...pool, suggestedAllocation };
  });

  // Normalize to ensure allocations sum to exactly 100
  const total = store.ranked.reduce((s, p) => s + p.suggestedAllocation, 0);
  const diff = parseFloat((100 - total).toFixed(1));
  if (diff !== 0 && store.ranked.length > 0) {
    store.ranked[0].suggestedAllocation = parseFloat(
      (store.ranked[0].suggestedAllocation + diff).toFixed(1)
    );
  }

  store.topPick = store.ranked[0] || null;
  store.agents.analyst.status = 'done';
  store.agents.analyst.lastRun = new Date().toISOString();

  if (store.topPick) {
    log(
      'Analyst',
      `Top pick: ${store.topPick.protocol} ${store.topPick.name} @ ${store.topPick.apy}% APY (score: ${store.topPick.score})`
    );
  } else {
    log('Analyst', 'No pools to rank.');
  }

  return store.ranked;
}
