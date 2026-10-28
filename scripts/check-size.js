// Checks the production build in dist/ against the size budgets.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { checkBudgets, measure, toMB } from './budgets.js';

const DIST = 'dist';

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [{ name: path, bytes: statSync(path).size }];
  });
}

if (!existsSync(DIST)) {
  console.error('No dist/ folder. Run npm run build first.');
  process.exit(1);
}

const files = listFiles(DIST);
const { glbBytes, totalBytes } = measure(files);

console.log(`GLB total: ${toMB(glbBytes)}`);
console.log(`Total:     ${toMB(totalBytes)}`);

const { ok, errors } = checkBudgets(files);
for (const error of errors) console.error(`✗ ${error}`);
if (!ok) process.exit(1);
console.log('✓ Within budget');
