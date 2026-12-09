import { TRACKS } from '../../../src/tracks/registry.js';
for (const e of TRACKS.filter(t => t.load)) {
  const tr = await e.load();
  const T = tr.TRACK ?? tr.default ?? tr;
  const diffs = T.difficulties ?? [];
  for (const d of diffs) {
    const notes = d.rhythm ?? [];
    const types = {};
    for (const n of notes) { const k = n.type + (n.echo ? ':echo' : '') + (n.ghost ? ':ghost':''); types[k] = (types[k]||0)+1; }
    const haz = (d.chart ?? []).filter(x => x.hazard).length;
    const hzTypes = {}; for (const x of (d.chart??[]).filter(x=>x.hazard)) hzTypes[x.type]=(hzTypes[x.type]||0)+1;
    // min inter-note interval
    const ats = notes.map(n=>n.at).sort((a,b)=>a-b); let minGap=1e9; for (let i=1;i<ats.length;i++) minGap=Math.min(minGap, ats[i]-ats[i-1]);
    let maxD=0, sumD=0; for (let i=1;i<notes.length;i++){const dd=Math.hypot(notes[i].x-notes[i-1].x, notes[i].y-notes[i-1].y); maxD=Math.max(maxD,dd); sumD+=dd;}
    console.log(e.id, d.id, 'lvl', d.level, 'notes', notes.length, JSON.stringify(types), 'hazards', haz, JSON.stringify(hzTypes), 'minGapMs', Math.round(minGap*1000), 'avgNormDist', (sumD/Math.max(1,notes.length-1)).toFixed(3));
  }
}
