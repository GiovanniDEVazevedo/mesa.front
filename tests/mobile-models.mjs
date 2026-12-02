import fs from 'node:fs';
import ts from 'typescript';
import assert from 'node:assert/strict';

const moduleFrom = file => import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText).toString('base64'));
const { viewsFor, mobileViewsFor, canNavigate } = await moduleFrom('src/navigation-model.ts');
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
console.log('\n' + count + ' cenários de navegação mobile aprovados.');
