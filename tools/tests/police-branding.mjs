import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { normalizePoliceBranding, normalizePoliceBrandingText } from '../../src/utils/policeBranding.ts';
import { QUEST_LANDMARKS } from '../../src/data/npcs.ts';
import { LANDMARK_IDS } from '../../src/game/hackathon.ts';
const root=resolve(import.meta.dirname,'../..');
const legacy='VC'+'PD';
const oldLandmark=legacy.toLowerCase()+'_hq';
const save={credits:500,sideQuests:[{targetLandmark:oldLandmark,objectiveText:legacy+' Lockup'}],memories:['The '+legacy+' patrol left.'],id:'marcus-'+legacy.toLowerCase()+'-briefcase'};
const current=normalizePoliceBranding(save);
assert.equal(current.credits,500);
assert.equal(current.sideQuests[0].targetLandmark,'hcpd_hq');
assert.equal(current.sideQuests[0].objectiveText,'HCPD Lockup');
assert.equal(current.memories[0],'The HCPD patrol left.');
assert.equal(current.id,'marcus-hcpd-briefcase');
assert.deepEqual(normalizePoliceBranding(current),current);
assert.equal(normalizePoliceBrandingText('Vice City Police Department'),'Hack City Police Department');
assert(QUEST_LANDMARKS.hcpd_hq&&LANDMARK_IDS.includes('hcpd_hq'));
const check=(path)=>{
 const s=readFileSync(path,'utf8');
 assert(!s.toLowerCase().includes(legacy.toLowerCase()),'Old police brand in '+path);
};
function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const path=resolve(dir,e.name);if(e.isDirectory())walk(path);else if(/\.(ts|tsx|css)$/.test(e.name)&&e.name!=='policeBranding.ts')check(path);}}
walk(resolve(root,'src'));check(resolve(root,'server.ts'));
assert(readFileSync(resolve(root,'src/game/models3d.ts'),'utf8').includes("createNeonSignTexture('HCPD LOCKUP'"));
assert(readFileSync(resolve(root,'src/game/cityLayout.ts'),'utf8').includes('HCPD CENTRAL HQ'));
console.log('PASS: police branding, 3D Lockup/HQ signs, mission landmarks, and legacy saved-game migration.');
