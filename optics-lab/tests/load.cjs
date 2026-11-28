const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
global.OpticsLab={data:Object.fromEntries(fs.readdirSync(path.join(root,'data')).filter(f=>f.endsWith('.json')).map(f=>[f.slice(0,-5),JSON.parse(fs.readFileSync(path.join(root,'data',f),'utf8'))]))};
for(const name of ['domain','display-context','surface-math','eye-model','eye-refraction','lens','spectacle','optics','scene-office','scene-office-art','scene-office-depth','scene-environments','scene','files','render-light','render-cpu','render','locale','structural-copy','surface-copy','display-copy','lens-learning-copy','structural-experiments','structural-learning-copy'])require(path.join(root,'src',name+'.js'));
module.exports={O:global.OpticsLab,root,fs,path};
