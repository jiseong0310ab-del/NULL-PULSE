// RM-05 original procedural composition sketch; not registered as a production song.
export const BPM=165, SPB=60/BPM, BARS=16;
export function buildGravitySketch(){
 const notes=[], events=[], chordRoots=[36,32,41,43];
 const motif=[60,63,67,65];
 const add=(kind,beat,midi,duration,velocity)=>events.push({kind,beat,midi,duration,velocity});
 const position=(i,b)=>{const a=i*Math.PI*.72+b*.23;const radius=b<8?.31-.015*b:.15+.017*(b-8);return {x:.5+Math.cos(a)*radius,y:.51+Math.sin(a)*radius*.88};};
 for(let b=0;b<BARS;b++){
  const beat=b*4, root=chordRoots[Math.floor(b/2)%4], drop=b>=8;
  add("sub",beat,root,drop?1.45:2.65,.68);
  if(drop)add("sub",beat+2.5,root,1.1,.60);
  add("kick",beat,0,.23,.86);
  if(drop||b%2===1)add("kick",beat+2.75,0,.21,.72);
  add("metal",beat+2,0,.21,.70);
  for(const off of (drop?[.5,1.25,1.75,2.5,3.5]:[1.5,3.5]))add("tick",beat+off,0,.09,.24);
  if(b%4===0)add("shepard",beat,root+12,Math.min(4,BARS-b)*4,.27);
  const offsets=drop?[.5,1.5,3]:[.75,3];
  for(let j=0;j<offsets.length;j++){
   const atBeat=beat+offsets[j],midi=motif[(b+j)%4]-(b>=4&&b<8?1:0);
   add("bell",atBeat,midi,drop?.72:1.15,.46+(j===0?.08:0));
   const xy=position(notes.length,b);
   notes.push({id:`gw-${notes.length+1}`,type:"pulse",at:atBeat*SPB,warnAt:atBeat*SPB-.72, ...xy,midi,role:"bell",intensity:j===0?1.1:.9,cadence:j===0&&b%4===0});
  }
 }
 return {duration:BARS*4*SPB,notes,events:events.sort((a,b)=>a.beat-b.beat)};
}
