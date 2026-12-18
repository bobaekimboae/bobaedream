#!/usr/bin/env node
// 차량 리뷰 샘플 50건(화면 확인용 가상 값) → data/boards/vehicle-review.csv
// 2026-12-18 개편: 차마다 실제 성격에 맞춘 항목 점수(0.5~5.0, 0.5 단위) + 리뷰마다 만족도 차이,
// 종합 점수 = 필수 항목 평균(동처띠 「선택한 필수 항목의 평균」, 시트 「동처띠 차량 리뷰 별점 사전」 요약 탭),
// 본문은 점수에서 좋은 점·아쉬운 점을 뽑아 매번 다르게 만든다. 숫자·문장은 모두 가상이다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inventory = JSON.parse(fs.readFileSync(path.join(root, 'data/inventory/seoul-autogallery-cars.json'), 'utf8'));
const cars = inventory.cars.filter((car) => car.id >= 1 && car.id <= 23).sort((a, b) => a.id - b.id);
const modelIds = {
  1: 'sag-01-m3', 2: 'sag-02-taycan', 3: 'sag-03-gls', 4: 'sag-04-glc', 5: 'sag-05-eclass', 6: 'sag-06-rx',
  7: 'sag-07-sclass', 8: 'sag-08-gla', 9: 'sag-09-defender', 10: 'sag-10-7series', 11: 'sag-11-eclass',
  12: 'sag-12-cls', 13: 'sag-13-sclass', 14: 'sag-14-4series', 15: 'sag-15-sclass', 16: 'sag-16-flying-spur',
  17: 'sag-17-ftype', 18: 'sag-18-defender', 19: 'sag-19-macan', 20: 'sag-20-sclass', 21: 'sag-21-avante',
  22: 'sag-22-carnival', 23: 'sag-23-maybach',
};
// 차급 이름 = src/prototype/dealer-page/vehicle-review-data.ts reviewSeedVehicles.benchmark 의 「평균」 앞부분
const segments = {
  1: '고성능 세단', 2: '고성능 전기 세단', 3: '대형 SUV', 4: '중형 SUV', 5: '준대형 세단', 6: '하이브리드 SUV', 7: '대형 세단',
  8: '고성능 소형 SUV', 9: '대형 SUV', 10: '대형 세단', 11: '올드 세단', 12: '4도어 쿠페', 13: '대형 세단', 14: '고성능 쿠페',
  15: '대형 세단', 16: '럭셔리 세단', 17: '스포츠 쿠페', 18: '대형 SUV', 19: '스포츠 SUV', 20: '대형 세단', 21: '준중형 세단',
  22: '대형 MPV', 23: '최상위 럭셔리 세단',
};
const logoSlugs = { BMW: 'bmw', 벤츠: 'mercedes-benz', 포르쉐: 'porsche', 랜드로버: 'land-rover', 렉서스: 'lexus', 벤틀리: 'bentley', 재규어: 'jaguar', 현대: 'hyundai', 기아: 'kia' };
const authors = ['드라이브로그', '차생활연구소', '주말오너', '매일출근러', '패밀리카유저', '모터다이어리', '서울드라이버', '로드테스터', '와인딩러', '장거리출장러', '초보오너', '세차하는아빠'];
const locations = ['서울', '경기', '인천', '부산', '대구', '대전', '광주', '울산'];

// 항목 이름 = vehicle-review-data.ts ratingCategories 의 한국어 이름(목록 막대가 이름으로 묶는다)
const L = { exterior: '외관', interior: '실내', space: '공간', features: '편의·안전 사양', power: '동력·핸들링', fuel: '연비', driving: '주행감', range: '주행거리·전비', adas: '주행 보조', cockpit: '인포테인먼트' };
const ICE = ['exterior', 'interior', 'space', 'features', 'power', 'fuel'];
const EV = ['exterior', 'interior', 'space', 'features', 'driving', 'range'];
const EV_OPT = ['adas', 'cockpit'];

