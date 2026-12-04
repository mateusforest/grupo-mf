import {first,apply,sellerView,invitation} from './trato-core.mjs';
export async function serve(req,store,uid,html,viewer=''){
  const u=new URL(req.url),path=u.pathname.slice('/trato'.length)||'/';
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
  const json=(body,status=200)=>Response.json(body,{status,headers});
  const guest=path.match(/^\/api\/convite\/([a-f0-9-]{72})$/)?.[1];
  if((path==='/'||/^\/convite\/[a-f0-9-]{72}$/.test(path))&&req.method==='GET')return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
  if(!guest&&path!=='/api/painel')return json({error:'Rota indisponível.'},404);
  if(!uid&&!guest)return json({error:'Entre na sua conta.'},401);
  if(req.method!=='GET'&&req.method!=='POST')return json({error:'Método inválido.'},405);
  let input;
  if(req.method==='POST'){
    if(req.headers.get('origin')!==u.origin||!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'Origem inválida.'},403);
    const raw=await req.text();if(raw.length>8000)return json({error:'Formulário muito longo.'},413);
    try{input=JSON.parse(raw);if(!input||typeof input.action!=='string')throw Error()}catch{return json({error:'Dados inválidos.'},400)}
  }
  for(let i=0;i<5;i++){
    const object=await store.get('trato/v1'),s=object?await object.json():first();
    if(input){
      try{apply(s,uid,input,Date.now(),guest,viewer)}catch(error){return json({error:error.message},400)}
      const saved=await store.put('trato/v1',JSON.stringify(s),{onlyIf:object?{etagMatches:object.etag}:{etagDoesNotMatch:'*'}});
      if(!saved)continue;
    }
    if(guest){const v=invitation(s,guest,Date.now(),viewer);return v?json(v):json({error:'Convite indisponível.'},404)}
    return json(sellerView(s,uid,Date.now()));
  }return json({error:'O catálogo foi atualizado. Tente novamente.'},409);
}
