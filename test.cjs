"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {reconcile,optimize}=require("./planner.js");
const cfg={budget:3,setup:10,badge:2};
test("reconciles repeated and out-of-order receipts and ignores outside IDs",()=>{
  const a=reconcile({first:101,last:106,receipts:"104, 101 103\n103,106,104\n125"});
  assert.deepEqual(a.missing,[102,105]);assert.deepEqual(a.repeated,[103,104]);
  assert.deepEqual(a.outside,[125]);assert.equal(a.foundCount,4);
  assert.equal(a.duplicates,2);assert.equal(a.outOfRange,1);assert.equal(a.batches,3);assert.equal(a.total,7);
});
test("rejects malformed receipts, broken range and oversized orders",()=>{
  for(const input of [
    {first:1,last:3,receipts:"1 word"}, {first:0,last:2,receipts:""},
    {first:4,last:3,receipts:""}, {first:1,last:161,receipts:""},
    {first:1,last:10,receipts:"7.1"}, {first:1,last:10,receipts:Array(1001).fill(1).join(",")}
  ])assert.throws(()=>reconcile(input));
});
test("reports zero reruns if an order is complete",()=>{
  const a=reconcile({first:31,last:33,receipts:"32,33,31"});
  const r=optimize(a.missing,cfg);
  assert.deepEqual(r.plan,{runs:[],surplus:0,printed:0,cost:0});
});
test("sample merges five jobs into three within the surplus cap",()=>{
  const missing=[103,105,109,110,112,117];
  const {baseline,plan}=optimize(missing,cfg);
  assert.equal(baseline.runs.length,5);assert.equal(baseline.cost,62);
  assert.deepEqual(plan.runs.map(({from,to})=>[from,to]),[[103,105],[109,112],[117,117]]);
  assert.equal(plan.surplus,2);assert.equal(plan.printed,8);assert.equal(plan.cost,46);
});
test("never spends surplus on a gap when the stock overspend exceeds setup",()=>{
  const {baseline,plan}=optimize([4,8],{budget:6,setup:4,badge:2});
  assert.deepEqual(plan,baseline);
});
test("zero-cap and tied-cost plans prefer no surplus",()=>{
  const zero=optimize([4,6,7],{budget:0,setup:12,badge:1});
  assert.deepEqual(zero.plan,zero.baseline);
  assert.equal(optimize([4,6],{budget:1,setup:2,badge:2}).plan.surplus,0);
});
test("rejects unordered IDs and invalid optimization settings",()=>{
  assert.throws(()=>optimize([4,2],cfg));
  assert.throws(()=>optimize([4,4],cfg));
  assert.throws(()=>optimize([1,161],cfg));
  assert.throws(()=>optimize([1,3],{...cfg,budget:-1}));
  assert.throws(()=>optimize([1,3],{...cfg,badge:1.2}));
});
test("matches an independent partition oracle for every small mask and several cost regimes",()=>{
  function oracle(ids,s){
    const scores=[];
    for(let split=0;split<2**Math.max(ids.length-1,0);split++){
      let left=0,runs=0,surplus=0;
      for(let i=0;i<ids.length;i++){
        if(i===ids.length-1||((split>>i)&1)){
          runs++;surplus+=ids[i]-ids[left]-(i-left);left=i+1;
        }
      }
      if(surplus<=s.budget)scores.push([runs*s.setup+(ids.length+surplus)*s.badge,surplus,runs]);
    }
    return scores.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2])[0];
  }
  let checked=0;
  for(let mask=0;mask<128;mask++){
    const ids=Array.from({length:7},(_,i)=>i+1).filter((_,i)=>(mask>>i)&1);
    for(const s of [{budget:0,setup:3,badge:1},{budget:2,setup:3,badge:1},{budget:3,setup:1,badge:2},{budget:4,setup:0,badge:0},{budget:1,setup:5,badge:0}]){
      const {plan}=optimize(ids,s);
      assert.deepEqual([plan.cost,plan.surplus,plan.runs.length],oracle(ids,s));
      const covered=plan.runs.flatMap(r=>Array.from({length:r.to-r.from+1},(_,i)=>i+r.from));
      assert.equal(covered.length,new Set(covered).size);
      assert.deepEqual(ids,covered.filter(id=>ids.includes(id)));
      assert.equal(covered.length-ids.length,plan.surplus);checked++;
    }
  }
  assert.equal(checked,640);
});
