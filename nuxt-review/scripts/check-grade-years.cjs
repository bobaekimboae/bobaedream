const {chromium}=require('playwright'),ok=require('node:assert/strict');
(async()=>{const fs=require('node:fs');let measurements=[];let b=await chromium.launch({channel:'chrome'});try{for(let pass=1;pass<=2;pass++)for(const board of ['review','fuel'])for(const width of [384,360,412,1280]){let p=await b.newPage({hasTouch:true,viewport:{width,height:793}});p.setDefaultTimeout(17000);let errors=[];p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+(process.env.REVIEW_PORT || '5195')+'/bobaedream/nuxt-review/?board='+board+'&view=write');
const check=async()=>ok.equal(await p.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('.picker,.picker__body')).map(n=>n.scrollWidth-n.clientWidth))),0);
let m={};
async function measure(step){
 await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(130);
 Object.assign(m,await p.evaluate(n=>{
 const box=s=>document.querySelector(s)?.getBoundingClientRect();
 const h=s=>box(s)?.height;
 const x={['head'+n]:h('.picker__head'),['overflow'+n]:Math.max(...[document.documentElement,...document.querySelectorAll('.picker,.picker__body,.picker__brand,.picker__series,.picker__trim')].map(e=>e.scrollWidth-e.clientWidth))};
 if(n===1)Object.assign(x,{search:h('.picker__search'),left:box('.picker__search').left-box('.picker').left,hot:h('.picker__hot button'),photo:h('.picker__hot img'),photoW:box('.picker__hot img').width,brand:h('.picker__brand'),logo:h('.picker__logo'),section:h('.picker__group h3'),first:box('.picker__brand').top});
 if(n===2)x.model=h('.picker__trim');
 if(n===3)x.series=h('.picker__series');
 if(n===4)x.grade=h('.picker__grade');
 if(n===5)x.year=h('.year-form label');
 return x},step));
 if(process.env.CAPTURE && width===384&&board==='review'&&pass===1)await p.screenshot({path:'evidence/grade-years/step'+step+'.png'});
}
await p.locator(board==='review'?'.addcar':'.fbind__go').click();

const tap=async text=>{let item=p.locator('.picker button').filter({hasText:text}).first();await item.waitFor();await check();await item.click()};
await p.locator('.picker__brand').first().waitFor();
await measure(1);
await p.getByRole('button',{name:'현대',exact:true}).click();
await p.locator('.picker__trim').first().waitFor();await measure(2);await tap(/^넥쏘$/);await p.locator('.picker__series img[src*="daangn-3698"]').first().waitFor();await check();await p.locator('.picker__back').click();
await tap(/^그랜저$/);
await p.locator('.picker__series img[src*="49/87.png"]').waitFor();
ok.equal(await p.locator('.picker__series').filter({hasText:/^그랜저XG/}).locator('img').count(),1);
await measure(3);
await tap(/^디 올 뉴 그랜저(?! 하이브리드)/);
await measure(4);const apply=p.locator('.year-form button');
for(const [name,y] of [['프리미엄',2023],['아너스',2026]]) {
 await tap('2.5 2WD '+name);
 await apply.waitFor();await check();ok(await apply.isDisabled());
 ok.deepEqual(await p.locator('input[name=model-year]').evaluateAll(els=>els.map(e=>+e.value)),[y]);
 await p.getByRole('radio',{name:y+'년'}).check();ok(await apply.isEnabled());
 if(y===2023)await measure(5);
 if(y===2023)await p.locator('.picker__back').click();
}
await apply.click();const out=p.locator(board==='review'?'.carsel':'.fbind__chip');ok.match(await out.innerText(),/2026.*아너스/);await check();
if(board==='review'){
const half=p.locator('.star-in__half[aria-label="4.5점"]').first();await half.tap();
const box=await p.locator('.star-pop').boundingBox();ok(box.x>=0&&box.x+box.width<=width&&box.width<=110);ok.equal((await half.boundingBox()).height,44);
await p.locator('.star-pop button').first().click();await out.click();}else {await p.getByLabel('연결한 차량 빼기').click();await p.locator('.fbind__go').click()}
await p.locator('.picker__search input').fill('현대 그랜저');await tap(/^현대 그랜저$/);await tap(/^그랜저XG/);await tap('2.5 Q25 기본형');
await apply.waitFor();ok.deepEqual(await p.locator('input[name=model-year]').evaluateAll(els=>els.map(e=>+e.value)),[2001,2000,1999]);await check();
await p.getByRole('radio',{name:'2000년'}).check();await apply.click();
if(board==='review'){await p.getByRole('button',{name:'취소',exact:true}).click();ok.match(await out.innerText(),/2026.*아너스/)}else ok.match(await out.innerText(),/2000.*Q25/);
await check();m.errors=errors.length;const rules=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'grade-years-scores.json'),'utf8').replace(/^\uFEFF/,'')).rules;for(const [k,v] of Object.entries(rules))ok(Math.abs(m[k]-v)<=(v?1:0),k);measurements.push({pass,board,width,m});fs.writeFileSync('./measurements.local.json',JSON.stringify(measurements));console.log(board,width,'2023→2026, 2001·2000·1999 OK',errors.length,errors[0]||'');ok.equal(errors.length,0);await p.close()}}finally{await b.close()}})()
