import test from 'node:test';
import assert from 'node:assert/strict';
import {entryFraction} from '../src/engine/rhythm/flow.js';
test('entry boundary, inward, outward, tangent and no displacement',()=>{
 assert.equal(entryFraction(-10,0,5,0,10),0);
 assert.equal(entryFraction(-20,0,40,0,10),.25);
 assert.equal(entryFraction(-10,0,-5,0,10),null);
 assert.equal(entryFraction(0,0,0,0,10),null);
 assert.equal(entryFraction(-5,0,30,0,10),null);
 assert.equal(entryFraction(-20,10,40,0,10),null);
});
