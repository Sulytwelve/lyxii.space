import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const srcRoot = path.resolve(import.meta.dirname, '..', 'src');

registerHooks({
  resolve(specifier, context, nextResolve) {
    let target = specifier;
    if (specifier.startsWith('@/')) {
      target = pathToFileURL(path.join(srcRoot, specifier.slice(2))).href;
    } else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      target = pathToFileURL(path.resolve(parentDir, specifier)).href;
    }

    if (target.startsWith('file://')) {
      const fsPath = fileURLToPath(target);
      for (const ext of ['', '.ts', '.tsx', '.js', '.mjs']) {
        if (existsSync(fsPath + ext)) {
          return nextResolve(pathToFileURL(fsPath + ext).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
