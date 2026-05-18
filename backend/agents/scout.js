import fetch from 'node-fetch';
import { store, log } from '../store.js';

const FALLBACK_POOLS = [
  { name: 'USDC Pool', protocol: 'Aave V3',     apy: 4.2,  tvl: 2_100_000_000,  audit: true,  chain: 'Ethereum' },
  { name: 'USDC Pool', protocol: 'Compound V3', apy: 3.8,  tvl: 890_000_000,    audit: true,  chain: 'Ethereum' },
  { name: 'stETH',     protocol: 'Lido',        apy: 3.2,  tvl: 18_500_000_000, audit: true,  chain: 'Ethereum' },
  { name: 'USDT Pool', protocol: 'Aave V3',     apy: 3.9,  tvl: 1_200_000_000,  audit: true,  chain: 'Ethereum' },
  { name: 'WBTC Pool', protocol: 'Aave V3',     apy: 1.8,  tvl: 560_000_000,    audit: true,  chain: 'Ethereum' },
  { name: 'cbETH',     protocol: 'Compound V3', apy: 2.9,  tvl: 320_000_000,    audit: false, chain: 'Ethereum' },
];

export async function runScout() {
  store.agents.scout.status = 'running';
  log('Scout', 'Starting data fetch from DeFi Llama...');

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    let res;
    try {
      res = await fetch('https://yields.llama.fi/pools', { signal: controller.signal });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();

    // Filter: Ethereum chain, USDC/ETH/stETH/USDT/WBTC symbols, known protocols
    const TARGET_PROTOCOLS = ['Aave V3', 'Compound V3', 'Lido'];
    const TARGET_SYMBOLS = ['USDC', 'ETH', 'stETH', 'USDT', 'WBTC', 'cbETH'];

    const filtered = (json.data || []).filter(p =>
      p.chain === 'Ethereum' &&
      TARGET_PROTOCOLS.some(tp => p.project?.toLowerCase().includes(tp.toLowerCase().split(' ')[0])) &&
      TARGET_SYMBOLS.some(s => p.symbol?.includes(s)) &&
      p.apy > 0
    ).slice(0, 10);

    if (filtered.length === 0) throw new Error('No matching pools found');

    store.pools = filtered.map(p => ({
      name: p.symbol || 'Unknown',
      protocol: p.project || 'Unknown',
      apy: parseFloat((p.apy || 0).toFixed(2)),
      tvl: Math.round(p.tvlUsd || 0),
      audit: true, // DeFi Llama listed = assume audited
      chain: p.chain,
    }));

    log('Scout', `Fetched ${store.pools.length} pools from DeFi Llama`);
  } catch (err) {
    log('Scout', `API error (${err.message}), using fallback data`);
    store.pools = FALLBACK_POOLS;
  }

  store.agents.scout.status = 'done';
  store.agents.scout.lastRun = new Date().toISOString();
  log('Scout', `Done. ${store.pools.length} pools available.`);
  return store.pools;
}
