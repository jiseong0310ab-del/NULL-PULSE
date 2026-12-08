// Per-track musical section choices, not a universal percentage shuffle.
// These candidates need route and human tests before becoming the default.
const between=(v,a,b)=>v>=a&&v<=b;
export const PROFILES=Object.freeze({
 'zero-division':{
  version:'zd-resync-candidate-4',maxFlow:.30,
  hold:b=>between(b,25,32)||between(b,65,72),
  trace:b=>between(b,25,32)||between(b,41,48)||between(b,78,88),
  flow:(b,n,i)=>between(b,9,24)||between(b,49,64)||between(b,73,92)&&i%3===0,
  description:'공간 분할을 읽고 마름모로 탈출하세요. 변박자의 강세는 PULSE로.'
 },
 'synaptic-error':{
  version:'se-resync-candidate-4',maxFlow:.28,
  hold:()=>false,trace:b=>[9,10,13,14,27,31,45,46,55,59].includes(b),
  flow:(b,n,i)=>between(b,33,40)||between(b,41,48)||between(b,17,32)&&i%4===0,
  description:'고속 PULSE와 아르페지오 TRACE, 하프타임 FLOW.'
 },
 'afterlight':{
  version:'al-resync-candidate-4',maxFlow:.24,
  hold:b=>between(b,1,16)||between(b,33,48)||between(b,61,64),
  trace:b=>between(b,17,32)||between(b,41,60),
  flow:(b,n,i)=>between(b,33,40)||between(b,49,60)&&i%3===0,
  description:'잔광의 선율을 길게 따라가고, 유리벨의 박자를 터치하세요.'
 },
 'false-memory':{
  version:'fm-resync-candidate-4',maxFlow:.24,
  hold:b=>[3,17,35,53,77].includes(b),
  trace:b=>between(b,33,52)||between(b,62,75),
  flow:(b,n,i)=>between(b,9,16)||between(b,53,61)||between(b,62,75)&&i%4===0,
  description:'보컬의 강세와 이어지는 기억을 연주하세요. 음원 권리 검증 전 비활성 후보.'
 }
});
