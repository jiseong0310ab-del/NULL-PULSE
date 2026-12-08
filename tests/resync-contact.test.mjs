import test from 'node:test';
import assert from 'node:assert/strict';
import {ContactRouter} from '../src/engine/rhythm/contact-router.js';
const p=(x,y=0)=>({x,y});
function fixture(){
 const log=[];let response=null,trace=false;
 const r=new ContactRouter({down:e=>{log.push(['down',e.pointerId,e.seq]);return response;},traceMove:e=>trace,traceActive:()=>trace,drag:(x,y)=>log.push(['drag',x,y]),release:()=>log.push(['release']),releasePointer:id=>log.push(['end',id]),resetTrace:()=>{trace=false;log.push(['reset']);}});
 return {r,log,respond:x=>response=x,trace:x=>trace=x};
}
test('tap-to-drag preserves displacement beyond dead zone and never double judges',()=>{
 const {r,log,respond}=fixture();respond({action:'pulse'});
 r.start(-1,p(10),1);assert.equal(r.start(-1,p(10),1),false);
 r.move(-1,p(13),1.01);r.move(-1,p(30),1.02);r.move(-1,p(34),1.03);
 assert.deepEqual(log,[['down',-1,0],['drag',15,0],['drag',4,0]]);
});
test('idle finger takes over after owner ends with only new movement',()=>{
 const {r,log}=fixture();r.start(-1,p(10),1);r.start(-2,p(100),1);
 r.move(-2,p(150),1.01);r.end(-1);r.move(-2,p(154),1.02);
 assert.equal(r.owner,-2);assert.deepEqual(log.at(-1),['drag',4,0]);
});
test('trace preempts drag, stale move does not demote ownership, tail releases smoothly',()=>{
 const {r,log,respond,trace}=fixture();r.start(-1,p(10),1);
 respond({action:'trace'});trace(true);r.start(-2,p(30),1.1);
 assert.equal(r.owner,-2);assert.equal(r.contacts.get(-1).role,'idle');
 assert.equal(r.move(-2,p(90),1.01),false);
 r.move(-2,p(40),1.2);trace(false);r.move(-2,p(50),1.3);r.move(-2,p(57),1.4);
 assert.deepEqual(log.at(-1),['drag',7,0]);
});
test('cancel reset invalidates contacts and allows new contact identifier with fresh sequence',()=>{
 const {r,log}=fixture();r.start(-1,p(10),1);r.reset();
 assert.equal(r.move(-1,p(20),1.1),false);assert.equal(r.end(-1),false);
 r.start(-1,p(30),2);assert.deepEqual(log.at(-1),['down',-1,1]);
});
test('reentrant reset on finishing tap does not resurrect contact',()=>{
 let r;r=new ContactRouter({down:()=>{r.reset();return {action:'pulse'};},traceMove:()=>false,drag:()=>{},release:()=>{},releasePointer:()=>{},resetTrace:()=>{}});
 assert.equal(r.start(1,p(1),1),false);assert.equal(r.contacts.size,0);
});
