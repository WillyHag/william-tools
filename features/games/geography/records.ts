export type GeographyRecord = { label: string; score: number | null; count: number | null; seconds: number | null };
export type GeographySnapshot = { enabled:boolean; records:GeographyRecord[] };

// These are the exact keys written by Land for land. Practice subsets and
// per-country learning data are deliberately outside this summary.
export function geographyKeys(today:string) {
  const fixed: [string,string][] = [
    ["Hele verden","william-world-quiz-best-v2-World"],
    ["Afrika","william-world-quiz-best-Africa"],
    ["Asia","william-world-quiz-best-v2-Asia"],
    ["Europa","william-world-quiz-best-v2-Europe"],
    ["Nord-Amerika","william-world-quiz-best-North America"],
    ["Sør-Amerika","william-world-quiz-best-South America"],
    ["Oseania","william-world-quiz-best-Oceania"],
    ["Kart","william-world-quiz-best-map-v2"],
  ];
  const day=Date.parse(today+"T00:00:00Z");
  if(Number.isFinite(day)) for(let i=0;i<7;i++) {
    const date=new Date(day-i*86400000).toISOString().slice(0,10);
    fixed.push(["Dagens utfordring · "+date,"william-world-quiz-best-v2-Daily-"+date]);
  }
  return fixed;
}
export function geographyRecords(enabled:boolean, today:string, read:(key:string)=>string|null):GeographySnapshot {
  if(!enabled) return {enabled:false,records:[]};
  function number(key:string, max:number, allowZero=false) {
    const raw=read(key);
    if(raw===null || !raw.trim()) return null;
    const value=Number(raw);
    return Number.isFinite(value) && value <= max && (allowZero ? value>=0 : value>0) ? value : null;
  }
  const records=geographyKeys(today).map(([label,key])=>({label,score:number(key,100,true),
    count:number(key+"-count",1000),seconds:number(key+"-time",86400)}))
    .filter(r=>r.score!==null || r.count!==null || r.seconds!==null);
  return {enabled:true,records};
}
