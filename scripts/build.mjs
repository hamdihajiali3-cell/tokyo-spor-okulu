import {mkdir,cp,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});await mkdir('dist',{recursive:true});
for(const p of ['index.html','voice-test.html','admin.html','kvkk.html','tokyo-logo.webp','tokyo-hero.webp','assets','.nojekyll','_headers'])await cp(p,'dist/'+p,{recursive:true});
console.log('Tokyo web assets ready');
