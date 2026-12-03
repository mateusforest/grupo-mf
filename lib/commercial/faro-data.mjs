export const blank = () => ({companies:[]});
export function validState(input) {
  const obj=x=>x && typeof x==='object' && !Array.isArray(x);
  const str=(x,n)=>typeof x==='string' && x.length<=n;
  const list=(x,max,fn)=>Array.isArray(x) && x.length<=max && x.every(fn);
  const unique=xs=>new Set(xs.map(x=>x.id)).size===xs.length;
  const id=x=>typeof x==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(x);
  const cents=x=>Number.isSafeInteger(x) && x>=0 && x<=99999999999;
  const entry=e=>obj(e)&&str(e.date,40)&&str(e.note,2500);
  const deal=d=>obj(d)&&id(d.id)&&str(d.name,180)&&d.name.trim()&&str(d.contact,240)&&str(d.origin,640)&&str(d.next,500)&&typeof d.due==='string'&&/^(\d{4}-\d{2}-\d{2})?$/.test(d.due)&&['signal','qualified','conversation','proposal','accepted','lost'].includes(d.stage)&&cents(d.amount)&&cents(d.paid)&&d.paid<=d.amount&&list(d.events,500,entry)&&(!d.terms||(obj(d.terms)&&Object.keys(d.terms).length<=8&&Object.values(d.terms).every(v=>str(v,2500))))&&(!d.exception||str(d.exception,600));
  const intake=x=>obj(x)&&id(x.id)&&str(x.name,140)&&x.name.trim()&&str(x.contact,240)&&str(x.origin,180)&&str(x.signal,1200)&&str(x.created,40)&&str(x.consent,160)&&['pending','converted','archived'].includes(x.status)&&(x.status==='converted'?id(x.dealId):x.dealId==='');
  const company=c=>obj(c)&&id(c.id)&&str(c.name,120)&&c.name.trim()&&obj(c.plan)&&Object.keys(c.plan).length<=24&&Object.values(c.plan).every(v=>str(v,2500))&&list(c.deals,1200,deal)&&unique(c.deals)&&(c.inbox===undefined||(list(c.inbox,1000,intake)&&unique(c.inbox)&&c.inbox.every(x=>x.status!=='converted'||c.deals.some(d=>d.id===x.dealId))));
  return Boolean(obj(input)&&list(input.companies,100,company)&&unique(input.companies));
}
