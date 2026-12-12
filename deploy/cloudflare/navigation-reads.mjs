// Shared web/APK build optimization: no financial formulas are replaced.
export function optimizeNavigationReads(html){
 const pairs=[
  ["function businessToday(){let parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Tegucigalpa',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),", "function businessToday(){let parts=(businessToday.lgFormatter||(businessToday.lgFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Tegucigalpa',year:'numeric',month:'2-digit',day:'2-digit'}))).formatToParts(new Date()),"],
  ["function schedule(){let rows=[];db.sales.filter(s=>s.type==='credit').forEach(s=>{", "function schedule(){let rows=[];const asOf=businessToday();db.sales.filter(s=>s.type==='credit').forEach(s=>{const client=getClient(s.clientId),lot=getLot(s.lotId);"],
  ["let status=remaining<.01?'paid':dueDate<businessToday()?'late':'pending';", "let status=remaining<.01?'paid':dueDate<asOf?'late':'pending';"],
  ["rows.push({saleId:s.id,client:getClient(s.clientId),lot:getLot(s.lotId),number:j,total:s.months,due,remaining,dueDate,status});", "rows.push({saleId:s.id,client,lot,number:j,total:s.months,due,remaining,dueDate,status});"],
  ["const t=totals(),sch=schedule();const upcoming=sch.filter(x=>x.remaining>0&&(x.status==='late'||toDate(x.dueDate)<=addDays(new Date(),40)))", "const t=totals(),sch=schedule(),upcomingCutoff=addDays(new Date(),40);const upcoming=sch.filter(x=>x.remaining>0&&(x.status==='late'||toDate(x.dueDate)<=upcomingCutoff))"]
 ];
 for(const [before,after] of pairs){if(!html.includes(before))throw Error('Navigation optimization source changed: '+before.slice(0,90));html=html.replace(before,()=>after);}
 return html;
}
