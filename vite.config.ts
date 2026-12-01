import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import yaml from 'js-yaml';

function yamlPlugin(): Plugin {
  return {
    name: 'ihp-yaml-loader',
    transform(_code, id) {
      const cleanId = id.split('?')[0] ?? id;
      if (!cleanId.endsWith('.yaml') && !cleanId.endsWith('.yml')) {
        return null;
      }
      const raw = readFileSync(cleanId, 'utf8');
      const parsed = yaml.load(raw);
      return {
        code: `export default ${JSON.stringify(parsed)};\n`,
        map: null,
      };
    },
  };
}

export default defineConfig({
  base: '/imperial-haskell-prep/',
  plugins: [react(), yamlPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
  },
});
