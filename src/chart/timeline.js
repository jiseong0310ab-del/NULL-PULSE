// Half-second buckets keep seeking constant-time and collision work proportional
// to local chart density. Callers check the exact half-open time interval.
const EMPTY = Object.freeze([]);
const RATE = 2;
const bucket = t => Math.floor(t * RATE);

function index(events, start, end) {
  const buckets = new Map();
  for (const event of events) {
    for (let i = bucket(start(event)); i <= bucket(end(event)); i++) {
      if (!buckets.has(i)) buckets.set(i, []);
      buckets.get(i).push(event);
    }
  }
  return t => buckets.get(bucket(t)) ?? EMPTY;
}

const timelines = new WeakMap();
export function chartTimeline(chart) {
  let timeline = timelines.get(chart);
  if (!timeline) {
    const hazards = chart.filter(e => e.hazard);
    const active = index(hazards, e => e.tHit, e => e.tEnd);
    const visible = index(hazards, e => e.tWarn, e => e.tEnd);
    const effects = index(chart.filter(e => e.type === 'text' || e.type === 'pulse'),
      e => e.tHit, e => Math.max(e.tEnd, e.tHit + 0.3));
    const spaces = chart.filter(e => e.type === 'space');
    timeline = {
      active, visible, effects,
      space(t) {
        let low = 0, high = spaces.length;
        while (low < high) {
          const mid = (low + high) >>> 1;
          if (spaces[mid].tHit <= t) low = mid + 1;
          else high = mid;
        }
        return spaces[low - 1];
      },
    };
    timelines.set(chart, timeline);
  }
  return timeline;
}
