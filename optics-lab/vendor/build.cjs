// Dependency updates only. Normal offline Python builds use the checked-in bundle.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
process.chdir(__dirname);
require('esbuild').buildSync({entryPoints:['entry.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',minify:true,legalComments:'inline',outfile:'three-runtime.js'});
fs.copyFileSync('node_modules/three/LICENSE','THREE-LICENSE.txt');
const inputs=['entry.js','build.cjs','package.json','package-lock.json','THREE-LICENSE.txt','three-runtime.js'];
fs.writeFileSync('manifest.json',JSON.stringify({three:'0.180.0',esbuild:'0.25.11',source:'https://www.npmjs.com/package/three/v/0.180.0',inputs:Object.fromEntries(inputs.map(p=>[p,crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')]))},null,2));
