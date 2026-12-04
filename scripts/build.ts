import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** dist/: JavaScript and declarations from src/ (tsc), and the stylesheet beside them. What an app installs. */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
rmSync(path.join(root, 'dist'), { recursive: true, force: true });
execFileSync(process.execPath, [path.join(root, 'node_modules', 'typescript', 'bin', 'tsc'), '-p', path.join(root, 'tsconfig.json'), '--noEmit', 'false'], { stdio: 'inherit' });
mkdirSync(path.join(root, 'dist'), { recursive: true });
copyFileSync(path.join(root, 'src', 'style.css'), path.join(root, 'dist', 'style.css'));
console.log('Built dist/');
