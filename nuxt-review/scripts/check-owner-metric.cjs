const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const results=[];
  for(const board of ["review","fuel"]) for(const width of [384,360,412,1280]) for(const [name,grade,year] of [['EV6','스탠다드 2WD 라이트',2022],['더 뉴 EV6','롱레인지 2WD 라이트',2025]]){
   const p=await browser.newPage({viewport:{width,height:800},hasTouch:true});
   p.setDefaultTimeout(20000);
   await p.goto('http://localhost:'+(process.env.REVIEW_PORT||5399)+'/bobaedream/nuxt-review/?board='+board+'&view=write');
   await p.locator(board==='review'?'.addcar':'.fbind__go').click();
   await p.locator('.picker__search input').fill('기아 EV6');
   await p.locator('.picker button').filter({hasText:/^기아 EV6/}).first().click();
   await p.locator('.picker__series').filter({hasText:new RegExp('^'+name)}).first().click();
   await p.locator('.picker__grade').filter({hasText:grade}).first().click();
   await p.getByRole('radio',{name:year+'년'}).check();
   await p.locator('.year-form button').click();
   if(board==='review') await p.locator('.ownerchk').click();
   const metric=board==='review'?await p.locator('.buy__row').last().innerText():(await p.locator('.fields__row').allInnerTexts()).join(' ');
   console.log(board,width,name,year,JSON.stringify(metric));
   if(board==='fuel')assert.match(metric,/평균 전비/);
   results.push(metric); await p.close();
  }
  for(const metric of results){assert.match(metric,/실주행거리/);assert.doesNotMatch(metric,/km\/L/)}
 }finally{await browser.close()}
})()
