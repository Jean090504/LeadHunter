import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve('src/generated/client');
const destination = resolve('dist/generated/client');

if (!existsSync(source)) {
  throw new Error('Cliente Prisma ausente. Execute db:generate antes do build.');
}

mkdirSync(resolve('dist/generated'), { recursive: true });
cpSync(source, destination, { recursive: true, force: true });
