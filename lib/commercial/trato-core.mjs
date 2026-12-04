const makeId=()=>crypto.randomUUID();
const day=86400000;
const first=()=>({people:{},ads:[],deals:[]});
function textField(value,label,max=160){if(typeof value!=='string'||!value.trim()||value.trim().length>max)throw Error('Confira '+label+'.');return value.trim()}
function integer(n,min,max,label){if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('Confira '+label+'.');return n}
function requireRule(ok,reason){if(!ok)throw Error(reason)}
function publicAdUrl(raw){
  let u;try{u=new URL(raw)}catch{throw Error('Informe o link original do anúncio.')}
  requireRule(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password,'Use o endereço público do anúncio.');return u.href;
}
function profileKey(uid){return 'user:'+uid}
const active=(p,t)=>['pending','counter','approved'].includes(p.stage)&&p.expires>t;
function sellerView(s,uid,t){
  const person=s.people[profileKey(uid)]||null;
  return {person,ads:person?s.ads.map(ad=>({...ad,busy:s.deals.some(p=>p.ad===ad.id&&active(p,t)&&['pending','counter'].includes(p.stage))})):[],deals:person?s.deals.filter(p=>p.seller===uid).map(p=>({...p,stage:!active(p,t)&&['pending','counter','approved'].includes(p.stage)?'expired':p.stage})):[]};
}
function invitation(s,token,t,viewer=''){
  const d=s.deals.find(p=>p.token===token);if(!d)return null;
  const ad=s.ads.find(a=>a.id===d.ad),seller=s.people[profileKey(d.seller)];
  return {title:ad.title,url:ad.url,region:ad.region,seller:seller.name,contact:seller.contact,rate:d.rate,days:d.days,terms:d.terms,expires:d.expires,own:Boolean(viewer)&&viewer===d.seller,stage:!active(d,t)&&['pending','counter','approved'].includes(d.stage)?'expired':d.stage};
}
function apply(s,uid,input,now=Date.now(),token='',viewer=''){
  const op=input.action;
  if(token){
    const p=s.deals.find(p=>p.token===token);
    requireRule(p&&p.stage==='pending'&&active(p,now),'Este convite já foi decidido ou expirou.');
    requireRule(['approve','decline','counter'].includes(op),'Resposta inválida.');
    requireRule(!viewer||viewer!==p.seller,'Quem propôs não pode responder ao próprio convite. Envie o link ao responsável pelo anúncio.');
    const responder=textField(input.responder,'seu nome'),responderContact=textField(input.responderContact,'seu telefone ou e-mail',240);
    if(op==='counter'){const rate=integer(input.rate,1,10000,'a comissão');requireRule(rate!==p.rate,'Informe uma comissão diferente.');p.rate=rate;p.stage='counter'}
    if(op==='approve'){p.stage='approved';p.expires=now+p.days*day}
    if(op==='decline')p.stage='declined';
    p.decided=now;p.responder=responder;p.responderContact=responderContact;return;
  }
  requireRule(Boolean(uid),'Entre para continuar.');
  const pk=profileKey(uid);
  if(op==='profile'){s.people[pk]={name:textField(input.name,'o nome'),contact:textField(input.contact,'o contato',240)};return}
  requireRule(s.people[pk],'Complete seu perfil de vendedor.');
  if(op==='ad'){
    const url=publicAdUrl(textField(input.url,'o link',1000));
    requireRule(!s.ads.some(a=>a.url===url),'O anúncio já está no catálogo.');
    s.ads.push({id:makeId(),title:textField(input.title,'o título'),category:textField(input.category,'a categoria'),region:textField(input.region,'a cidade'),url,price:integer(input.price,0,999999999999,'o preço'),created:now});return;
  }
  if(op==='propose'){
    const ad=s.ads.find(a=>a.id===input.ad);requireRule(ad,'Anúncio indisponível.');
    requireRule(!s.deals.some(p=>p.ad===ad.id&&active(p,now)&&(p.seller===uid||['pending','counter'].includes(p.stage))),'Já existe uma parceria sua ou um convite em análise para este anúncio.');
    s.deals.push({id:makeId(),ad:ad.id,seller:uid,stage:'pending',rate:integer(input.rate,1,10000,'a comissão'),days:integer(input.days,1,365,'a validade'),terms:textField(input.terms,'os canais e condições',1200),token:makeId()+makeId(),created:now,expires:now+7*day,buyers:[]});return;
  }
  const p=s.deals.find(d=>d.id===input.id&&d.seller===uid);requireRule(p,'Parceria indisponível.');
  if(op==='acceptCounter'||op==='rejectCounter'){
    requireRule(p.stage==='counter'&&active(p,now),'Contraproposta indisponível.');
    p.stage=op==='acceptCounter'?'approved':'declined';if(p.stage==='approved')p.expires=now+p.days*day;return;
  }
  if(op==='buyer'){
    requireRule(p.stage==='approved'&&active(p,now),'A parceria precisa estar autorizada e vigente.');
    const name=textField(input.name,'o comprador'),contact=textField(input.contact,'o contato',240);
    requireRule(!s.deals.some(d=>d.ad===p.ad&&d.buyers.some(b=>b.contact.toLowerCase()===contact.toLowerCase())),'Este contato já foi apresentado para este anúncio.');
    p.buyers.push({id:makeId(),name,contact,introduced:now,sale:0,commission:0,paid:false});return;
  }
  const b=p.buyers.find(b=>b.id===input.buyer);requireRule(b,'Comprador indisponível.');
  if(op==='sale'){requireRule(p.stage==='approved'&&!b.sale,'Venda indisponível ou já registrada.');b.sale=integer(input.sale,1,999999999999,'o valor de venda');b.commission=Number((BigInt(b.sale)*BigInt(p.rate)+5000n)/10000n);b.sold=now;return;}
  if(op==='paid'){requireRule(b.sale>0&&!b.paid,'Verifique a venda e o recebimento anterior.');b.receipt=textField(input.reference,'a referência do recebimento');b.paid=true;b.received=now;return}
  throw Error('Ação indisponível.');
}
export {first,apply,sellerView,invitation};
