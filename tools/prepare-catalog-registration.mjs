#!/usr/bin/env node
// Isolated, review-only catalog registration; no commits, ref updates or pushes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync, spawn} from 'node:child_process';
import {createRequire} from 'node:module';

const owner='systemslibrarian', slug='crypto-lab-quantum-link', id='quantum-link';
const live='https://systemslibrarian.github.io/crypto-lab-quantum-link/';
const root=path.join(process.env.RUNNER_TEMP,'quantum-link-registration');
const fleet=path.join(root,'fleet'), hub=path.join(fleet,'crypto-lab');
const counsel=path.join(fleet,'crypto-counsel'), lab=path.join(fleet,slug);
const out=path.join(process.env.GITHUB_WORKSPACE,'registration-output');
const requested={'crypto-lab':process.env.CATALOG_REF,'crypto-counsel':process.env.COUNSEL_REF,[slug]:process.env.LAB_REF};
const checks=[],failures=[],snapshots=[],bases={};
const read=f=>fs.readFileSync(f,'utf8'), json=f=>JSON.parse(read(f));
const write=(f,v)=>fs.writeFileSync(f,v), writeJSON=(f,v)=>write(f,JSON.stringify(v,null,2)+'\n');
const sha256=v=>crypto.createHash('sha256').update(v).digest('hex');
const blobId=v=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(v)+'\0').update(v).digest('hex');
const insist=(ok,why)=>{if(!ok)throw new Error(why);};
const exact=(s,a,b,label)=>{insist(s.split(a).length===2,'Expected one '+label);return s.replace(a,b);};
fs.mkdirSync(fleet,{recursive:true});fs.mkdirSync(out,{recursive:true});
for(const [repo,sha] of Object.entries(requested))insist(/^[a-f0-9]{40}$/.test(sha||''),'Full reviewed SHA required for '+repo);
function capture(cmd,args,cwd=hub){return execFileSync(cmd,args,{cwd,encoding:'utf8',maxBuffer:32*1024*1024,timeout:120000,env:process.env});}
async function run(label,cmd,args,cwd=hub,required=true){
 const log=label.replace(/[^a-zA-Z0-9._-]/g,'_')+'.log', stream=fs.createWriteStream(path.join(out,log));
 console.log('START '+label);
 const result=await new Promise(resolve=>{
  const child=spawn(cmd,args,{cwd,env:process.env,stdio:['ignore','pipe','pipe']});
  child.stdout.pipe(stream,{end:false});child.stderr.pipe(stream,{end:false});
  child.on('error',e=>resolve({code:-1,error:e.message}));child.on('close',(code,signal)=>resolve({code,signal}));
 });
 await new Promise(resolve=>stream.end(resolve));checks.push({label,cmd,args,cwd:path.relative(root,cwd),log,...result});
 console.log('END '+label+' exit='+result.code);
 if(result.code!==0){console.log(read(path.join(out,log)).slice(-6000));if(required)throw new Error(label+' failed');failures.push(label);}
 return result.code===0;
}
async function clone(repo,ref){
 insist(/^crypto-(?:lab(?:-[a-z0-9-]+)?|compare|counsel)$/.test(repo),'Unexpected repository name '+repo);
 const dir=path.join(fleet,repo);
 await run('clone-'+repo,'git',['clone','--filter=blob:none','--quiet','https://github.com/'+owner+'/'+repo+'.git',dir],fleet);
 const branch=ref?'refs/remotes/origin/main':capture('git',['symbolic-ref','refs/remotes/origin/HEAD'],dir).trim();
 const current=capture('git',['rev-parse',branch],dir).trim();
 if(ref&&repo!==slug)insist(current===ref,repo+' main moved; regenerate against a fresh base.');
 const pin=ref||current;capture('git',['checkout','--detach',pin],dir);
 bases[repo]=pin;snapshots.push({repo,commit:pin});
}
function proofAnchor(file,declaration){
 const lines=read(path.join(lab,file)).split('\n');
 const found=lines.map((line,i)=>({line,i})).filter(x=>x.line.includes(declaration));
 insist(found.length===1,'Source declaration changed: '+file+' '+declaration);
 return file+':'+(found[0].i+1);
}
function mutateJSON(file,fn){const value=json(file);fn(value);writeJSON(file,value);}
function handInputs(){
 const pins=[
  ['BB84','src/engine.ts','export function simulateFinite('],
  ['Toeplitz extractor','src/engine.ts','export function toeplitzPacked('],
  ['One-time pad','engine.mjs','export function encryptOtp('],
 ].map(([label,file,decl])=>label+'@'+proofAnchor(file,decl));
 const range='a35cbe4a9d9967bc9fe9aa317dc36e70094695b2..'+requested[slug];
 const changed=capture('git',['diff','--name-only',range],lab).trim().split('\n').filter(Boolean);
 const substantive=changed.filter(f=>f.startsWith('src/')||['engine.mjs','index.html','app.mjs'].includes(f));
 const note='Reviewed the finite-key teaching model, single-photon measurement, fixed basis-specific key/test targets, public transcript, bounded Cascade parity accounting, packed Toeplitz confirmation/extraction and independently calculated OTP decryption. Parameters are precommitted; nonpositive finite budgets produce no key. Public replay seeds provide no real secrecy. Ideal single photons, trusted devices and an authenticated classical channel are stated assumptions. This educational numerical application of a published bound is not a software security proof. No local attack implementation or student Challenge is present. SHA-256 and SHA-1 occur only in build-byte verification and temporary Git-object/registration tooling, not learner-facing constructions. SNOW 2.0 appears only in a temporary corpus-count maintenance string. Exclude these tooling-only algorithm credits and references; retain the genuine E91 related-reading reference.';
 mutateJSON(path.join(hub,'tools/catalog-reviewed.json'),v=>{
  insist(!v[slug],'Review entry already exists');
  v[slug]={commit:requested[slug],range,reviewed:'2026-12-26',reason:'Original-to-current range changes '+changed.length+' paths. Implementation-bearing paths: '+substantive.join(', ')+'. Complete path list is in the registration artifact.',add:pins,remove:['SHA-256','SHA-1'],removeReferences:['SHA-256','SHA-1','SNOW 2.0'],covered:['TypeScript'],implementation:'local TypeScript educational model',note,reviewedCommit:requested[slug]};
 });
 writeJSON(path.join(out,'source-review.json'),{commit:requested[slug],range,changed,pins,note,additionalReviewedOperation:{name:'Cascade',anchor:proofAnchor('src/engine.ts','export function adaptiveCascade('),machineCredit:'No matching catalog vocabulary term; retained in visible chip and review note only.'}});
 mutateJSON(path.join(hub,'tools/lab-levels.json'),v=>{
  insist(!v.labs[slug],'Level pin already exists');
  v.labs[slug]={title:'Quantum Link',level:'intermediate',why:'Guided photon probabilities lead to binary entropy, finite sampling and logarithmic security costs; advanced mathematics is disclosed on demand.',reviewed:'2026-12-26: source, README and six-stage learner flow'};
 });
 let html=read(path.join(hub,'index.html'));insist(!html.includes(live),'Catalog card already exists');
 const cards=[...html.matchAll(/<a class="project-card"[\s\S]*?<\/a>/g)],last=cards.at(-1);
 insist(cards.length>260&&last,'Unexpected catalog denominator');
 const pos=last.index+last[0].length;insist(/^\s*<\/div>/.test(html.slice(pos)),'Project-grid ending changed');
 const card='\n          <a class="project-card" data-category="PROTOCOLS | POST-QUANTUM" href="'+live+'" target="_blank" rel="noopener" style="--accent: #65e6c6;">\n'+
 '            <div class="card-kicker">A Finite Key Has a Cost</div>\n'+
 '            <div class="project-title">Quantum Link</div>\n'+
 '            <div class="project-copy">Prepare photons, sample a BB84 link, account for finite-key and reconciliation costs, then spend fresh pad bits to deliver and independently decrypt a message.</div>\n'+
 '            <div class="project-meta"><div class="stack"><span class="chip">BB84</span><span class="chip">Finite-Key Bound</span><span class="chip">Cascade</span><span class="chip">One-Time Pad</span></div><span class="arrow">&rarr;</span></div>\n          </a>\n';
 html=html.slice(0,pos)+card+html.slice(pos);
 html=exact(html,'var TITLE_TO_SECTION = {',"var TITLE_TO_SECTION = {\n      'Quantum Link': 'post-quantum',",'TITLE_TO_SECTION');
 write(path.join(hub,'index.html'),html);

 const checkerFile=path.join(hub,'tools/challenge-check.js');let checker=read(checkerFile);
 const addition=/const ADDITIONS = Object\.freeze\(\[([^\]]*)\]\);/.exec(checker);
 insist(addition&&!addition[1].includes("'quantum-link'"),'Challenge additions changed');
 checker=checker.replace(addition[0],"const ADDITIONS = Object.freeze(["+addition[1].trim().replace(/,\s*$/,'')+", 'quantum-link']);");
 write(checkerFile,checker);
 const mapFile=path.join(hub,'docs/challenge-coverage.md');let map=read(mapFile);
 const lines=map.split('\n'),head=lines.findIndex(l=>l.startsWith('| Lab | Level | Kind |'));
 insist(head>=0&&!map.includes('| quantum-link |'),'Coverage row already exists or schema changed');
 let end=head+2;while(lines[end]?.startsWith('|'))end++;
 lines.splice(end,0,'| [Quantum Link]('+live+') | Intermediate | NONE | Prepare and sample ideal BB84 photons; inspect finite-key costs, reconciliation and OTP consumption. | — | educational | OK | — |  | quantum-link | none | — | C | no Challenge | not-applicable | in-progress | completed |');
 map=lines.join('\n');
 const manifestFile=path.join(hub,'tools/challenge-manifest.json'),manifest=json(manifestFile),old=manifest.labs.length;
 insist(manifest.scope.denominator===old,'Existing coverage denominator inconsistent');
 manifest.labs.push({id,repo:slug,title:'Quantum Link',url:live,order:old+1,mapKind:'NONE',ownership:'none',uiKind:null,level:'Intermediate',tier:'C',tierBasis:'no Challenge',
  challenge:{state:'not-applicable',legacyAnchors:null,blocker:null},
  reading:{state:'in-progress',format:'page-standard',sectionSelector:'#further-reading',rendererSha256:'ce958281403541caa2c45bbb18375b236d7f7ce6b52bdfa081ec8d7de04b95f9',papers:[],
   blocker:'Six page references are verified. Master Catalog IDs are established for ETSI016 (CL30894), Cascade (ARX-1407.3257v2, preprint) and NIST OTP (TP421). IBM, ETSI005 and the finite-key paper remain unmatched after the recorded title/identifier searches. The completion checker requires a real Master Catalog ID for every entry; none is invented.'},
  accuracy:{state:'completed',sectionKey:id,blocker:null},verifiedBuild:null,navigation:null,componentRelease:null});
 map=exact(map,'**Scope.** '+old+' standalone labs,','**Scope.** '+(old+1)+' standalone labs,','scope total');
 const tiers=Object.fromEntries(['A','B','C'].map(t=>[t,manifest.labs.filter(r=>r.tier===t).length]));
 map=map.replace(/^\| ([ABC]) \| \d+ \|/gm,(_,t)=>'| '+t+' | '+tiers[t]+' |');
 map=map.replace(/Tier C is exactly the \d+ /,'Tier C is exactly the '+tiers.C+' ');
 map=map.replace(/^\*\*Scope\.\*\* .*$/m,'**Scope.** '+manifest.labs.length+' standalone labs: the immutable 269-row baseline plus the appended Predicate Gate, Circuit Gate and Quantum Link rows. Additions are admitted through the checker ADDITIONS list; no baseline row moves. Hub-hosted learn/ studies are outside this denominator.');
 map=map.replace(/on the \d+ NONE rows/,'on the '+tiers.C+' NONE rows');
 const stateText=track=>{
  const counts={};for(const row of manifest.labs)counts[row[track].state]=(counts[row[track].state]||0)+1;
  return Object.entries(counts).sort(([a],[b])=>a.localeCompare(b)).map(([state,count])=>count+' '+state).join(', ');
 };
 const outstanding=manifest.labs.filter(row=>!['completed','not-applicable'].includes(row.challenge.state)||row.reading.state!=='completed'||row.accuracy.state!=='completed').length;
 map=map.replace(/^Historical “built and live” notes below.*$/m,'Historical “built and live” notes remain inventory clues, not acceptance evidence. Current declared Challenge states: '+stateText('challenge')+'. Further reading: '+stateText('reading')+'. Accuracy: '+stateText('accuracy')+'. '+outstanding+' rows remain outstanding in at least one track. These are manifest counts; live acceptance is established only by the generated verification report. Overlap notes do not establish ownership.');
 map=map.replace(/^\| (GAME-DISTINGUISH|GAME-SEARCH|CONSTRUCT|SCENARIO|NONE) \| \d+ \| \d+ \| \d+ \| \d+ \|$/gm,(_,kind)=>{
  const rows=manifest.labs.filter(row=>row.mapKind===kind);
  const counts=['Beginner','Intermediate','Advanced'].map(level=>rows.filter(row=>row.level===level).length);
  return '| '+kind+' | '+counts.join(' | ')+' | '+rows.length+' |';
 });
 const allCounts=['Beginner','Intermediate','Advanced'].map(level=>manifest.labs.filter(row=>row.level===level).length);
 map=map.replace(/^\| \*\*All\*\* \| \d+ \| \d+ \| \d+ \| \d+ \|$/m,'| **All** | '+allCounts.join(' | ')+' | '+manifest.labs.length+' |');
 map=map.replace(/Labs with some challenge: \d+ of \d+\./,'Labs with some challenge: '+manifest.labs.filter(row=>row.mapKind!=='NONE').length+' of '+manifest.labs.length+'.');

 map+='\n## Quantum Link registration — 2026-12-26\n\nQuantum Link is appended after the immutable 269-row baseline and the two earlier additions. The current denominator is '+manifest.labs.length+'. It has no Challenge by the owner-approved scope. Reading and accuracy remain independent: the implemented bibliography stays in-progress in this external registry because three sources lack established Master Catalog IDs. No historical rollout completion claim is advanced by this registration.\n';
 write(mapFile,map);manifest.scope.denominator=manifest.labs.length;manifest.scope.mapBlob=blobId(map);writeJSON(manifestFile,manifest);
 let accuracy=read(path.join(hub,'docs/accuracy-findings.md'));
 insist(!accuracy.includes('<!-- accuracy-lab: quantum-link -->'),'Accuracy section exists');
 accuracy+='\n<!-- accuracy-lab: quantum-link -->\n## Quantum Link\n\nReviewed source at '+requested[slug]+'. This concerns the educational model and its stated assumptions, not implementation-security certification.\n\n| Finding | Claim / location | Paper / section | Disposition | Resolution |\n| --- | --- | --- | --- | --- |\n'+
 '| QL-1 | Separate fixed key/test targets and precommitted tolerance in src/engine.ts | Tomamichel et al., doi:10.1038/ncomms1631, Table I and Eq. (2) | fixed | commit: '+requested[slug]+' |\n'+
 '| QL-2 | Finite correction, clipped entropy, leakage subtraction and zero output for nonpositive budget | Tomamichel et al., Supplementary Theorem 2 and Eqs. (S3)-(S4) | fixed | commit: '+requested[slug]+' |\n'+
 '| QL-3 | Adaptive Cascade partitioning, bounded parity payload and independent public-transcript replay | Martinez-Mateo et al., doi:10.26421/qic15.5-6-6, section 3.1 and Table 1; declared model limits | fixed | commit: '+requested[slug]+' |\n'+
 '| QL-4 | Independently decrypted OTP ciphertext and fresh pad-bit consumption | Mink et al., doi:10.1117/12.664114, section 5 | fixed | commit: '+requested[slug]+' |\n'+
 '| QL-5 | Authentication and trusted hardware remain assumptions; public replay seeds provide no secrecy | ETSI GS QKD016 V2.1.1, sections 5.3.2 and 8.1.5 | no-change | reason: The page and report explicitly describe an educational numerical bound exercise. |\n';
 write(path.join(hub,'docs/accuracy-findings.md'),accuracy);
 let concepts=read(path.join(hub,'concept-coverage.md'));
 concepts=exact(concepts,'BB84 · E91 · Quantum Entropy.','BB84 · E91 · Quantum Entropy · Quantum Link.','quantum concept citation');
 const version=Math.max(...[...concepts.matchAll(/\*Version (\d+)/g)].map(m=>Number(m[1])))+1;
 const require=createRequire(path.join(hub,'tools/card-reader.js'));
 const total=require(path.join(hub,'tools/card-reader.js')).readCards(read(path.join(hub,'index.html'))).cards.length;
 concepts=concepts.replace(/Catalogued total: \d+\./,'Catalogued total: '+total+'.');
 concepts+='\n*Version '+version+' — adds Quantum Link under §34, Quantum protocols and physical randomness, for guided BB84 sampling, finite-key accounting, bounded reconciliation and OTP consumption. No concept coverage status changes. Catalogued total moves to '+total+'.*\n';
 write(path.join(hub,'concept-coverage.md'),concepts);
}
function prepareCorpus(){
 const record=JSON.parse(capture('node',['tools/corpus-sync.js','gen',id,'Quantum Link']));
 const file=path.join(counsel,'corpus.json'),corpus=json(file);
 insist(Array.isArray(corpus)&&!corpus.some(r=>r.id===record.id),'Unexpected corpus schema or existing record');
 record.text=[
 'Demo Repository: crypto-lab-quantum-link','GitHub: https://github.com/systemslibrarian/crypto-lab-quantum-link',
 '','# Quantum Link','','## What It Is','',
 'Quantum Link is a browser teaching laboratory for ideal single-photon BB84 preparation, measurement and classical post-processing. A six-stage guided path connects individual photons to basis-specific key and test samples, an explicit finite-key budget, reconciliation, extraction and message delivery. The finite-key calculator follows a published bound with precommitted parameters and exposes uncertainty, disclosed parity information and security costs. A seeded run is reproducible but provides no real secrecy, and trusted devices plus an authenticated classical channel are stated assumptions. The final stage independently decrypts the one-time-pad ciphertext and consumes each allocated pad bit once.',
 '','## When to Use It','',
 '- Use it to connect measurement probabilities to basis comparison and sampled error rates.',
 '- Use it to investigate how finite sample budgets, tolerated errors and public reconciliation costs affect the available teaching-key length.',
 '- Use it to trace public versus private information and account for fresh one-time-pad consumption.',
 '- Do not use its replayable teaching keys for confidential communication or treat its numerical result as a software security proof.',
 '','## Live Demo','',live,'',
 'Choose a photon preparation or seeded batch, inspect evidence, reconcile, calculate the finite budget, then deliver a message only when enough fresh bits remain.',
 '','## How to Run Locally','','npm ci; npm run dev','',
 '## Part of the Crypto-Lab Suite','','Quantum Link is part of Crypto Lab at https://crypto-lab.systemslibrarian.dev/.','',
 'Whether you eat or drink or whatever you do, do it all for the glory of God. — 1 Corinthians 10:31'
 ].join('\n');
 record.reviewed=null;corpus.push(record);write(file,JSON.stringify(corpus));
}
function syncCounselReadme(){
 const corpus=json(path.join(counsel,'corpus.json')),demos=corpus.filter(r=>r.id.startsWith('demo_'));
 const labs=demos.filter(r=>r.id.startsWith('demo_crypto_lab_')),standalone=demos.length-labs.length;
 const slugs=demos.map(r=>{const m=/^Demo Repository: (?:crypto-lab-)?([a-z0-9-]+)$/m.exec(r.text||'');insist(m,'Demo identity missing '+r.id);return m[1];}).sort();
 let md=read(path.join(counsel,'README.md'));
 const oldSummary=/(\d+) entries: (\d+) algorithms, (\d+) demo cards, (\d+) reference docs/.exec(md);
 insist(oldSummary,'Counsel README count schema changed');
 const algorithms=corpus.filter(r=>!r.id.startsWith('demo_')&&!r.id.endsWith('_readme')).length,refs=corpus.length-demos.length-algorithms;
 md=md.replace(oldSummary[0],corpus.length+' entries: '+algorithms+' algorithms, '+demos.length+' demo cards, '+refs+' reference docs');
 md=md.replace(/RAG corpus — \d+ entries:/,'RAG corpus — '+corpus.length+' entries:');
 md=md.replace(/\d+ crypto-lab demo cards \+ \d+ standalone demo \(snow2\)/,labs.length+' crypto-lab demo cards + '+standalone+' standalone demo (snow2)');
 md=md.replace(/^\*\*Demo slugs\*\* \(\d+\):.*$/m,'**Demo slugs** ('+slugs.length+'): '+slugs.map(x=>'\x60'+x+'\x60').join(', '));
 write(path.join(counsel,'README.md'),md);
}

