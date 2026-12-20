import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path,import.meta.url));
const json = path => JSON.parse(read(path).toString());
const assetRoot = new URL("assets/", new URL("../../public/", import.meta.url));
const photos=json('../app/data/review-photos.json');
const mapping=json('./review-source-map.json');
test('국산 트랙스와 크로스오버는 서로 다른 당근 사진',()=>{
  assert.match(photos[1553].photo,/daangn-928\.webp$/);
  assert.match(photos[2773].photo,/daangn-3440\.webp$/);
});
test('Z32 이미지는 이전 Z31에 연결하지 않음',()=>{
  assert.notEqual(photos[82]?.photo,photos[1295].photo);
  assert.match(photos[1295].photo,/daangn-664\.webp$/);
});
test('K5의 같은 세대 일반형과 하이브리드 분리',()=>{
  assert.match(photos[1893].photo,/daangn-2635\.webp$/);
  assert.match(photos[1912].photo,/daangn-2672\.webp$/);
});
test('재생성 자료가 모델 그룹, 기간, 세부모델과 일치하고 원본 경로가 유효함',()=>{
  const idx=json('../../public/nuxt-review/review-catalog/index.json');
  const models=Object.fromEntries(idx.makers.flatMap(([id,brand])=>
    Object.entries(json('../../public/nuxt-review/review-catalog/'+id+'.json')).map(([m,[gid,name,period]])=>{
      const group=idx.groups.find(([g,b])=>g===gid && b===id);
      return [m,{brand,model:group[2],name,period}];
    })));
  for(const [id,x] of Object.entries(photos)){
    assert.equal(x.brand,models[id].brand,id);
    assert.equal(x.model,models[id].model,id);
    const buf=fs.readFileSync(new URL(x.photo,assetRoot));
    if(x.photo.startsWith('models/review-selected/')){
      assert.equal(buf.toString('ascii',8,16),'WEBPVP8L',id);
      assert.equal(buf[20],0x2f,id);
      const bits=buf.readUInt32LE(21);
      if(x.photo.includes('danawa-'))assert.deepEqual([(bits&16383)+1,((bits>>>14)&16383)+1],[360,180],id);
    }else assert.equal(buf.toString('hex',0,8),'89504e470d0a1a0a',id);
  }
  for(const [id,x] of Object.entries(mapping))assert.deepEqual(x,{...models[id],photo:photos[id].photo},id);
});
test('F44 그란쿠페에 G42 2도어 사진이 연결되지 않음',()=>{
  assert.match(photos[2258].photo,/danawa-3130\.webp$/);
});

test('동일 원장 사진을 연식과 차체가 다른 구세대에 재사용하지 않음',()=>{
  for (const [previous,current,source] of [
    [2254,2253,2749],[2290,72,430],[2279,77,442],[2572,1236,1485],
    [1041,2259,428],[970,2573,2744],[766,2314,824],[2614,1345,3125],[985,2606,466]
  ]) {
    assert.ok(photos[current]?.photo.endsWith('daangn-'+source+'.webp'));
    assert.notEqual(photos[previous]?.photo,photos[current].photo);
  }
  assert.ok(!photos[721]?.photo.endsWith('daangn-451.webp'));
});
