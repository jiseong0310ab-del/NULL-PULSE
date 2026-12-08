import {toPx} from '../chart/geometry.js';
import {radius,WINDOWS} from '../engine/rhythm/timing.js';
const TAU=Math.PI*2;
function shape(c,x,y,r,diamond=false){
 c.beginPath();
 if(!diamond)c.arc(x,y,r,0,TAU);
 else {c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();}
}
export function drawResyncNotes(c,rect,t,s,st){
 const notes=s.notes??[],fg=st.scheme.fg,bg=st.scheme.bg;
 c.save();c.lineCap='round';c.lineJoin='round';
 const head=notes.find(n=>n.type==='trace');
 const group=s.trace?.group??head?.group;
 if(group){
  const g=s.track.rhythm.filter(n=>n.group===group);
  if(g.length){
   c.beginPath();g.forEach((n,i)=>{const [x,y]=toPx(rect,n.x,n.y);i?c.lineTo(x,y):c.moveTo(x,y);});
   c.strokeStyle=bg;c.lineWidth=13;c.globalAlpha=.85;c.stroke();
   c.strokeStyle=fg;c.lineWidth=2;c.globalAlpha=.6;c.stroke();
   // A stationary TRACE is a sustain: its ring closes through the held duration.
   if(g.at(-1).sustain){
    const [hx,hy]=toPx(rect,g[0].x,g[0].y),end=g.at(-1).at;
    const u=Math.max(0,Math.min(1,(t-g[0].at)/(end-g[0].at)));
    c.globalAlpha=1;c.strokeStyle=fg;c.lineWidth=3;c.beginPath();
    c.arc(hx,hy,24,-Math.PI/2,-Math.PI/2+TAU*Math.max(.015,s.trace?1-u:1));c.stroke();
    c.font='bold 10px ui-monospace,monospace';c.textAlign='center';c.fillStyle=fg;
    c.fillText('HOLD',hx,hy+38);
   }
   if(s.trace){
    let x,y;
    for(let i=1;i<g.length;i++)if(t>=g[i-1].at&&t<=g[i].at){
     const u=(t-g[i-1].at)/(g[i].at-g[i-1].at);
     [x,y]=toPx(rect,g[i-1].x+(g[i].x-g[i-1].x)*u,g[i-1].y+(g[i].y-g[i-1].y)*u);break;
    }
    if(x!==undefined){c.globalAlpha=1;shape(c,x,y,10);c.fillStyle=bg;c.fill();c.strokeStyle=fg;c.lineWidth=3;c.stroke();}
   }
  }
 }
 for(let i=notes.length-1;i>=0;i--){
  const n=notes[i];
  if(n.type==='trace-point'&&n.group!==group)continue;
  const [x,y]=toPx(rect,n.x,n.y),r=n.type==='trace-point'?10:n.type==='flow'?15:Math.min(22,radius(n.type,rect)*.56);
  const ready=Math.abs(t-n.at)<=WINDOWS[n.type][3],diamond=n.type==='flow';
  c.globalAlpha=ready?1:.52;
  shape(c,x,y,r,diamond);c.fillStyle=bg;c.fill();c.strokeStyle=fg;c.lineWidth=2.4;c.stroke();
  if(n.type!=='trace-point'){
   shape(c,x,y,r+Math.max(0,1-n.progress)*27,diamond);c.lineWidth=1.3;c.stroke();
   if(ready&&n.type!=='flow'){shape(c,x,y,radius(n.type,rect));c.globalAlpha=.32;c.setLineDash([3,4]);c.stroke();c.setLineDash([]);}
  }
  c.globalAlpha=1;
  if(n.type==='trace'){c.beginPath();c.moveTo(x-5,y-5);c.lineTo(x+5,y);c.lineTo(x-5,y+5);c.closePath();c.fillStyle=fg;c.fill();}
  else{shape(c,x,y,n.type==='trace-point'?3:4,diamond);c.fillStyle=fg;c.fill();}
 }
 const p=s.player,age=t-(p?.warpAt??-Infinity);
 if(p&&age>=0&&age<.14&&st.motion){
  c.globalAlpha=.52*(1-age/.14);c.strokeStyle=fg;c.lineWidth=2;c.beginPath();c.moveTo(p.warpFromX,p.warpFromY);c.lineTo(p.x,p.y);c.stroke();
 }
 for(const {n,event,t:when} of (s.resolved??[]).slice(-3)){
  const [x,y]=toPx(rect,n.x,n.y),age=t-when;
  c.globalAlpha=Math.max(0,1-age/.32);
  c.font='bold 12px ui-monospace,monospace';c.textAlign='center';c.textBaseline='middle';
  c.strokeStyle=bg;c.lineWidth=4;c.strokeText(event.rating,x,y-23);
  c.fillStyle=fg;c.fillText(event.rating,x,y-23);
 }
 c.restore();
}
