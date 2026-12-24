import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanRoot } from '../skills/tidying/scripts/root-sweep.mjs';

function makeTmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'hybrid-forge-sweep-'));
}

test('clean TypeScript project produces zero issues and scanner mutates nothing', () => {
  const dir = makeTmp();
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"demo","scripts":{"test":"vitest"}}');
    fs.writeFileSync(path.join(dir, 'tsconfig.json'), '{}');
    fs.writeFileSync(path.join(dir, 'README.md'), '# demo');
    fs.writeFileSync(path.join(dir, '.env.example'), 'API_KEY=');
    fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n.env\n.env.*\n!.env.example\n.forge/tmp/\n');
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src/index.ts'), 'export const x = 1;');
    fs.mkdirSync(path.join(dir, 'node_modules'));

    const before = fs.readdirSync(dir).sort();
    const report = scanRoot(dir);
    assert.deepEqual(report.issues, [], JSON.stringify(report.issues));
    assert.deepEqual(fs.readdirSync(dir).sort(), before, 'scanner modified root entries');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('messy root flags stray docs, debug scripts, backup files, and unignored secrets', () => {
  const dir = makeTmp();
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"messy"}');
    fs.writeFileSync(path.join(dir, 'SUMMARY-FINAL.md'), 'done');
    fs.writeFileSync(path.join(dir, 'debug-auth.ts'), 'console.log(1)');
    fs.writeFileSync(path.join(dir, '.env'), 'SECRET=real');
    fs.mkdirSync(path.join(dir, 'src'));
    fs.writeFileSync(path.join(dir, 'src/auth_v2.ts'), 'x');
    // Intentionally incomplete .gitignore (missing .env and .forge/tmp)
    fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n');

    const report = scanRoot(dir);
    const codes = new Set(report.issues.map((i) => i.code));
    assert.ok(codes.has('root-stray-doc'), 'stray doc not flagged');
    assert.ok(codes.has('root-scratch-script'), 'root debug script not flagged');
    assert.ok(codes.has('backup-filename'), 'backup filename not flagged');
    assert.ok(codes.has('gitignore-missing-env'), 'missing env ignore not flagged');
    assert.ok(codes.has('secret-unignored'), 'unignored .env not flagged');
    assert.ok(!codes.has('secret-tracked'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('standard Next.js / Vercel / shadcn root files are never flagged', () => {
  const dir = makeTmp();
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"next-app"}');
    fs.writeFileSync(path.join(dir, 'vercel.json'), '{}');
    fs.writeFileSync(path.join(dir, 'components.json'), '{}');
    fs.writeFileSync(path.join(dir, 'next-env.d.ts'), '');
    fs.writeFileSync(path.join(dir, 'middleware.ts'), '');
    fs.writeFileSync(path.join(dir, 'tsconfig.json'), '{}');
    fs.writeFileSync(path.join(dir, '.gitignore'), 'node_modules/\n.env*\n.forge/tmp/\n');
    fs.mkdirSync(path.join(dir, 'app'));
    const report = scanRoot(dir);
    assert.deepEqual(report.issues, [], JSON.stringify(report.issues));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('package.json test scripts prevent false positives on referenced root test scripts', () => {
  const dir = makeTmp();
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), '{"scripts":{"test:setup":"tsx test-setup.ts"}}');
    fs.writeFileSync(path.join(dir, 'test-setup.ts'), 'export {};');
    fs.writeFileSync(path.join(dir, '.gitignore'), '.env\n.forge/tmp/\n');
    const report = scanRoot(dir);
    assert.ok(!report.issues.some((i) => i.item === 'test-setup.ts'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
