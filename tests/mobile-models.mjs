import fs from 'node:fs';
import ts from 'typescript';
import assert from 'node:assert/strict';

const moduleFrom = file => import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText).toString('base64'));
const { viewsFor, mobileViewsFor, canNavigate } = await moduleFrom('src/navigation-model.ts');
const { catalogProducts, needsDraftTransfer, canSubmitOrder, writeIsUnconfirmed, pickupCount, isRestaurantState } = await moduleFrom('src/order-model.ts');
const { closingStepIssue, canVisitClosingStep } = await moduleFrom('src/closing-steps.ts');
let count = 0;
function check(name, test) { test(); count++; console.log('PASS ' + name); }

check('Garçom mantém os quatro destinos do atendimento e não acessa gestão', () => {
  assert.deepEqual(mobileViewsFor('waiter'), ['salon', 'service', 'accounts', 'menu']);
  for (const view of ['queue', 'stock', 'admin', 'reports', 'access', 'more']) assert.equal(canNavigate('waiter', view), false);
});
check('Cozinha tem somente a fila e não recebe áreas de atendimento ou gestão', () => {
  assert.deepEqual(viewsFor('kitchen'), ['queue']);
  for (const view of ['salon', 'service', 'accounts', 'menu', 'stock', 'admin', 'reports', 'access', 'more']) assert.equal(canNavigate('kitchen', view), false);
});
check('Administrador tem uma barra de quatro destinos e alcança todas as áreas pela gestão', () => {
  assert.deepEqual(mobileViewsFor('admin'), ['salon', 'service', 'accounts', 'more']);
  for (const view of ['salon', 'service', 'queue', 'accounts', 'menu', 'stock', 'admin', 'reports', 'access', 'more']) assert.equal(canNavigate('admin', view), true);
});
check('Perfis inválidos são recusados e a lista devolvida não altera as permissões seguintes', () => {
  for (const role of ['invalid', 'toString', '__proto__']) {
    assert.deepEqual(viewsFor(role), []);
    assert.equal(canNavigate(role, 'admin'), false);
  }
  const first = viewsFor('waiter'); first.push('admin');
  assert.equal(canNavigate('waiter', 'admin'), false);
});
check('Busca combina categoria, nome e descrição sem exigir acentos ou maiúsculas', () => {
  const products = [{id:'p1',name:'Filé de frango',description:'Grelhado com limão',category:'Principais',available:1}, {id:'p2',name:'Suco de limão',description:'Natural',category:'Bebidas',available:1}];
  assert.deepEqual(catalogProducts(products, 'Principais', '  FILE '), [products[0]]);
  assert.deepEqual(catalogProducts(products, 'Todos', 'LIMAO'), products);
  assert.deepEqual(catalogProducts(products, 'Bebidas', 'frango'), []);
  assert.deepEqual(products.map(p=>p.id), ['p1', 'p2']);
});
check('Trocar a comanda com itens ou observações pede confirmação; manter a atual não pede', () => {
  assert.equal(needsDraftTransfer('a1','a2',1,''), true);
  assert.equal(needsDraftTransfer('a1','a2',0,'Sem cebola'), true);
  assert.equal(needsDraftTransfer('a1','a1',2,'Sem cebola'), false);
  assert.equal(needsDraftTransfer('a1','a2',0,'  '), false);
});
check('Pedido não pode ser enviado para comanda encerrada, vazia ou durante troca pendente', () => {
  const accounts = [{id:'a1',status:'open'},{id:'a2',status:'paid'}];
  assert.equal(canSubmitOrder(accounts,'a1',1,false), true);
  assert.equal(canSubmitOrder(accounts,'a2',1,false), false);
  assert.equal(canSubmitOrder(accounts,'a1',0,false), false);
  assert.equal(canSubmitOrder(accounts,'a1',1,true), false);
  assert.equal(canSubmitOrder(accounts,'missing',1,false), false);
});
check('Falha de rede, 5xx e resposta 2xx inválida mantêm o envio como não confirmado', () => {
  for (const status of [undefined,200,204,302,500,502,503]) assert.equal(writeIsUnconfirmed(status),true);
  for (const status of [400,401,403,409,422]) assert.equal(writeIsUnconfirmed(status),false);
});
check('Resposta sem dados válidos não substitui o estado do restaurante', () => {
  const empty = {tables:[],products:[],accounts:[],orders:[],calls:[],audit:[],serverTime:1000};
  assert.equal(isRestaurantState(empty),true);
  for (const value of [null,{}, {error:'Indisponível'}, {...empty,serverTime:'1000'}, {...empty,orders:null}]) assert.equal(isRestaurantState(value),false);
});
check('Resumo de retirada inclui os pedidos da fila sem exigir marcar preparo ou pronto', () => {
  const orders = ['pending','preparing','ready','collected','delivered','canceled'].map(status=>({status}));
  assert.equal(pickupCount(orders),3);
});
const closingOk = {unresolved:0,unassigned:0,openingValid:true,countedValid:true,adjustmentsValid:true,expectedNonnegative:true,differenceExplained:true};
check('Fechamento exige resolver pedidos e conferir recebimentos antes de avançar', () => {
  assert.match(closingStepIssue(0,{...closingOk,unresolved:1}),/pendentes/);
  assert.match(closingStepIssue(0,{...closingOk,unassigned:1}),/recebimento/);
  assert.equal(closingStepIssue(0,closingOk),'');
});
check('Caixa incompleto, saídas incoerentes e diferença sem motivo impedem a revisão', () => {
  for (const key of ['openingValid','countedValid','adjustmentsValid','expectedNonnegative','differenceExplained']) assert.notEqual(closingStepIssue(1,{...closingOk,[key]:false}),'',key);
  assert.equal(closingStepIssue(1,closingOk),'');
});
check('Etapas não podem ser puladas com pendências e permitem voltar para corrigir', () => {
  assert.equal(canVisitClosingStep(2,0,['Pendência','']),false);
  assert.equal(canVisitClosingStep(2,1,['','Falta contagem']),false);
  assert.equal(canVisitClosingStep(1,0,['','Falta contagem']),true);
  assert.equal(canVisitClosingStep(0,2,['Pendência','']),true);
  assert.equal(canVisitClosingStep(2,0,['','']),true);
  for(const next of [-1,3,NaN])assert.equal(canVisitClosingStep(next,0,['','']),false);
  assert.equal(canVisitClosingStep(2,0,[]),false);
});
console.log('\n' + count + ' cenários de navegação, pedidos e fechamento aprovados.');
