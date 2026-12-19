const {chromium}=require('playwright'),ok=require('node:assert/strict');
(async()=>{let b=await chromium.launch({channel:'chrome'});try{for(const board of ['review','fuel'])for(const width of [384,360,412,1280]){let p=await b.newPage({viewport:{width,height:793}});p.setDefaultTimeout(6500);let errors=[];p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:'+(process.env.REVIEW_PORT || '5195')+'/bobaedream/nuxt-review/?board='+board+'&view=write');
const check=async()=>ok.equal(await p.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('.picker,.picker__body')).map(n=>n.scrollWidth-n.clientWidth))),0);
await p.locator(board==='review'?'.addcar':'.fbind__go').click();

const tap=async text=>{let item=p.locator('.picker button').filter({hasText:text}).first();await item.waitFor();await check();await item.click()};
await p.getByRole('button',{name:'현대',exact:true}).click();await tap(/^그랜저$/);await tap(/^디 올 뉴 그랜저(?! 하이브리드)/);
const apply=p.locator('.year-form button');
for(const [name,y] of [['프리미엄',2023],['아너스',2026]]) {
 await tap('2.5 2WD '+name);
 await apply.waitFor();await check();ok(await apply.isDisabled());
 ok.deepEqual(await p.locator('input[name=model-year]').evaluateAll(els=>els.map(e=>+e.value)),[y]);
 await p.getByRole('radio',{name:y+'년'}).check();ok(await apply.isEnabled());

 if(y===2023)await p.locator('.picker__back').click();
}
await apply.click();const out=p.locator(board==='review'?'.carsel':'.fbind__chip');ok.match(await out.innerText(),/2026.*아너스/);await check();
if(board==='review')await out.click();else {await p.getByLabel('연결한 차량 빼기').click();await p.locator('.fbind__go').click()}
await p.locator('.picker__search input').fill('현대 그랜저');await tap(/^현대 그랜저$/);await tap(/^그랜저XG/);await tap('2.5 Q25 기본형');
await apply.waitFor();ok.deepEqual(await p.locator('input[name=model-year]').evaluateAll(els=>els.map(e=>+e.value)),[2001,2000,1999]);await check();
await p.getByRole('radio',{name:'2000년'}).check();await apply.click();
if(board==='review'){await p.getByRole('button',{name:'취소',exact:true}).click();ok.match(await out.innerText(),/2026.*아너스/)}else ok.match(await out.innerText(),/2000.*Q25/);
await check();console.log(board,width,'2023→2026, 2001·2000·1999 OK',errors.length,errors[0]||'');ok.equal(errors.length,0);await p.close()}}finally{await b.close()}})()
