import {mkdir,cp,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});await mkdir('dist',{recursive:true});
for(const p of ['index.html','voice-test.html','admin.html','kvkk.html','tokyo-logo.webp','tokyo-hero.webp','assets','.nojekyll','_headers'])await cp(p,'dist/'+p,{recursive:true});
const {build}=await import('esbuild');
await build({stdin:{contents:"export * from 'livekit-client';",resolveDir:process.cwd(),sourcefile:'livekit-browser.js'},bundle:true,platform:'browser',format:'iife',globalName:'LivekitClient',minify:true,outfile:'dist/assets/js/livekit-client.umd.min.js'});
console.log('Tokyo web assets ready');
