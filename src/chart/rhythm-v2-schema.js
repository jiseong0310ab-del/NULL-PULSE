// Compiled v2 rhythm units. Each checkpoint is one explicitly timed musical scoring unit.
const validCoord=n=>[n.x,n.y].every(x=>Number.isFinite(x)&&x>=0&&x<=1);
const types=new Set(['pulse','flow','trace','trace-point']);
export function validateRhythmV2(notes){
 if(!Array.isArray(notes)||!notes.length)throw new Error('Missing V2 rhythm');
 const ids=new Set(),groups=new Map();
 let last=-Infinity;
 for(const n of notes){
  if(!types.has(n.type)||typeof n.id!=='string'||!n.id||ids.has(n.id)||!validCoord(n)||
    !Number.isFinite(n.at)||!Number.isFinite(n.warnAt)||n.warnAt>=n.at||n.at<last)throw new Error('Invalid V2 unit: '+n.id);
  ids.add(n.id);last=n.at;
  if(n.type.startsWith('trace')){
   if(typeof n.group!=='string'||!n.group)throw new Error('Missing trace group: '+n.id);
   if(!groups.has(n.group))groups.set(n.group,[]);
   groups.get(n.group).push(n);
  }
 }
 const spans=[];
 for(const [id,g] of groups){
  if(g.length<2||g[0].type!=='trace'||g.slice(1).some(n=>n.type!=='trace-point')||
    g.slice(1).some((n,i)=>n.at<=g[i].at))throw new Error('Invalid trace group: '+id);
  spans.push([g[0].at,g.at(-1).at,id]);
 }
 spans.sort((a,b)=>a[0]-b[0]);
 for(let i=1;i<spans.length;i++)if(spans[i][0]<=spans[i-1][1])throw new Error('Overlapping trace groups');
 for(const [start,end,id] of spans)if(notes.some(n=>n.at>=start&&n.at<=end&&n.group!==id))throw new Error('Competing input during trace: '+id);
 return notes;
}

// Practice excludes traces cut by either boundary rather than generating orphan checkpoints.
export function sliceRhythmV2(notes,start,end){
 const groups=new Map();for(const n of notes)if(n.group){if(!groups.has(n.group))groups.set(n.group,[]);groups.get(n.group).push(n);}
 return notes.filter(n=>n.at>=start&&n.at<end&&(!n.group||groups.get(n.group).every(p=>p.at>=start&&p.at<end)));
}
