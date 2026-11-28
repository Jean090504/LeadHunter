import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const spec = JSON.parse(readFileSync(new URL('../docs/api/auth.openapi.json', import.meta.url), 'utf8'));
const source = readFileSync(new URL('../services/api-gateway/src/gateway.controller.ts', import.meta.url), 'utf8');
const implemented = [...source.matchAll(/@(Get|Post)\('(?<path>auth[^']*)'\)/g)]
  .map((match) => `${match[1].toLowerCase()} /${match.groups.path.replace(/:([A-Za-z]+)/g, '{$1}')}`)
  .sort();
const documented = Object.entries(spec.paths)
  .flatMap(([path, operations]) => Object.keys(operations).map((method) => `${method} ${path}`))
  .sort();

assert.equal(spec.openapi, '3.1.0');
assert.deepEqual(documented, implemented, 'As rotas de autenticação no gateway e no OpenAPI divergem');

function assertReferences(value) {
  if (Array.isArray(value)) {
    value.forEach(assertReferences);
    return;
  }
  if (!value || typeof value !== 'object') return;
  if ('$ref' in value) {
    assert.match(value.$ref, /^#\//);
    const target = value.$ref.slice(2).split('/').reduce((part, key) => part?.[key], spec);
    assert.ok(target, `Referência OpenAPI ausente: ${value.$ref}`);
  }
  Object.values(value).forEach(assertReferences);
}

assertReferences(spec);
console.log(`${documented.length} rotas de autenticação e referências OpenAPI conferidas`);
