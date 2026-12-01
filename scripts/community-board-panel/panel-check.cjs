const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--no-proxy-server']});const out=[];const errs=[];
for(const W of [360,384,393,412]){
const p=await b.newPage({viewport:{width:W,height:810},deviceScaleFactor:2,isMobile:true,hasTouch:true});
p.on('console',m=>{if(m.type()==='error')errs.push(W+': '+m.text().slice(0,120))});p.on('pageerror',e=>errs.push(W+' pageerror '+e.message.slice(0,120)));
await p.goto('http://127.0.0.1:4813/nuxt-community/#/',{waitUntil:'networkidle'});await p.waitForTimeout(800);
// open timing
await p.evaluate(()=>{window.__t=[];const obs=()=>{const el=document.querySelector('.boardOrderPanel');const bd=document.querySelector('.boardOrderBackdrop');const cs=el&&getComputedStyle(el);window.__t.push([performance.now(),bd&&!bd.hidden?1:0,cs?+cs.opacity:0,cs?cs.transform:'']);requestAnimationFrame(obs)};obs()});
await p.click('#boardOrderMenu');await p.waitForTimeout(700);
const openT=await p.evaluate(()=>{const t=window.__t;const i0=t.findIndex(x=>x[1]===1);const i1=t.findIndex((x,i)=>i>i0&&x[2]===1&&(x[3]==='none'||x[3]==='matrix(1, 0, 0, 1, 0, 0)'));const mid=t.find(x=>x[0]>=t[i0][0]+115);return {ms:Math.round(t[i1][0]-t[i0][0]),start:t[i0+1].slice(2),mid:mid.slice(2)}});
const g=await p.evaluate(()=>{const r=s=>[...document.querySelectorAll(s)].map(e=>{const b=e.getBoundingClientRect();return [Math.round(b.x*10)/10,Math.round(b.y*10)/10,Math.round(b.width*10)/10,b.height]});return {panel:r('.boardOrderPanel')[0],chips:r('.boardOrderMyGrid > *').slice(0,5),hs:document.documentElement.scrollWidth-innerWidth,my:document.querySelectorAll('.boardOrderMyGrid > [data-movable]').length,avail:document.querySelectorAll('.boardOrderAdd').length}});
// add in normal mode
const firstAdd=await p.getAttribute('.boardOrderAdd','data-board-id');
await p.click('.boardOrderAdd');await p.waitForTimeout(200);
const afterAdd=await p.evaluate(()=>({my:document.querySelectorAll('.boardOrderMyGrid > [data-movable]').length,last:[...document.querySelectorAll('.boardOrderMyGrid > [data-movable]')].at(-1).dataset.boardId,anims:document.getAnimations().length}));
// edit + remove via badge
await p.click('.boardOrderEdit');await p.waitForTimeout(200);
const badge=await p.evaluate(()=>{const e=document.querySelector('.boardOrderItem[data-movable] .boardOrderRemove');const c=getComputedStyle(e,'::before');const pb=e.parentElement.getBoundingClientRect();const b=e.getBoundingClientRect();return {w:c.width,bg:c.backgroundColor,dx:Math.round((b.right-14-pb.right)*10)/10,dy:Math.round((b.top+14-pb.top)*10)/10,restore:getComputedStyle(document.querySelector('.boardOrderRestore')).display}});
await p.evaluate(id=>document.querySelector('.boardOrderItem[data-board-id="'+id+'"] .boardOrderRemove').click(),firstAdd);await p.waitForTimeout(200);
const afterRem=await p.evaluate(()=>document.querySelectorAll('.boardOrderMyGrid > [data-movable]').length);
// drag first movable to third via touch (CDP)
const order0=await p.evaluate(()=>[...document.querySelectorAll('.boardOrderMyGrid > [data-movable]')].slice(0,4).map(e=>e.dataset.boardId));
const bx=await p.evaluate(()=>[...document.querySelectorAll('.boardOrderMyGrid > [data-movable]')].slice(0,3).map(e=>{const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}));
const c=await p.context().newCDPSession(p);const tp=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
await tp('touchStart',bx[0][0],bx[0][1]);await p.waitForTimeout(300);
for(let i=1;i<=10;i++){await tp('touchMove',bx[0][0]+(bx[2][0]-bx[0][0])*i/10+ (i==10?12:0),bx[0][1]+(bx[2][1]-bx[0][1])*i/10);await p.waitForTimeout(30)}
const dragStyle=await p.evaluate(()=>{const e=document.querySelector('.boardOrderItem.dragging');if(!e)return null;const c=getComputedStyle(e);return [c.transform,c.boxShadow,c.backgroundColor]});
await tp('touchEnd');await p.waitForTimeout(500);
const order1=await p.evaluate(()=>[...document.querySelectorAll('.boardOrderMyGrid > [data-movable]')].slice(0,4).map(e=>e.dataset.boardId));
await p.screenshot({path:`w${W}_edit.png`});
await p.click('.boardOrderEdit');
// close timing
await p.evaluate(()=>{window.__t=[]});await p.click('.boardOrderClose');await p.waitForTimeout(600);
const closeT=await p.evaluate(()=>{const t=window.__t;const i0=t.findIndex(x=>x[2]<1);const i1=t.findIndex(x=>x[1]===0);return {ms:Math.round(t[i1][0]-t[i0][0]),hidden:document.querySelector('.boardOrderBackdrop').hidden}});
// long press enters edit
await p.click('#boardOrderMenu');await p.waitForTimeout(500);
const lp=await p.evaluate(()=>{const b=document.querySelector('.boardOrderMyGrid > [data-movable]').getBoundingClientRect();return [b.x+20,b.y+20]});
await tp('touchStart',lp[0],lp[1]);await p.waitForTimeout(600);const lpEdit=await p.evaluate(()=>document.querySelector('.boardOrderBackdrop').classList.contains('isEditing'));await tp('touchEnd');
// restore order
await p.evaluate(()=>localStorage.clear());
out.push({W,openT,closeT,g,firstAdd,afterAdd,badge,afterRem,order0,order1,dragStyle,lpEdit});await p.close()}
console.log(JSON.stringify(out,null,0).replace(/\},\{"W"/g,'},\n{"W"'));console.log('errors',errs);
const d=await b.newPage({viewport:{width:1280,height:800}});await d.goto('http://127.0.0.1:4813/nuxt-community/#/?menu=all',{waitUntil:'networkidle'});await d.waitForTimeout(1200);await d.screenshot({path:'desk.png'});
await b.close()})();
