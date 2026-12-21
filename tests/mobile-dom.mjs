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
  window.HTMLElement.prototype.scrollIntoView = () => {};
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
  const data = stateFixture(), posts = [], writes = [], options = {mode:'success'};
  const inventory={categories:[{id:'grocery',name:'Mercearia',icon:'wheat',normalized_name:'mercearia'}],items:[{id:'rice',name:'Arroz',normalized_name:'arroz',category_id:'grocery',unit:'kg',quantity_milli:10000,minimum_milli:2000,value_cents:5000,version:1},{id:'salt',name:'Sal',normalized_name:'sal',category_id:'grocery',unit:'kg',quantity_milli:0,minimum_milli:1000,value_cents:0,version:1}],presets:[],movements:[],documents:[],serverTime:Date.now()};
  setup(data);
  globalThis.fetch = async (url, init = {}) => {
    if(init.method==='POST')writes.push({url,body:JSON.parse(init.body)});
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
    } else if(url==='/api/inventory') {
      if(init.method==='POST')throw new Error('O teste não deve movimentar estoque.');
      body=inventory;
    } else if(url==='/api/day-closing') {
      if(init.method==='POST')throw new Error('O teste não deve finalizar o expediente.');
      body={context:{day:{id:'test-day',label:'2026-12-02',sequence:1,opened_at:Date.now()-3600000,closed_at:null,status:'open',opened_by:'staff-test',closed_by:null},revision:1,now:Date.now(),state:data,items:inventory.items,movements:[],categories:inventory.categories,staff:[{id:'staff-test',name:'Equipe teste'}]},history:[],report:null,previousNotes:''};
    }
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
  return {data,inventory,posts,writes,options,button,click,input,select,close};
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


async function openManagement(a, name) {
  await a.click(a.button('Mais',document.querySelector('.mobile-nav')));
  await a.click(a.button(name,document.querySelector('.management-links')));
}
async function openClosing(a) {
  await openManagement(a,'Admin');
  await a.click(a.button('Finalizar dia',document.querySelector('.management-intro')));
}
const consumedOrder=status=>({id:'o-closing',number:1,account_id:'a1',status,notes:'',created_at:Date.now()-1000,updated_at:Date.now(),version:1,items:[{id:1,product_id:'p1',name:'Filé de frango',quantity:1,price:2500}]});

await check('Estoque móvel mostra saldo e ações nomeadas; entrada e predefinição abrem conferência sem mudar saldo',async()=>{
  const a=await app('admin');await openManagement(a,'Estoque');
  assert.equal(document.querySelectorAll('.stock-mobile-card').length,2);
  assert.equal(document.querySelector('.stock-table'),null);
  assert.match(document.querySelector('[aria-label="Estoque de Arroz"] .stock-mobile-balance').textContent,/10 kg/);
  assert.equal(document.querySelector('[aria-label="Registrar baixa de Sal"]').disabled,true);
  await a.click(document.querySelector('[aria-label="Adicionar estoque de Arroz"]'));
  assert.ok(document.querySelector('[role="dialog"]'));
  assert.equal(document.querySelector('[role="dialog"] select').value,'rice');
  await a.click(document.querySelector('[role="dialog"] [aria-label="Fechar"]'));
  await a.click(document.querySelector('[aria-label="Criar predefinição de Arroz"]'));
  assert.ok(document.querySelector('[role="dialog"]'));
  assert.equal(a.inventory.items[0].quantity_milli,10000);
  assert.equal(a.writes.length,0);await a.close();
});

await check('Fechamento não avança com pedido pendente nem resolve entrega automaticamente',async()=>{
  const a=await app('admin',390,data=>{data.orders=[consumedOrder('pending')];});
  await openClosing(a);
  assert.equal(a.button('Continuar para o caixa').disabled,true);
  assert.equal(a.button('Revisão',document.querySelector('.closing-step-navigation')).disabled,true);
  assert.match(document.querySelector('.closing-step-help').textContent,/pendentes/);
  assert.equal(a.data.orders[0].status,'pending');assert.equal(a.writes.length,0);
  await a.close();
});

await check('Fechamento preserva dados entre etapas e exige explicar diferença antes da confirmação final',async()=>{
  const a=await app('admin',390,data=>{data.orders=[consumedOrder('delivered')];});
  await openClosing(a);
  assert.equal(a.button('Continuar para o caixa').disabled,true);
  await a.select(document.querySelector('.closing-account select'),'Pix');
  await a.click(a.button('Continuar para o caixa'));
  assert.equal(document.querySelector('.closing-account-card').hidden,true);
  const field=text=>Array.from(document.querySelectorAll('label.field')).find(l=>l.textContent.includes(text));
  await a.input(field('Dinheiro contado no fim').querySelector('input'),'1,00');
  assert.equal(a.button('Continuar para revisão').disabled,true);
  await a.input(field('Observações do caixa').querySelector('textarea'),'Diferença conferida no caixa');
  await a.click(a.button('Continuar para revisão'));
  await a.input(document.querySelector('[aria-label="Anotações para o próximo dia"]'),'Conferir a compra de arroz');
  const finalize=()=>a.button('Finalizar dia',document.querySelector('.closing-confirm-bar'));
  assert.equal(finalize().disabled,true);
  await a.click(document.querySelector('.closing-confirm-bar input'));
  assert.equal(finalize().disabled,false);
  await a.click(a.button('Voltar',document.querySelector('.closing-step-actions')));
  assert.equal(field('Dinheiro contado no fim').querySelector('input').value,'1,00');
  assert.equal(field('Observações do caixa').querySelector('textarea').value,'Diferença conferida no caixa');
  await a.click(a.button('Continuar para revisão'));
  assert.equal(document.querySelector('[aria-label="Anotações para o próximo dia"]').value,'Conferir a compra de arroz');
  await a.click(finalize());
  assert.ok(document.querySelector('[role="dialog"][aria-label="Encerrar este expediente?"]'));
  assert.equal(a.writes.length,0);await a.close();
});

