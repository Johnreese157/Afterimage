'use strict';
// Frozen pre-upgrade application, run in the same browser and viewport as the
// candidate. The owned directory is reclaimed by the browser resource manager.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
module.exports=(root,ownedDirectory)=>{
 const bytes=require('node:child_process').execFileSync('git',['show','5a7fb4fd0bec10298f63dfd01dca6f9f59110cbb:optics-lab/dist/OPTICS-LAB.html'],{cwd:root,maxBuffer:12000000});
 const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
 if(sha256!=='b6e308b0a164630c499578ce7e471425816a177bb4b57a1a5c657fe97193754f')throw Error('Pre-upgrade baseline changed');
 const file=path.join(ownedDirectory,'structural-upgrade-baseline.html');fs.writeFileSync(file,bytes);return {file,sha256};
};