function exportCandidates(){
 const manifest={schemaVersion:1,preparedAt:new Date().toISOString(),requested,bases,snapshots,checks,failures,files:[],status:failures.length?'CHECKS_FAILED':'PREPARED'};
 const allowed=new Set(['index.html','README.md','CATALOG.md','concept-coverage.md','llms.txt','LEVELS-REVIEW.md','CITATION.cff','knowledge-map/catalog.json','tools/catalog-reviewed.json','tools/lab-levels.json','tools/lab-dates.json','tools/playwright-ports.json','tools/dispatch-census.json','tools/challenge-check.js','tools/challenge-manifest.json','docs/challenge-coverage.md','docs/challenge-verification.json','docs/accuracy-findings.md','news/index.html','news/feed.xml','index.md','llms-full.txt','sitemap.xml']);
 for(const repo of ['crypto-lab','crypto-counsel']){
  const dir=path.join(fleet,repo);if(!fs.existsSync(path.join(dir,'.git')))continue;
  const status=capture('git',['status','--porcelain','--untracked-files=all'],dir).trimEnd().split('\n').filter(Boolean);
  const paths=[];
  for(const line of status){
   const file=line.slice(3),ok=repo==='crypto-lab'?(allowed.has(file)||file.startsWith('teach/')):['README.md','corpus.json'].includes(file);
   insist(ok&&!file.includes('..')&&!file.includes(' -> '),'Unrelated mutation refused: '+repo+'/'+file);
   const source=path.join(dir,file);insist(fs.existsSync(source)&&fs.lstatSync(source).isFile(),'Unexpected deletion/nonfile '+file);
   const bytes=fs.readFileSync(source),dest=path.join(out,'files',repo,file);
   fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);paths.push(file);
   manifest.files.push({repo,path:file,bytes:bytes.length,sha256:sha256(bytes),gitBlob:blobId(bytes),status:line.slice(0,2)});
  }
  write(path.join(out,repo+'.diff'),capture('git',['diff','--',...paths],dir));
 }
 writeJSON(path.join(out,'manifest.json'),manifest);
 console.log('REGISTRATION_MANIFEST '+JSON.stringify(manifest));
 if(manifest.files.reduce((n,f)=>n+f.bytes,0)<=16*1024*1024){
  for(const file of manifest.files){
   const encoded=fs.readFileSync(path.join(out,'files',file.repo,file.path)).toString('base64');
   for(let start=0,part=0;start<encoded.length;start+=24000,part++)console.log('REGISTRATION_FILE '+JSON.stringify({repo:file.repo,path:file.path,part,last:start+24000>=encoded.length,content:encoded.slice(start,start+24000)}));
  }
 }else console.log('Candidate exceeds 16 MiB log export; the artifact contains every complete file.');
 return manifest;
}
try{
 await clone('crypto-lab',requested['crypto-lab']);
 await clone('crypto-counsel',requested['crypto-counsel']);
 await clone(slug,requested[slug]);
 const exhibitHash=sha256(read(path.join(hub,'tools/catalog-exhibits.json')));
 const census=json(path.join(hub,'tools/dispatch-census.json'));
 const excluded=new Set(json(path.join(hub,'tools/non-exhibit-repos.json')).excluded.map(r=>r.repo));
 const available=JSON.parse(capture('gh',['repo','list',owner,'--limit','1000','--json','name']));
 insist(available.length<1000,'Repository enumeration limit reached; denominator cannot be trusted.');
 const names=new Set(available.filter(r=>r.name.startsWith('crypto-lab-')).map(r=>r.name));
 for(const value of Object.values(census))if(Array.isArray(value))for(const name of value)if(typeof name==='string')names.add(name);
 for(const name of excluded)names.delete(name);for(const name of Object.keys(requested))names.delete(name);
 const queue=[...names].sort();
 await Promise.all(Array.from({length:Math.min(8,queue.length)},async()=>{while(queue.length)await clone(queue.shift());}));
 writeJSON(path.join(out,'fleet-snapshot.json'),snapshots.sort((a,b)=>a.repo.localeCompare(b.repo)));
 const reviews=json(path.join(hub,'tools/catalog-reviewed.json'));
 for(const [repo,pin] of Object.entries(reviews)){
  const dir=path.join(fleet,repo);insist(fs.existsSync(dir),'Reviewed source clone missing '+repo);
  const pins=new Set([pin.commit,...String(pin.range||'').split(/\.{2,3}/)].filter(v=>/^[a-f0-9]{40}$/.test(v||'')));
  for(const ref of pins){try{capture('git',['cat-file','-e',ref+'^{commit}'],dir);}catch{await run('fetch-pin-'+repo+'-'+ref.slice(0,10),'git',['fetch','--quiet','origin',ref],dir);}}
 }
 await run('metadata-tool-dependencies','npm',['ci','--prefix','tools']);
 await run('metadata-browser','node',['tools/node_modules/playwright/cli.js','install','chromium']);
 const portsBefore=json(path.join(hub,'tools/playwright-ports.json'));
 handInputs();
 await run('catalog-evidence-write','node',['tools/catalog-evidence.js','write','--lab',slug]);
 await run('lab-dates-write','node',['tools/lab-dates.js']);
 await run('level-write','node',['tools/level-sync.js']);
 await run('port-registry-write','node',['tools/port-sync.js']);
 const portsAfter=json(path.join(hub,'tools/playwright-ports.json'));
 insist(Array.isArray(portsBefore)&&Array.isArray(portsAfter),'Port registry schema changed');
 const additions=portsAfter.filter(row=>!portsBefore.some(old=>old.lab===row.lab));
 const expectedAdditions=[{port:4692,lab:'crypto-lab-structure-lens'},{port:4800,lab:slug}];
 insist(JSON.stringify(additions)===JSON.stringify(expectedAdditions),'Canonical port additions differ from the two reviewed rows');
 insist(portsAfter.length===portsBefore.length+2,'Expected exactly two reviewed port additions');
 writeJSON(path.join(out,'incidental-port-registration.json'),{
  subject:'crypto-lab-structure-lens',port:4692,commit:bases['crypto-lab-structure-lens'],
  configBlob:capture('git',['rev-parse','HEAD:playwright.config.ts'],path.join(fleet,'crypto-lab-structure-lens')).trim(),
  reviewedConfigBlob:'280703a195b3c4f5e626599311f4df82bf2e3bc2',
  scope:'Preserve the additional real row found by the canonical registry generator. No app, card or Challenge changes are made for this sibling. Its missing catalog/census status remains a separate reported finding.'
 });
 for(const row of portsBefore)insist(JSON.stringify(portsAfter.find(r=>r.lab===row.lab))===JSON.stringify(row),'Unrelated port row changed '+row.lab);
 await run('dispatch-census-add','node',['tools/dispatch-census.js','write','--lab',slug]);
 // Canonical report inspects navigation/markup/assets. It never presses Run or executes student code.
 await run('challenge-navigation-metadata-report','node',['tools/challenge-check.js','--json','docs/challenge-verification.json'],hub,false);
 for(const file of ['catalog-sync.js','readme-sync.js','teach-build.js','news-build.js','findability.js','llms-sync.js'])await run('generate-'+file,'node',['tools/'+file]);
 await run('knowledge-map-write','node',['tools/knowledge-map-sync.js','write']);
 prepareCorpus();
 await run('corpus-overview-write','node',['tools/corpus-sync.js','overview','--write']);
 syncCounselReadme();
 for(const file of ['fleet-sync.js','dispatch-comment-sync.js','dispatch-census.js','readme-sync.js','catalog-sync.js','concept-sync.js','llms-sync.js','news-build.js','findability.js','knowledge-map-sync.js','teach-build.js','level-sync.js','lab-dates.js','port-sync.js','dispatch-sync.js','theme-sync.js','gate-sync.js','deploy-sync.js','corpus-sync.js'])await run('check-'+file,'node',['tools/'+file,'check'],hub,false);
 await run('check-counsel-corpus','node',['scripts/validate.mjs'],counsel,false);
 await run('check-source-evidence-quantum-link','node',['tools/catalog-evidence.js','verify','--lab',slug],hub,false);
 await run('check-protection-quantum-link','node',['tools/protection-census.js','--labs',slug,'--json'],hub,false);
 // This canonical exporter declares its remote scope and pins each downloaded tree.
 // Do not manufacture .scratch scope files from convenient local clones.
 if(available.length>=400){
  failures.push('Canonical depth export repository-list limit400 would truncate the observed account; test invocation remains unread.');
 }else{
  const exported=await run('export-remote-test-invocation-sources','node',['tools/depth-audit.js','export'],hub,false);
  if(exported){
   await run('check-test-invocation','node',['tools/test-invocation.js','--partial-json'],hub,false);
   const report=JSON.parse(read(path.join(out,'check-test-invocation.log')));
   writeJSON(path.join(out,'test-invocation-report.json'),report);
   insist(report.sources?.[slug]===requested[slug],'Test invocation did not inspect the reviewed Quantum Link source commit');
   insist(report.scope?.complete&&report.scan?.complete&&report.checked>0,'Test invocation did not complete its declared scope');
   const ownFindings=(report.findings||[]).filter(row=>row.lab===slug);
   const ownUnread=(report.undetermined||[]).filter(row=>row.lab===slug);
   insist(!ownFindings.length&&!ownUnread.length,'Quantum Link has uninvoked or undetermined tests');
   console.log('TEST_INVOCATION_QUANTUM_LINK '+JSON.stringify({commit:report.sources[slug],complete:true,findings:ownFindings,undetermined:ownUnread,fleetFindings:report.findings.length,fleetUndetermined:report.undetermined.length}));
  }
 }

 insist(sha256(read(path.join(hub,'tools/catalog-exhibits.json')))===exhibitHash,'Unrelated exhibit pins changed');
}catch(error){failures.push(error.message);console.error(error.stack||error.message);}
finally{
 try{const report=exportCandidates();if(report.failures.length)process.exitCode=1;}
 catch(error){writeJSON(path.join(out,'failure.json'),{failures,error:error.message,checks,requested,bases,snapshots});console.error(error.stack||error.message);process.exitCode=1;}
}
