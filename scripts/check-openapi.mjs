import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../services/api-gateway/src/gateway.controller.ts', import.meta.url), 'utf8');
const implemented = [...source.matchAll(/@(Get|Post|Delete)\('(?<path>(?:auth|organizations)[^']*)'\)/g)]
  .map((match) => `${match[1].toLowerCase()} /${match.groups.path.replace(/:([A-Za-z]+)/g, '{$1}')}`)
  .sort();
const specs = ['auth', 'organizations', 'crm', 'digital'].map((name) => JSON.parse(readFileSync(new URL(`../docs/api/${name}.openapi.json`, import.meta.url), 'utf8')));
const documented = specs.flatMap((spec) => Object.entries(spec.paths)
  .flatMap(([path, operations]) => Object.keys(operations).map((method) => `${method} ${path}`))).sort();

assert.deepEqual(documented, implemented, 'As rotas do gateway e os contratos OpenAPI divergem');

function assertReferences(value, spec) {
  if (Array.isArray(value)) {
    value.forEach((item) => assertReferences(item, spec));
    return;
  }
  if (!value || typeof value !== 'object') return;
  if ('$ref' in value) {
    assert.match(value.$ref, /^#\//);
    const target = value.$ref.slice(2).split('/').reduce((part, key) => part?.[key], spec);
    assert.ok(target, `Referência OpenAPI ausente: ${value.$ref}`);
  }
  Object.values(value).forEach((item) => assertReferences(item, spec));
}

for (const spec of specs) {
  assert.equal(spec.openapi, '3.1.0');
  assertReferences(spec, spec);
}
console.log(`${documented.length} rotas do gateway e referências OpenAPI conferidas`);
