(function (factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else globalThis.Patchwork = api;
})(function () {
  "use strict";
  const MAX_ORDER=160, MAX_ID=999999, MAX_RECEIPTS=1000;
  function integer(value, label, min, max) {
    const raw=String(value).trim(), n=Number(raw);
    if(!/^\d+$/.test(raw)||!Number.isSafeInteger(n)||n<min||n>max)
      throw new Error(label+" must be a whole number from "+min+" to "+max+".");
    return n;
  }
  function reconcile(input) {
    const first=integer(input.first,"First badge",1,MAX_ID), last=integer(input.last,"Last badge",first,MAX_ID);
    if(last-first+1>MAX_ORDER)throw new Error("An order can contain at most "+MAX_ORDER+" badges.");
    const batches=String(input.receipts??"").trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    const found=new Set(), repeated=new Set(), outside=new Set();
    let duplicates=0, outOfRange=0, total=0;
    for(let i=0;i<batches.length;i++){
      const tokens=batches[i].split(/[\s,]+/);
      for(const token of tokens){
        const id=integer(token,"Receipt batch "+(i+1)+" badge",1,MAX_ID);
        if(++total>MAX_RECEIPTS)throw new Error("Use no more than "+MAX_RECEIPTS+" receipt numbers.");
        if(id<first||id>last){outOfRange++;outside.add(id);continue;}
        if(found.has(id)){duplicates++;repeated.add(id);}
        found.add(id);
      }
    }
    const missing=[];
    for(let id=first;id<=last;id++)if(!found.has(id))missing.push(id);
    return {first,last,missing,duplicates,repeated:[...repeated].sort((a,b)=>a-b),outOfRange,outside:[...outside].sort((a,b)=>a-b),total,foundCount:found.size,batches:batches.length};
  }
  function optimize(missing, settings) {
    const budget=integer(settings.budget,"Surplus cap",0,MAX_ORDER);
    const setup=integer(settings.setup,"Setup cost",0,9999);
    const badge=integer(settings.badge,"Cost per badge",0,9999);
    if(!Array.isArray(missing)||missing.length>MAX_ORDER||
       missing.some((id,i)=>!Number.isSafeInteger(id)||id<1||id>MAX_ID||(i&&id<=missing[i-1]))||
       (missing.length&&missing[missing.length-1]-missing[0]+1>MAX_ORDER))
      throw new Error("Missing badges must be sorted, unique whole numbers spanning at most "+MAX_ORDER+" badges.");
    const n=missing.length;
    const baseline=[];
    for(const id of missing) {
      const end=baseline[baseline.length-1];
      if(end&&id===end.to+1){end.to=id;end.missing++;}
      else baseline.push({from:id,to:id,missing:1,surplus:0});
    }
    function result(runs,surplus){
      return {runs,surplus,printed:n+surplus,cost:runs.length*setup+(n+surplus)*badge};
    }
    // dp[i][extra] = minimum runs that cover the first i missing IDs with exactly extra reprints.
    // Every useful run can be trimmed to its first and last missing badge. Such runs
    // can be ordered and made nonoverlapping; in sorted order they partition missing IDs.
    const dp=Array.from({length:n+1},()=>Array(budget+1).fill(null));
    dp[0][0]={count:0};
    for(let i=0;i<n;i++){
      for(let j=i;j<n;j++){
        const surplus=missing[j]-missing[i]-(j-i);
        if(surplus>budget)break;
        for(let old=0;old+surplus<=budget;old++){
          const prev=dp[i][old];
          if(!prev)continue;
          const next=dp[j+1][old+surplus], count=prev.count+1;
          if(!next||count<next.count)dp[j+1][old+surplus]={count,i,old,surplus};
        }
      }
    }
    let best=0, bestCost=Infinity;
    for(let extra=0;extra<=budget;extra++){
      const state=dp[n][extra];
      if(!state)continue;
      const cost=state.count*setup+(n+extra)*badge;
      // Scan from least surplus; that wins ties, after which dp already minimizes runs.
      if(cost<bestCost){bestCost=cost;best=extra;}
    }
    const runs=[];
    for(let i=n, extra=best;i>0;){
      const step=dp[i][extra];
      runs.push({from:missing[step.i],to:missing[i-1],missing:i-step.i,surplus:step.surplus});
      i=step.i;extra=step.old;
    }
    return {baseline:result(baseline,0),plan:result(runs.reverse(),best)};
  }
  return {reconcile,optimize};
});