await check('Monitor mantém tabela de estoque e fechamento completo sem passos ocultos',async()=>{
  const a=await app('admin',1440);
  const desktopNav=document.querySelector('.sidebar nav');
  await a.click(a.button('Estoque',desktopNav));
  assert.ok(document.querySelector('.stock-table'));
  assert.equal(document.querySelector('.stock-mobile-list'),null);
  await a.click(a.button('Admin',desktopNav));
  await a.click(a.button('Finalizar dia',document.querySelector('.management-intro')));
  assert.equal(document.querySelector('.closing-step-navigation'),null);
  assert.equal(document.querySelector('.closing-account-card').hidden,false);
  assert.equal(document.querySelector('.closing-confirm-bar').hidden,false);
  await a.close();
});

initialDom.window.close();
await check('Celular junta duas comandas, aplica cupom e registra cada forma pelo valor certo',async()=>{
  const a=await app('waiter',390,state=>{
    state.coupons=[{code:'TESTE10',kind:'percent',value:10}];
    state.orders=state.accounts.map((account,i)=>({id:'o'+i,number:i+1,account_id:account.id,status:'delivered',notes:'',items:[{id:i,product_id:'p1',name:'Teste',price:5000,quantity:1}]}));
  });
  await a.click(document.querySelector('[aria-label="Detalhes da mesa 01"]'));
  await a.click(document.querySelector('[role="dialog"] .seat-person'));
  await a.click(a.button('Fechar comanda'));
  const dialog=document.querySelector('[role="dialog"]');
  const field=text=>[...dialog.querySelectorAll('label')].find(l=>l.textContent.startsWith(text)).querySelector('input,select');
  await a.click(dialog.querySelectorAll('input[type="checkbox"]')[1]);
  await a.input(field('Cupom'),'TESTE10');
  await a.select(field('Como cobrar'),'two');
  await a.input(field('Primeira pessoa'),'40,00');
  await a.select(field('Pessoa 1'),'Dinheiro');
  assert.ok(field('Pessoa 2').parentElement.textContent.includes('50,00'));
  await a.click(a.button('Confirmar recebimento',dialog));
  assert.deepEqual(a.posts.at(-1).tenders,[{method:'Dinheiro',cents:4000},{method:'Pix',cents:5000}]);
  assert.deepEqual(a.posts.at(-1).accounts,['a1','a2']);
  await a.close();
});
await check('Via térmica exige assinatura conferida e mantém impressão separada de recebimento',async()=>{
  const a=await app('admin',390,state=>{
    state.orders=[{id:'op',number:1,account_id:'a1',status:'delivered',notes:'',items:[{id:1,name:'Almoço',price:2500,quantity:1}]}];
  });
  await a.click(document.querySelector('[aria-label="Detalhes da mesa 01"]'));
  await a.click(document.querySelector('[role="dialog"] .seat-person'));
  await a.click(a.button('Fechar comanda'));
  const dialog=document.querySelector('[role="dialog"]');
  const field=text=>[...dialog.querySelectorAll('label')].find(l=>l.textContent.startsWith(text)).querySelector('input,select');
  await a.select(field('Como cobrar'),'credit');
  await a.input(field('Cliente ou empresa'),'Pessoa de teste');
  const signed=field('Conferi a assinatura'),save=a.button('Registrar conta a receber',dialog);
  assert.ok(signed.disabled&&save.disabled);
  window.open=()=>null;
  await a.click(a.button('Imprimir via',dialog));
  assert.ok(signed.disabled&&save.disabled);
  const paper=document.implementation.createHTMLDocument();
  window.open=()=>({document:paper,focus(){},print(){}});
  await a.click(a.button('Imprimir via',dialog));
  assert.match(paper.body.textContent,/Assinatura do cliente/);assert.match(paper.body.textContent,/Almoço/);
  assert.ok(save.disabled);assert.equal(a.writes.length,0);
  await a.click(signed);
  await a.input(field('Cliente ou empresa'),'Outro cliente');
  assert.ok(save.disabled&&signed.disabled);
  await a.click(a.button('Imprimir via',dialog));await a.click(signed);await a.click(save);
  const body=a.posts.at(-1);
  assert.equal(body.action,'defer-credit');assert.equal(body.signed,true);assert.equal(body.amount,2500);
  assert.ok(paper.body.textContent.includes(body.proof));assert.equal(body.strokes,undefined);
  await a.close();
});
console.log('\n'+count+' cenários funcionais em DOM simulado aprovados (sem validação visual).');
