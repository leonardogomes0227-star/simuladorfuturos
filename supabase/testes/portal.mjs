// Portão (como o do Supabase), site com PROJETO preenchido, Meta e IA de mentira.
import http from 'node:http'; import { readFileSync } from 'node:fs'; import path from 'node:path';
const RAIZ=new URL('../../recupera/',import.meta.url).pathname; const ANON=process.env.ANON;
const alvo={'/auth/v1':['127.0.0.1',9999,''],'/rest/v1':['127.0.0.1',3000,''],'/functions/v1/recupera':['127.0.0.1',8000,'/recupera']};
http.createServer((q,r)=>{ const p=Object.keys(alvo).find(k=>q.url.startsWith(k));
 if(p){ if(q.method==='OPTIONS'){r.writeHead(200,{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'});return r.end();}
  const [h,port,pre]=alvo[p]; const hd={...q.headers}; if(!hd.authorization&&hd.apikey) hd.authorization='Bearer '+hd.apikey;
  const s=http.request({host:h,port,method:q.method,path:pre+q.url.slice(p.length),headers:hd},x=>{r.writeHead(x.statusCode,x.headers);x.pipe(r)}); s.on('error',()=>{r.writeHead(502);r.end('{}')}); return q.pipe(s); }
 let f=q.url.split(/[?#]/)[0]; if(f==='/')f='/index.html'; try{ let b=readFileSync(path.join(RAIZ,path.normalize(f))); if(f==='/js/site.js') b=String(b).replace(/\{url:"",chave:""\}/,JSON.stringify({url:'http://localhost:5000',chave:ANON})); r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'}[path.extname(f)]||'application/octet-stream'}); r.end(b);}catch{r.writeHead(404);r.end()}
}).listen(5000);
const est={n:0,modo:'ok',enviados:[],modelos:{}};
http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{const j=(o,s=200)=>{r.writeHead(s,{'content-type':'application/json'});r.end(JSON.stringify(o))}; const c=b?JSON.parse(b):null; const u=q.url;
 if(u==='/_est') return j(est); if(u==='/_zerar'){Object.assign(est,{n:0,modo:'ok',enviados:[],modelos:{},ias:0});return j({})} if(u.startsWith('/_modo/')){est.modo=u.slice(7);return j({})}
 if(u.startsWith('/_aprovar')){for(const k in est.modelos)est.modelos[k].status='APPROVED';return j({})}
 if(u.startsWith('/v1/messages')){est.ia=c; const t=JSON.stringify(c.messages); est.ias=(est.ias||0)+1; if(est.modo==='ia500')return j({type:'error',error:{type:'invalid_request_error',message:'x'}},400);
  const o=/embrulha|presente/.test(t.split('ltima mensagem')[1])?{intencao:'preco',produto:0,pergunta:null}:{intencao:'preco',produto:null,pergunta:null};
  if(/qual o preço do vestido/i.test(t.split('ltima mensagem')[1]))o.produto=0; if(/vou querer/.test(t.split('ltima mensagem')[1]))o.intencao='fechar';
  return j({id:'m',type:'message',role:'assistant',model:c.model,stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify(o)}],usage:{input_tokens:1,output_tokens:1}})}
 if(est.modo==='token')return j({error:{message:'token',code:190}},401);
 if(u.includes('/phone_numbers'))return j({data:[{id:'111111',display_phone_number:'+55 67 90000-0000'}]});
 if(u.includes('subscribed_apps'))return j({success:true}); if(u.includes('/me?'))return j({user_id:'222222',username:'lojateste'});
 if(u.includes('message_templates')){ if(c){est.modelos[c.name]={name:c.name,status:'PENDING',c};return j({id:'1',status:'PENDING'})} return j({data:Object.values(est.modelos)})}
 if(u.startsWith('/refresh_access_token'))return j({access_token:'n'.repeat(30),expires_in:5184000}); if(u.includes('fields=name,username'))return j({name:'Bia Souza',username:'biasouza'});
 if(est.modo==='500')return j({error:{message:'x',code:2}},500);
 if(est.modo==='recusa')return j({error:{message:'x',code:131026}},400);
 est.enviados.push({u,c}); const id='ext'+(++est.n);
 if(u.includes('/replies'))return j({id}); if(u.includes('/events'))return j({events_received:1});
 return j(u.startsWith('/v27.0/222222')?{message_id:id}:{messages:[{id}]});
})}).listen(5001);
