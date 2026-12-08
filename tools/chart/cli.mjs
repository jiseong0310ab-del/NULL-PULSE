import {readFile} from 'node:fs/promises';
import {trackById} from '../../src/tracks/registry.js';
import {lostSignalV2} from '../../src/tracks/lost-signal/resync.js';
import {compileResyncDifficulty} from '../../src/chart/resync-adapter.js';
import {PROFILES} from '../../src/chart/resync-profiles.js';
import {compileAuthoredRhythm} from '../../src/chart/resync-authoring.js';
import {inspectChart,validateRoutes} from './report.mjs';
import {extractEvents} from './events.mjs';
async function main(){
 const [command,id,...args]=process.argv.slice(2);
 if(!['inspect','events','compile','validate'].includes(command))throw Error('Usage: chart <inspect|events|compile|validate> <track-id> [difficulty] [--bars A:B] [--parts part,...] [--input file.json] [--strict]');
 const entry=trackById(id);if(!entry?.load)throw Error('Unknown/non-playable track: '+id);
 const track=await entry.load();
 const difficulty=args[0]&&!args[0].startsWith('--')?args.shift():'normal';
 const flags={};
 while(args.length){
  const key=args.shift();if(!['--bars','--parts','--input','--strict'].includes(key)||Object.hasOwn(flags,key))throw Error('Unexpected or duplicate flag '+key);
  flags[key]=key==='--strict'?true:args.shift();
  if(flags[key]===undefined||typeof flags[key]==='string'&&flags[key].startsWith('--'))throw Error('Missing value for '+key);
 }
 const bars=flags['--bars']?.split(':').map(Number);
 if(bars&&bars.length!==2)throw Error('Expected --bars A:B');
 if(command==='events'){
  const mod=await import('../../src/tracks/'+id+'/'+(id==='false-memory'?'analysis.js':'score.js'));
  console.log(JSON.stringify(extractEvents(track,mod.buildScore(),bars,flags['--parts']?.split(',')),null,2));return;
 }
 const original=track.difficulties.find(d=>d.id===difficulty);if(!original)throw Error('Unknown difficulty '+difficulty);
 let d;
 if(flags['--input']){
  const data=JSON.parse(await readFile(flags['--input'],'utf8'));
  d={...original,rhythm:compileAuthoredRhythm(track,Array.isArray(data)?data:data.units),rhythmRules:'resync-1',chartVersion:'authored-preview'};
 }else if(id==='lost-signal')d=lostSignalV2(original);
 else d=compileResyncDifficulty(track,original,PROFILES[id]);
 if(command==='compile'){console.log(JSON.stringify({track:id,difficulty,chartVersion:d.chartVersion,units:d.rhythm},null,2));return;}
 if(command==='inspect'){console.log(JSON.stringify(inspectChart(track,d,bars),null,2));return;}
 if(bars)throw Error('validate always runs full chart; use inspect --bars for excerpts');
 const report=validateRoutes(track,d);console.log(JSON.stringify(report,null,2));
 if(flags['--strict']&&!report.referenceRoutePass)process.exitCode=1;
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
