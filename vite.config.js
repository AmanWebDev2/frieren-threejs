import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig({
  build:{rollupOptions:{input:{
    woodland:fileURLToPath(new URL('./index.html',import.meta.url)),
    mountains:fileURLToPath(new URL('./mountains.html',import.meta.url))
  }}}
});
