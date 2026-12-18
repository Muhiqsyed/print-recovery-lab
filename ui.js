"use strict";
const get=id=>document.getElementById(id);
const fields=["first","last","receipts","budget","setup","badge"];
let exportPlan=null;
function add(parent,tag,value,cls) {
  const e=document.createElement(tag);
  if(value!==undefined)e.textContent=value;
  if(cls)e.className=cls;
  parent.append(e);return e;
}
function stat(parent,n,label) {
  const box=add(parent,"div",undefined,"stat");add(box,"strong",n);add(box,"span",label);
}
function plural(n,one,many){return n+" "+(n===1?one:many);}
function showPlan(target,title,result) {
  target.replaceChildren();
  add(target,"h3",title);
  add(target,"p","Cost "+result.cost,"cost");
  add(target,"p",plural(result.runs.length,"run","runs")+" · "+result.printed+" printed · "+result.surplus+" surplus");
  if(!result.runs.length){add(target,"p","Nothing to reprint.");return;}
  const list=add(target,"ul");
  for(const r of result.runs)add(list,"li",(r.from===r.to?r.from:r.from+"–"+r.to)+(r.surplus?" ("+r.surplus+" surplus)":""));
}
function analyze(){
  const input=Object.fromEntries(fields.map(k=>[k,get(k).value]));
  try{
    const audit=Patchwork.reconcile(input), {baseline,plan}=Patchwork.optimize(audit.missing,input);
    exportPlan=plan;
    get("error").hidden=true;get("results").hidden=false;
    const saved=baseline.cost-plan.cost;
    get("verdict").textContent=!audit.missing.length?"No badges need reprinting":saved>0?"Save "+saved+" cost units":"Separate runs already minimize cost";
    get("summary").textContent=plural(baseline.runs.length,"original run","original runs")+" → "+
      plural(plan.runs.length,"planned run","planned runs")+". "+plan.surplus+" surplus against a cap of "+Number(input.budget)+".";
    const stats=get("stats"),chips=get("chips");stats.replaceChildren();chips.replaceChildren();
    stat(stats,audit.foundCount,"Unique received");stat(stats,audit.missing.length,"Missing");
    stat(stats,audit.duplicates,"Duplicate receipts");stat(stats,audit.outOfRange,"Outside order");
    const missing=new Set(audit.missing),repeated=new Set(audit.repeated);
    for(let id=audit.first;id<=audit.last;id++){
      const kind=missing.has(id)?"missing":repeated.has(id)?"repeat":"received";
      add(chips,"span",({missing:"× ",repeat:"* ",received:"✓ "})[kind]+id,"chip "+kind);
    }
    const exceptions=[];
    if(audit.repeated.length)exceptions.push("Repeated: "+audit.repeated.join(", ")+".");
    if(audit.outside.length)exceptions.push("Outside order: "+audit.outside.join(", ")+".");
    get("exceptions").textContent=exceptions.join(" ");
    showPlan(get("baseline"),"Separate reprints",baseline);
    showPlan(get("optimized"),"Lowest-cost plan",plan);
    get("csv").hidden=!plan.runs.length;
  }catch(e){
    exportPlan=null;get("results").hidden=true;get("error").textContent=e.message;get("error").hidden=false;
  }
}
function reset() {
  const sample={first:101,last:118,receipts:"101, 102, 104, 106, 107, 108\n111, 113, 114, 115, 116, 118\n104, 116, 125",budget:3,setup:10,badge:2};
  for(const k of fields)get(k).value=sample[k];
  analyze();
}
get("job").addEventListener("submit",e=>{e.preventDefault();analyze();});
get("job").addEventListener("input",()=>{exportPlan=null;get("results").hidden=true;get("error").hidden=true;});
get("sample").addEventListener("click",reset);
get("csv").addEventListener("click",()=>{
  if(!exportPlan||!exportPlan.runs.length)return;
  const rows=[["run","start_badge","end_badge","missing_badges","surplus_badges"],...exportPlan.runs.map((r,i)=>[i+1,r.from,r.to,r.missing,r.surplus])];
  const url=URL.createObjectURL(new Blob([rows.map(r=>r.join(",")).join("\r\n")+"\r\n"],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="patchwork-reprints.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
reset();
