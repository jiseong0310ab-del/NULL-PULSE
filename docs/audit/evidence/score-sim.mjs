// Hypothetical players: counts over N notes; hits; progress; phase breaks / grazes
const N = 200, PH = 7;
const players = [
  { id:'P1 리듬 고수·피격 多', P:190,G:8,Gd:2,M:0, hits:3, prog:1, phase:7, graze:20 },
  { id:'P2 생존형·정확도 低', P:90,G:60,Gd:30,M:20, hits:0, prog:1, phase:3, graze:30 },
  { id:'P3 균형형', P:160,G:30,Gd:6,M:4, hits:1, prog:1, phase:6, graze:12 },
  { id:'P4 완벽', P:200,G:0,Gd:0,M:0, hits:0, prog:1, phase:7, graze:10 },
  { id:'P5 주차(HELD 남용)', P:10,G:10,Gd:170,M:10, hits:0, prog:1, phase:0, graze:40 },
  { id:'P6 고정확·60%에서 실패', P:110,G:8,Gd:2,M:0, hits:4, prog:0.6, phase:4, graze:6 },
  { id:'P7 그레이즈 파밍·PB 0', P:120,G:50,Gd:20,M:10, hits:0, prog:1, phase:0, graze:40 },
];
const rankCur = (r,h,c)=>!c?'F':(r>=0.95&&h===0)?'S':r>=0.85?'A':r>=0.7?'B':'C';
function current(p){ const acc=(p.P+0.8*p.G+0.5*p.Gd)/N; const surv=Math.max(0,1-p.hits/4); const adv=Math.min(1,(p.phase+0.25*p.graze)/PH); const c=p.hits<4; const r=0.6*acc+0.3*surv*p.prog+0.1*adv; return [Math.round(r*1e6), rankCur(r,p.hits,c)]; }
function gptPure(p){ const acc=(p.P+0.8*p.G+0.5*p.Gd)/N; const c=p.hits<4; return [Math.round(acc*1e6), !c?'F':acc>=0.95?'S':acc>=0.85?'A':acc>=0.7?'B':'C']; }
const rankNew=(s,c)=>!c?'F':s>=990000?'S+':s>=970000?'S':s>=940000?'AA':s>=900000?'A':s>=800000?'B':s>=700000?'C':'D';
function proposal(p){ const acc=(p.P+0.7*p.G+0.3*p.Gd)/N; const c=p.hits<4; const s=Math.max(0,Math.round(acc*1e6 - 15000*p.hits)); const medals=[c?'CLEAR':null, c&&p.hits===0?'NO HIT':null, p.M===0&&p.hits===0&&p.prog===1?'FC':null, p.P===N&&p.hits===0?'AP':null].filter(Boolean).join('·'); return [s, rankNew(s,c), medals]; }
console.log('| 플레이어 | 현행 SYNC (점수/랭크) | GPT 안: 리듬 단독 | 제안: 리듬 − 피격 감점 + 메달 |');
console.log('|---|---|---|---|');
for (const p of players){ const a=current(p), b=gptPure(p), c=proposal(p); console.log(`| ${p.id} (P${p.P}/G${p.G}/Gd${p.Gd}/M${p.M}, 피격 ${p.hits}, 진행 ${p.prog*100}%) | ${a[0].toLocaleString()} / ${a[1]} | ${b[0].toLocaleString()} / ${b[1]} | ${c[0].toLocaleString()} / ${c[1]} ${c[2]?'· '+c[2]:''} |`); }
