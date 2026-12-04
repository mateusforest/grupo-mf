// Regras do Trato. Fonte única: o servidor importa este arquivo e a página o carrega
// em /trato/regras.mjs (não copie estas funções para o HTML).
const makeId=()=>crypto.randomUUID();
const day=86400000;
// Taxa do Trato sobre a comissão do vendedor, em centésimos de ponto percentual (1000 = 10%).
// PROVISÓRIO: o percentual e a base (comissão ou valor da venda) dependem da decisão do dono.
const TAXA_TRATO_BPS=1000;
const first=()=>({people:{},ads:[],deals:[]});
function textField(value,label,max=160){if(typeof value!=='string'||!value.trim()||value.trim().length>max)throw Error('Confira '+label+'.');return value.trim()}
function integer(n,min,max,label){if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('Confira '+label+'.');return n}
function requireRule(ok,reason){if(!ok)throw Error(reason)}
function publicAdUrl(raw){
  let u;try{u=new URL(raw)}catch{throw Error('Informe o link original do anúncio.')}
  requireRule(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password,'Use o endereço público do anúncio.');return u.href;
}
function profileKey(uid){return 'user:'+uid}
// Arredonda ao centavo mais próximo; valores em centavos e taxas em centésimos de %.
const share=(cents,bps)=>Number((BigInt(cents)*BigInt(bps)+5000n)/10000n);
const fee=(commission,bps=TAXA_TRATO_BPS)=>share(commission,bps);
const active=(p,t)=>['pending','counter','approved'].includes(p.stage)&&p.expires>t;
const stageOf=(p,t)=>!active(p,t)&&['pending','counter','approved'].includes(p.stage)?'expired':p.stage;
// Situação da venda de um comprador: none, awaiting (aguardando o responsável), disputed, confirmed.
const saleStage=b=>!b.sale?'none':b.confirmed?'confirmed':b.disputed?'disputed':'awaiting';
function sellerView(s,uid,t){
  const person=s.people[profileKey(uid)]||null;
  return {person,feeRate:TAXA_TRATO_BPS,ads:person?s.ads.map(ad=>({...ad,busy:s.deals.some(p=>p.ad===ad.id&&active(p,t)&&['pending','counter'].includes(p.stage))})):[],deals:person?s.deals.filter(p=>p.seller===uid).map(p=>({...p,stage:stageOf(p,t),buyers:p.buyers.map(b=>({...b,check:saleStage(b)}))})):[]};
}
function invitation(s,token,t,viewer=''){
  const d=s.deals.find(p=>p.token===token);if(!d)return null;
  const ad=s.ads.find(a=>a.id===d.ad),seller=s.people[profileKey(d.seller)];
  // O responsável vê as vendas registradas para confirmar; o contato do comprador fica com o vendedor.
  const sales=d.buyers.filter(b=>b.sale).map(b=>({id:b.id,name:b.name,sale:b.sale,commission:b.commission,sold:b.sold,check:saleStage(b),confirmed:b.confirmed||0,confirmedBy:b.confirmedBy||'',disputed:b.disputed||null}));
  return {title:ad.title,url:ad.url,region:ad.region,seller:seller.name,contact:seller.contact,rate:d.rate,days:d.days,terms:d.terms,expires:d.expires,own:Boolean(viewer)&&viewer===d.seller,stage:stageOf(d,t),sales};
}
// Taxas devidas ao Grupo MF: vendas confirmadas cuja taxa ainda não foi paga.
function feesDue(s){
  return s.deals.flatMap(d=>d.buyers.filter(b=>b.confirmed&&b.fee>0&&!b.feePaid).map(b=>({deal:d.id,buyer:b.id,seller:d.seller,sale:b.sale,commission:b.commission,fee:b.fee,confirmed:b.confirmed})));
}
function answerInvite(s,p,op,input,now,viewer){
  requireRule(!viewer||viewer!==p.seller,'Quem propôs não pode responder ao próprio convite. Envie o link ao responsável pelo anúncio.');
  if(op==='confirmSale'||op==='disputeSale'){
    const b=p.buyers.find(b=>b.id===input.buyer);
    requireRule(b&&b.sale&&!b.confirmed,'Esta venda já foi confirmada ou não está registrada.');
    const by=textField(input.responder,'seu nome');
    if(op==='confirmSale'){
      // O responsável confirma o valor que vê na tela; se o vendedor mudou o valor nesse meio-tempo, não vale.
      requireRule(input.sale===b.sale,'O valor da venda mudou. Abra o convite de novo e confira.');
      b.confirmed=now;b.confirmedBy=by;b.disputed=null;b.feeRate=TAXA_TRATO_BPS;b.fee=fee(b.commission);b.feePaid=false;return;
    }
    b.disputed={at:now,by,reason:textField(input.reason,'o motivo',600)};return;
  }
  requireRule(p.stage==='pending'&&active(p,now),'Este convite já foi decidido ou expirou.');
  requireRule(['approve','decline','counter'].includes(op),'Resposta inválida.');
  const responder=textField(input.responder,'seu nome'),responderContact=textField(input.responderContact,'seu telefone ou e-mail',240);
  if(op==='counter'){const rate=integer(input.rate,1,10000,'a comissão');requireRule(rate!==p.rate,'Informe uma comissão diferente.');p.rate=rate;p.stage='counter'}
  if(op==='approve'){p.stage='approved';p.expires=now+p.days*day}
  if(op==='decline')p.stage='declined';
  p.decided=now;p.responder=responder;p.responderContact=responderContact;
}
function apply(s,uid,input,now=Date.now(),token='',viewer=''){
  const op=input.action;
  if(token){
    const p=s.deals.find(p=>p.token===token);requireRule(p,'Convite indisponível.');
    answerInvite(s,p,op,input,now,viewer);return;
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
  if(op==='editDeal'){
    // Só dá para mudar a proposta enquanto o responsável ainda não respondeu; o link continua o mesmo.
    requireRule(p.stage==='pending'&&active(p,now),'Só dá para editar uma proposta que ainda aguarda resposta.');
    p.rate=integer(input.rate,1,10000,'a comissão');p.days=integer(input.days,1,365,'a validade');p.terms=textField(input.terms,'os canais e condições',1200);p.edited=now;return;
  }
  if(op==='withdraw'){
    requireRule(active(p,now),'Esta parceria já está encerrada.');
    requireRule(!p.buyers.some(b=>['awaiting','disputed'].includes(saleStage(b))),'Resolva as vendas que aguardam confirmação antes de desistir.');
    p.stage='withdrawn';p.withdrawn=now;return;
  }
  if(op==='acceptCounter'||op==='rejectCounter'){
    requireRule(p.stage==='counter'&&active(p,now),'Contraproposta indisponível.');
    p.stage=op==='acceptCounter'?'approved':'declined';if(p.stage==='approved')p.expires=now+p.days*day;return;
  }
  const uniqueContact=(contact,except='')=>requireRule(!s.deals.some(d=>d.ad===p.ad&&d.buyers.some(b=>b.id!==except&&b.contact.toLowerCase()===contact.toLowerCase())),'Este contato já foi apresentado para este anúncio.');
  if(op==='buyer'){
    requireRule(p.stage==='approved'&&active(p,now),'A parceria precisa estar autorizada e vigente.');
    const name=textField(input.name,'o comprador'),contact=textField(input.contact,'o contato',240);uniqueContact(contact);
    p.buyers.push({id:makeId(),name,contact,introduced:now,sale:0,commission:0,paid:false});return;
  }
  const b=p.buyers.find(b=>b.id===input.buyer);requireRule(b,'Comprador indisponível.');
  if(op==='editBuyer'){
    requireRule(!b.sale,'Depois da venda registrada, o comprador não muda.');
    const name=textField(input.name,'o comprador'),contact=textField(input.contact,'o contato',240);uniqueContact(contact,b.id);
    b.name=name;b.contact=contact;return;
  }
  if(op==='sale'){
    requireRule(p.stage==='approved'&&active(p,now)&&!b.sale,'Venda indisponível ou já registrada.');
    b.sale=integer(input.sale,1,999999999999,'o valor de venda');b.commission=share(b.sale,p.rate);b.sold=now;return;
  }
  if(op==='editSale'){
    requireRule(b.sale&&!b.confirmed,'Só dá para corrigir uma venda que ainda não foi confirmada.');
    b.sale=integer(input.sale,1,999999999999,'o valor de venda');b.commission=share(b.sale,p.rate);b.disputed=null;b.edited=now;return;
  }
  if(op==='cancelSale'){
    requireRule(b.sale&&!b.confirmed,'Venda confirmada não pode ser desfeita por aqui.');
    b.sale=0;b.commission=0;b.disputed=null;delete b.sold;return;
  }
  if(op==='paid'){requireRule(b.confirmed&&!b.paid,'O responsável precisa confirmar a venda antes.');b.receipt=textField(input.reference,'a referência do recebimento');b.paid=true;b.received=now;return}
  throw Error('Ação indisponível.');
}
export {first,apply,sellerView,invitation,feesDue,fee,saleStage,TAXA_TRATO_BPS};
