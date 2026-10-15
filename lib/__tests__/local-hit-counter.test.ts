// Run with: npx tsx lib/__tests__/local-hit-counter.test.ts
import { bumpLocalHits, _resetLocalHits } from '../local-hit-counter';

let failed = 0;
function assert(c: boolean, d: string) {
  if (!c) { failed++; console.error(`✗ FAIL: ${d}`); }
}

_resetLocalHits();
const W = 60_000;
let last = 0;
for (let i = 0; i < 25; i++) last = bumpLocalHits('1.1.1.1:jobs', 1000 + i, W);
assert(last === 25, 'counts hits within the window');
assert(bumpLocalHits('2.2.2.2:jobs', 1000, W) === 1, 'separate IPs counted separately');
assert(bumpLocalHits('1.1.1.1:company', 1000, W) === 1, 'separate buckets counted separately');
assert(bumpLocalHits('1.1.1.1:jobs', 1000 + W + 1, W) === 1, 'window resets after expiry');

// bounded memory
_resetLocalHits();
for (let i = 0; i < 12000; i++) bumpLocalHits(`ip${i}:jobs`, 5000, W);
assert(bumpLocalHits('fresh:jobs', 5000, W) >= 1, 'still works after map overflow');

if (failed) { console.error(`${failed} failed`); process.exit(1); }
console.log('local-hit-counter: all passed');
