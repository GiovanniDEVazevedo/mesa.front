import assert from 'node:assert/strict';
import {readCompanionDraft} from '../src/assistant-handoff.ts';
assert.equal(readCompanionDraft('#mesa-draft='+encodeURIComponent('Pausar Filé de frango')),'Pausar Filé de frango');
assert.equal(readCompanionDraft('#anything'),null);
assert.equal(readCompanionDraft('#mesa-draft=%ZZ'),null);
assert.equal(readCompanionDraft('#mesa-draft='+encodeURIComponent('a\nb')),null);
assert.equal(readCompanionDraft('#mesa-draft='+'a'.repeat(301)),null);
assert.equal(readCompanionDraft('#mesa-draft=%20'),null);
console.log('6 testes de rascunho aprovados');