// 차 성격(기본 점수): 차마다 강점과 약점이 다르게
const base = {
  1: { exterior: 4.5, interior: 4, space: 3, features: 4, power: 5, fuel: 1.5 },
  2: { exterior: 4.5, interior: 4, space: 2.5, features: 4, driving: 5, range: 2.5, adas: 3.5, cockpit: 3 },
  3: { exterior: 4, interior: 4.5, space: 5, features: 4.5, power: 4, fuel: 1.5 },
  4: { exterior: 4.5, interior: 4, space: 3, features: 4, power: 3.5, fuel: 3 },
  5: { exterior: 4, interior: 4.5, space: 3.5, features: 4.5, power: 3.5, fuel: 3.5 },
  6: { exterior: 3.5, interior: 4, space: 3.5, features: 4, power: 3, fuel: 4.5 },
  7: { exterior: 4, interior: 5, space: 4.5, features: 4.5, power: 3.5, fuel: 4 },
  8: { exterior: 3.5, interior: 3, space: 2, features: 3, power: 4.5, fuel: 2 },
  9: { exterior: 4.5, interior: 3, space: 2, features: 3, power: 3.5, fuel: 2.5 },
  10: { exterior: 3, interior: 4.5, space: 5, features: 4.5, power: 4, fuel: 2.5 },
  11: { exterior: 2.5, interior: 2.5, space: 3.5, features: 1.5, power: 2.5, fuel: 2.5 },
  12: { exterior: 4.5, interior: 4, space: 3, features: 4, power: 4, fuel: 3 },
  13: { exterior: 4, interior: 5, space: 5, features: 5, power: 4, fuel: 2.5 },
  14: { exterior: 3, interior: 4, space: 3, features: 4, power: 4.5, fuel: 3 },
  15: { exterior: 4, interior: 5, space: 5, features: 5, power: 4, fuel: 2.5 },
  16: { exterior: 4.5, interior: 5, space: 4.5, features: 4.5, power: 4.5, fuel: 1.5 },
  17: { exterior: 5, interior: 2.5, space: 1.5, features: 2.5, power: 4.5, fuel: 2 },
  18: { exterior: 4.5, interior: 3, space: 4, features: 3.5, power: 3.5, fuel: 2.5 },
  19: { exterior: 3.5, interior: 3, space: 2.5, features: 3, power: 4, fuel: 3.5 },
  20: { exterior: 4, interior: 5, space: 5, features: 4.5, power: 4, fuel: 3 },
  21: { exterior: 3.5, interior: 3, space: 3.5, features: 3.5, power: 2.5, fuel: 4.5 },
  22: { exterior: 3, interior: 3.5, space: 5, features: 3.5, power: 2.5, fuel: 2 },
  23: { exterior: 4.5, interior: 5, space: 5, features: 5, power: 4, fuel: 1.5 },
};

// 리뷰마다 만족도 차이(오너 성향): 같은 차라도 점수가 갈린다
const moods = [0, -0.5, 0.5, -1.5, 0, 0, 0.5, -1, 0.5, -0.5, 0.5, 0];
const noise = (i, k) => ((i * 7 + k * 13) % 5) * 0.5 - 1; // -1 ~ +1
const clamp = (s) => Math.min(5, Math.max(0.5, Math.round(s * 2) / 2));

// 항목별 문장(좋음 / 아쉬움): 목록 키워드 칩이 본문 낱말로 잡히게 쓴다
const good = {
  exterior: '디자인은 주차장에서도 눈에 띌 만큼 멋있습니다',
  interior: '실내 마감이 고급스럽고 시트도 편안합니다',
  space: '2열과 트렁크 공간이 넉넉해 짐 싣기 편합니다',
  features: '옵션이 풍부해서 편의 사양은 부족함이 없습니다',
  power: '가속이 시원하고 코너에서 핸들링이 안정적입니다',
  fuel: '연비가 기대보다 좋아 유지비 부담이 적습니다',
  driving: '승차감이 부드럽고 고속에서도 정숙합니다',
  range: '한 번 충전으로 출퇴근 일주일은 충분히 버팁니다',
  adas: '고속도로 주행 보조가 똑똑해서 장거리가 편합니다',
  cockpit: '화면 반응이 빠르고 메뉴가 쓰기 쉽습니다',
};
const bad = {
  exterior: '디자인은 솔직히 호불호가 갈릴 것 같습니다',
  interior: '실내 플라스틱 마감은 가격에 비해 아쉽습니다',
  space: '뒷좌석과 트렁크가 좁아 가족용으로는 부족합니다',
  features: '요즘 차에 비하면 옵션이 빈약한 편입니다',
  power: '추월할 때 힘이 부족하고 핸들링이 둔합니다',
  fuel: '시내 연비가 나빠 주유비 부담이 큽니다',
  driving: '노면이 거친 길에서는 승차감이 딱딱하고 소음이 들어옵니다',
  range: '겨울에는 주행거리가 눈에 띄게 줄어 충전이 불안합니다',
  adas: '차선 유지 보조가 자주 풀려서 믿고 쓰기 어렵습니다',
  cockpit: '내비 반응이 느리고 메뉴가 복잡합니다',
};
const contexts = [
  '출퇴근과 주말 나들이에 주로 탑니다.',
  '도심 정체 구간과 고속도로를 번갈아 다닙니다.',
  '가족 여행으로 장거리를 자주 다녔습니다.',
  '주말마다 와인딩 코스를 달려 봤습니다.',
  '출장으로 한 달에 2천 km 이상 탑니다.',
  '시승 센터에서 하루 동안 타 봤습니다.',
];
const verdicts = { high: '전체적으로 만족하고 다시 사도 이 차를 고를 것 같습니다.', mid: '장단점이 분명해서 용도에 맞는지 먼저 따져 보시길 권합니다.', low: '기대가 컸던 만큼 실망도 커서 다음 차는 다른 모델을 볼 생각입니다.' };
const titleBy = { high: ['만족도 높은 실사용 후기', '타 보니 왜 비싼지 알겠네요', '장거리까지 만족한 후기'], mid: ['장단점 분명한 솔직 후기', '사기 전에 알았으면 한 점', '1년 타 본 솔직한 평가'], low: ['기대보다 아쉬웠던 후기', '이 부분은 꼭 시승해 보세요', '다시 산다면 고민할 것 같아요'] };

