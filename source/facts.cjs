// Read declarations from the built candidate; never write facts back into HTML.
const {LAB}=require('./tests/load.cjs').load(process.argv[2]),assert=require('node:assert/strict');
assert.equal(LAB.identity.profileId,LAB.polishing.profiles['PLB-2R'].id);
assert.equal(LAB.identity.replayVersion,LAB.session.replayVersion);
console.log(JSON.stringify({...LAB.identity,cases:LAB.data.cases.length,topics:Object.values(LAB.data.topics).length,demonstrations:LAB.demos.definitions.length,parameters:LAB.engine.parameterItems.length,menus:LAB.engine.menuItems}));
