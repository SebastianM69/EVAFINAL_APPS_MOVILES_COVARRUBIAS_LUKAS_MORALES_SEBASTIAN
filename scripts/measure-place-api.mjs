import { OpenMeteoGeocodingClient } from '../src/data/places.ts';

const query = process.argv.slice(2).join(' ').trim() || 'Santiago, Chile';
const requestLog = [];
const fetcher = async (input, init) => {
  const started = performance.now();
  const response = await fetch(input, init);
  requestLog.push({ status: response.status, elapsedMs: performance.now() - started,
    responseBytes: Number(response.headers.get('content-length')) || null });
  return response;
};

async function measure(client, repetitions) {
  const samples = [];
  for (let index = 0; index < repetitions; index += 1) samples.push(await client.lookup(query));
  return samples;
}

function median(values) {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[Math.floor(ordered.length / 2)] ?? 0;
}

const baselineClient = new OpenMeteoGeocodingClient({ fetcher, foundCacheMs: 0, emptyCacheMs: 0 });
const baseline = await measure(baselineClient, 5);
const baselineRequests = [...requestLog];
requestLog.length = 0;
const pause = Promise.withResolvers();
setTimeout(pause.resolve, 1_100);
await pause.promise;

const optimizedClient = new OpenMeteoGeocodingClient({ fetcher });
const optimized = await measure(optimizedClient, 5);
const optimizedRequests = [...requestLog];
const equivalent = JSON.stringify(baseline[0]?.places) === JSON.stringify(optimized[0]?.places);
const found = Boolean(baseline[0]?.places.length && optimized[0]?.places.length);
const cachedTimes = optimized.filter(sample => sample.source === 'cache').map(sample => sample.elapsedMs);

console.log(JSON.stringify({
  provider: 'Open-Meteo Geocoding API',
  query,
  measurement: 'real HTTP; same device, query, provider, and network; cache disabled vs enabled; five repeats per condition',
  baseline: {
    requests: baselineRequests.length,
    coldLookupMs: baseline[0]?.elapsedMs,
    repeatMedianMs: median(baseline.slice(1).map(sample => sample.elapsedMs)),
    measuredResponseBytes: baselineRequests.map(request => request.responseBytes),
    statusCodes: baselineRequests.map(request => request.status),
  },
  optimized: {
    requests: optimizedRequests.length,
    coldLookupMs: optimized.find(sample => sample.source === 'network')?.elapsedMs,
    cacheHits: optimized.filter(sample => sample.source === 'cache').length,
    cacheMedianMs: median(cachedTimes),
    measuredResponseBytes: optimizedRequests.map(request => request.responseBytes),
    statusCodes: optimizedRequests.map(request => request.status),
  },
  found,
  equivalent,
}, null, 2));

if (baselineRequests.length !== 5 || optimizedRequests.length !== 1 || !found || !equivalent ||
    baselineRequests.some(request => request.status !== 200) || optimizedRequests.some(request => request.status !== 200)) {
  process.exitCode = 1;
}
