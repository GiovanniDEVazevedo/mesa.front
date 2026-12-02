// Testes funcionais em DOM simulado. Não medem layout nem usam APIs reais.
// Requer jsdom disponível; aceita o caminho do módulo como primeiro argumento.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import ts from 'typescript';

const { JSDOM } = await import(process.argv[2] ? pathToFileURL(path.resolve(process.argv[2])).href : 'jsdom');
const build = path.resolve('node_modules/.mesa-dom-tests');
fs.mkdirSync(build, { recursive: true });
fs.writeFileSync(path.join(build, 'package.json'), '{"type":"module"}');
for (const file of fs.readdirSync('src').filter(f => /\.tsx?$/.test(f))) {
  let code = ts.transpileModule(fs.readFileSync('src/' + file, 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  code = code.replace(/^import ['"].*\.css['"];?\s*$/gm, '').replace(/(from\s+['"]\.\/.+?)(['"])/g, '$1.js$2');
  fs.writeFileSync(path.join(build, file.replace(/\.tsx?$/, '.js')), code);
}

const initialDom = new JSDOM('<div id="root"></div>', { url: 'http://mesa.test', pretendToBeVisual: true });
function globals(dom, width) {
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.localStorage = dom.window.localStorage;
  globalThis.HTMLElement = dom.window.HTMLElement;
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.scrollTo = () => {};
  window.matchMedia = query => ({ matches: query.includes('max-width') ? width <= 760 : width >= 1024, media: query, addEventListener() {}, removeEventListener() {} });
}
globals(initialDom, 390);
const React = await import('react');
const { createRoot } = await import('react-dom/client');
const { default: Home } = await import(pathToFileURL(path.join(build, 'page.js')).href);
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
let count = 0;

function stateFixture() {
  const now = Date.now();
  return {
    tables: [{id:'t01',label:'01',seats:8,area:'Salão'},{id:'t02',label:'02',seats:4,area:'Salão'}],
    products: [{id:'p1',name:'Filé de frango',description:'Grelhado com limão',category:'Principais',price:2500,available:1,version:1,archived:0}, {id:'p2',name:'Suco de limão',description:'Natural',category:'Bebidas',price:800,available:1,version:1,archived:0}],
    accounts: [1,2].map(i=>({id:'a'+i,table_id:'t01',seat:i,name:'Cliente teste '+i,waiter:'Equipe teste',waiter_id:'staff-test',status:'open',opened_at:now,paid_at:null,paid_total:null,payment_method:null})),
    orders: [], calls: [], audit: [], serverTime: now, staffNames:['Equipe teste'],operationStatus:'open',
  };
}

async function app(role = 'waiter', width = 390, setup = () => {}) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://mesa.test', pretendToBeVisual: true });
  globals(dom, width);
  const data = stateFixture(), posts = [], options = {mode:'success'};
  setup(data);
  globalThis.fetch = async (url, init = {}) => {
    let body;
    if (url === '/api/session') body = {status:'active',user:{id:'staff-test',userId:'test-identity',email:'test@example.invalid',name:'Equipe teste',role,owner:role==='admin'}};
    else if (url === '/api/restaurant') {
      if (init.method === 'POST') {
        const request = JSON.parse(init.body); posts.push(request);
        if (request.action === 'create-order') {
          if(options.mode==='reject') return new Response(JSON.stringify({error:'Produto indisponível'}), {status:409});
          if(options.mode==='fail') return new Response(JSON.stringify({error:'Falha simulada'}), {status:503});
          if(!data.orders.some(o=>o.id===request.id)) data.orders.push({id:request.id,number:data.orders.length+1,account_id:request.accountId,status:'pending',notes:request.notes,created_at:Date.now(),updated_at:Date.now(),version:1,items:request.items.map((line,i)=>({id:i,order_id:request.id,product_id:line.productId,name:data.products.find(p=>p.id===line.productId)?.name,price:2500,quantity:line.quantity}))});
          if(options.mode==='lost') throw new TypeError('Resposta perdida após gravação');
        }
        if(request.action==='acknowledge-call') data.calls=data.calls.filter(c=>c.id!==request.id);
        body={...data,result:{id:request.id}};
      } else body=data;
    } else if(url==='/api/kitchen') {
      if(init.method==='POST')posts.push(JSON.parse(init.body));
      body={orders:data.orders.map(o=>({...o,table_label:'01',seat:1,waiter:'Equipe teste'})),operationStatus:'open',callPending:posts.length>0,serverTime:Date.now()};
    } else if(url==='/api/inventory') body={categories:[],items:[],presets:[],movements:[],documents:[],serverTime:Date.now()};
    else throw new Error('API não prevista no teste: '+url);
    return new Response(JSON.stringify(body), {status:200,headers:{'Content-Type':'application/json'}});
  };
  const root=createRoot(document.getElementById('root'));
  await React.act(async()=>{root.render(React.createElement(Home));await tick();await tick();});
  const button=(label, scope=document)=>Array.from(scope.querySelectorAll('button')).find(b=>b.textContent.includes(label));
  const click=async el=>{assert.ok(el,'Controle encontrado');assert.equal(el.disabled,false,'Controle habilitado');await React.act(async()=>{el.click();await tick();await tick();});};
  const input=async(el,value)=>{await React.act(async()=>{const proto=el.tagName==='TEXTAREA'?window.HTMLTextAreaElement.prototype:window.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new window.Event('input',{bubbles:true}));await tick();});};
  const select=async(el,value)=>{await React.act(async()=>{el.value=value;el.dispatchEvent(new window.Event('change',{bubbles:true}));await tick();});};
  const close=async()=>{await React.act(async()=>{root.unmount();await tick();});dom.window.close();};
  return {data,posts,options,button,click,input,select,close};
}

async function check(name, run) { await run();count++;console.log('PASS '+name); }

await check('Tocar na mesa abre imediatamente as oito linhas de assento no celular',async()=>{
  const a=await app();await a.click(document.querySelector('[aria-label="Detalhes da mesa 01"]'));
  assert.ok(document.querySelector('[role="dialog"][aria-label="Mesa 01"]'));
  assert.equal(document.querySelectorAll('[role="dialog"] .seat-person').length,8);
  await a.click(document.querySelector('[role="dialog"] .seat-person'));
  assert.ok(document.querySelector('[role="dialog"][aria-label="Cliente teste 1"]'));
  await a.close();
});

await check('Navegação do administrador mantém quatro destinos e permite abrir estoque por Mais',async()=>{
  const a=await app('admin');assert.equal(document.querySelectorAll('.mobile-nav>button').length,4);
  await a.click(a.button('Mais',document.querySelector('.mobile-nav')));
  assert.ok(document.querySelector('[aria-label="Áreas de gestão"]'));
  await a.click(a.button('Estoque',document.querySelector('.management-links')));
  assert.ok(document.querySelector('.stock-panel'));await a.close();
});

await check('Pedido mantém identificação, busca sem acento e exige confirmação para trocar o cliente',async()=>{
  const a=await app();await a.click(a.button('Novo pedido'));
  const selector=document.querySelector('[aria-label="Cliente e assento do pedido"]');
  await a.select(selector,'a1');
  await a.input(document.querySelector('[aria-label="Buscar produto para o pedido"]'),'file');
  assert.equal(document.querySelectorAll('.catalog-product').length,1);
  await a.click(document.querySelector('[aria-label="Adicionar Filé de frango"]'));
  await a.input(document.querySelector('.order-cart textarea'),'Sem cebola');
  await a.select(selector,'a2');
  assert.ok(document.querySelector('.draft-transfer'));
  assert.match(document.querySelector('.order-identity').textContent,/Cliente teste 1/);
  assert.equal(document.querySelector('.send-order-action').disabled,true);
  await a.click(a.button('Vincular ao destino'));
  assert.match(document.querySelector('.order-identity').textContent,/Cliente teste 2/);
  assert.match(document.querySelector('.order-identity').textContent,/Mesa 01 · Assento 2/);
  assert.equal(document.querySelector('.order-cart textarea').value,'Sem cebola');
  await a.close();
});

await check('Reenvio após 503 preserva identificação e conteúdo; uma única gravação encerra o rascunho',async()=>{
  const a=await app();await a.click(a.button('Novo pedido'));
  await a.select(document.querySelector('[aria-label="Cliente e assento do pedido"]'),'a1');
  await a.click(document.querySelector('[aria-label="Adicionar Filé de frango"]'));
  a.options.mode='fail';await a.click(document.querySelector('.send-order-action'));
  assert.match(document.querySelector('.order-send-error').textContent,/Envio sem confirmação/);
  assert.equal(document.querySelector('[aria-label="Aumentar Filé de frango"]').disabled,true);
  const original=structuredClone(a.posts[0]);
  a.options.mode='success';await a.click(document.querySelector('.send-order-action'));
  assert.deepEqual(a.posts[1],original);
  assert.equal(a.data.orders.length,1);
  assert.equal(document.querySelector('.order-entry-dialog'),null);
  assert.equal(JSON.parse(localStorage.getItem('mesa-draft-v2:staff-test')).cart.length,0);
  await a.close();
});


await check('Rejeição explícita permite corrigir o rascunho e não o deixa pendente no armazenamento',async()=>{
  const a=await app();await a.click(a.button('Novo pedido'));
  await a.select(document.querySelector('[aria-label="Cliente e assento do pedido"]'),'a1');
  await a.click(document.querySelector('[aria-label="Adicionar Filé de frango"]'));
  a.options.mode='reject';await a.click(document.querySelector('.send-order-action'));
  assert.match(document.querySelector('.order-send-error').textContent,/Produto indisponível/);
  assert.equal(document.querySelector('[aria-label="Aumentar Filé de frango"]').disabled,false);
  assert.equal(JSON.parse(localStorage.getItem('mesa-draft-v2:staff-test')).pending,false);
  assert.equal(a.data.orders.length,0);await a.close();
});

await check('Gravação com resposta perdida é reconhecida pela consulta sem reenviar pedido',async()=>{
  const a=await app();await a.click(a.button('Novo pedido'));
  await a.select(document.querySelector('[aria-label="Cliente e assento do pedido"]'),'a1');
  await a.click(document.querySelector('[aria-label="Adicionar Filé de frango"]'));
  a.options.mode='lost';await a.click(document.querySelector('.send-order-action'));
  assert.equal(a.posts.length,1);assert.equal(a.data.orders.length,1);
  assert.equal(JSON.parse(localStorage.getItem('mesa-draft-v2:staff-test')).cart.length,0);
  assert.match(document.querySelector('.toast').textContent,/confirmado pelo servidor/);
  assert.equal(document.querySelector('.order-entry-dialog'),null);
  await a.close();
});

await check('Cozinha recebe somente a fila e o botão de chamada; não apresenta navegação redundante',async()=>{
  const a=await app('kitchen');
  assert.ok(document.querySelector('.kitchen-queue'));
  assert.equal(document.querySelector('.mobile-nav'),null);
  assert.equal(a.button('Novo pedido'),undefined);
  await a.click(a.button('Chamar garçom'));
  assert.deepEqual(a.posts,[{action:'kitchen-call'}]);await a.close();
});


await check('Cozinha mantém dois cartões no celular e quatro no monitor; leitura completa não altera pedidos',async()=>{
  for(const width of [390,1440]){
    const a=await app('kitchen',width,data=>{
      data.orders=Array.from({length:5},(_,i)=>({id:'o'+i,number:i+1,account_id:'a1',status:'pending',created_at:Date.now()+i,updated_at:Date.now(),version:1,notes:'Observação longa. '.repeat(20)+'FINAL DA OBSERVAÇÃO',items:Array.from({length:8},(_,j)=>({id:i*10+j,product_id:'p1',name:'Prato completo '+j,quantity:1,price:2500}))}));
    });
    assert.equal(document.querySelectorAll('.queue-grid>.queue-ticket').length,width<1024?2:4);
    await a.click(document.querySelector('.queue-read-button'));
    const dialog=document.querySelector('.kitchen-read-dialog');
    assert.equal(dialog.querySelectorAll('.kitchen-read-items>li').length,8);
    assert.match(dialog.textContent,/FINAL DA OBSERVAÇÃO/);
    assert.equal(dialog.querySelectorAll('button').length,1);
    assert.equal(a.posts.length,0);
    await a.close();
  }
});

await check('Pedido retirado durante a leitura é identificado sem atribuir entrega automática',async()=>{
  const a=await app('kitchen',390,data=>{data.orders=[{id:'o1',number:1,account_id:'a1',status:'pending',created_at:Date.now(),version:1,notes:'Sem cebola',items:[{name:'Prato',quantity:1}]}];});
  await a.click(document.querySelector('.queue-read-button'));
  await React.act(async()=>{a.data.orders=[];await new Promise(resolve=>setTimeout(resolve,3100));});
  assert.match(document.querySelector('.kitchen-read-dialog').textContent,/saiu da fila/);
  assert.equal(document.querySelector('.kitchen-read-dialog .kitchen-read-items'),null);
  assert.equal(a.posts.length,0);await a.close();
});

initialDom.window.close();
console.log('\n'+count+' cenários funcionais em DOM simulado aprovados (sem validação visual).');