function powertrainOf(car) {
  if (car.fuel === '전기') return 'ev';
  if (car.fuel === '하이브리드') return 'hybrid';
  return 'ice';
}

const headers = ['id','category','title','summary','body','source','sourceUrl','author','publishedAt','thumbnail','images','views','comments','likes','tags','reviewId','modelId','brand','model','trim','powertrain','rating','owner','ownershipLabel','benchmark','location','ratings','brandLogo','embed'];
const csv = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;

const rows = Array.from({ length: 50 }, (_, index) => {
  const car = cars[index % cars.length];
  const variant = Math.floor(index / cars.length);
  const key = `sag-${String(car.id).padStart(2, '0')}`;
  const powertrain = powertrainOf(car);
  const required = powertrain === 'ev' ? EV : ICE;
  const optional = powertrain === 'ev' ? EV_OPT : [];
  const mood = moods[index % moods.length];
  const scoreOf = (k, j) => clamp(base[car.id][k] + mood + (j % 3 === 0 ? noise(index, j) * 0.5 : 0));
  const req = required.map((k, j) => [k, scoreOf(k, j)]);
  const opt = optional.filter((_, j) => (index + j) % 2 === 0).map((k, j) => [k, scoreOf(k, j + 6)]);
  // 종합 = 필수 항목 평균(선택 항목은 막대에만 쓴다)
  const rating = req.reduce((s, [, v]) => s + v, 0) / req.length;
  const level = rating >= 4 ? 'high' : rating >= 3 ? 'mid' : 'low';
  const sorted = [...req].sort((a, b) => b[1] - a[1]);
  const pros = sorted.filter(([, v]) => v >= 3.5).slice(0, 2).map(([k]) => good[k]);
  const cons = [...sorted].reverse().filter(([, v]) => v <= 3).slice(0, level === 'low' ? 2 : 1).map(([k]) => bad[k]);
  const context = contexts[(index + variant * 2) % contexts.length];
  const owner = index % 4 !== 3;
  const months = 3 + index % 21;
  const body = [owner ? `${months}개월째 타고 있고 ${context}` : contexts[5], pros.length ? `${pros.join('. ')}.` : '', cons.length ? `다만 ${cons.join('. ')}.` : '', verdicts[level]].filter(Boolean).join(' ');
  const titles = titleBy[level];
  const title = `${car.maker} ${car.model} ${titles[(index + variant) % titles.length]}`;
  const photoStart = (variant * 2) % 5;
  const images = [0, 1, 2].map((offset) => `../%61ssets/cars/seoul-autogallery-v01/${key}-${((photoStart + offset) % 5) + 1}.webp`);
  return {
    id: 9200001 + index,
    category: owner ? '실소유자' : '시승 리뷰',
    title,
    summary: body.split('. ')[0] + '.',
    body,
    source: '보배드림',
    sourceUrl: '',
    author: authors[index % authors.length],
    publishedAt: `2026-10-${String(16 - (index % 15)).padStart(2, '0')}T${String(8 + index % 12).padStart(2, '0')}:${String(index * 7 % 60).padStart(2, '0')}:00+09:00`,
    thumbnail: images[0],
    images: images.join('|'),
    views: 240 + index * 37,
    comments: 2 + (index * 3) % 24,
    likes: level === 'low' ? 3 + (index * 5) % 40 : 12 + (index * 7) % 89,
    tags: `${owner ? '실소유자' : '시승'}|${powertrain === 'ev' ? '전기차' : powertrain === 'hybrid' ? '하이브리드' : '내연기관'}`,
    reviewId: `review-${key}-${variant + 1}`,
    modelId: modelIds[car.id],
    brand: car.maker,
    model: car.model,
    trim: `${car.year} ${car.trim}`,
    powertrain,
    rating: rating.toFixed(2),
    owner,
    ownershipLabel: owner ? `보유 ${months}개월` : '시승 리뷰',
    // 차급 이름만 둔다. 차급 평균은 화면이 실제 리뷰로 계산한다(고정 숫자 금지).
    benchmark: segments[car.id],
    location: locations[index % locations.length],
    ratings: [...req, ...opt].map(([k, score]) => `${L[k]} ${score.toFixed(1)}`).join('|'),
    brandLogo: `../%61ssets/brand/kr/${logoSlugs[car.maker]}.png`,
    embed: '',
  };
});

const output = [headers.join(','), ...rows.map((row) => headers.map((header) => csv(row[header])).join(','))].join('\n') + '\n';
fs.writeFileSync(path.join(root, 'data/boards/vehicle-review.csv'), output, 'utf8');
const ratings = rows.map((r) => Number(r.rating));
const under = ratings.filter((r) => r < 3.5).length;
console.log(`vehicle-review fixtures: ${rows.length} · 3.5 미만 ${under}건(${Math.round((under / rows.length) * 100)}%) · 최저 ${Math.min(...ratings).toFixed(2)} · 최고 ${Math.max(...ratings).toFixed(2)} · 본문 서로 다름 ${new Set(rows.map((r) => r.body)).size}/${rows.length}`);
