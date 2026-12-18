#!/usr/bin/env node
/**
 * ../data/minerals.json (모노레포의 data 폴더) 을 app/assets/minerals.json 으로 복사한다.
 * Metro 는 프로젝트 루트 밖의 파일을 번들하지 않으므로 복사본을 앱 안에 둔다.
 * 사용: npm run sync-data
 */
const fs = require('fs');
const path = require('path');

const src = path.resolve(__dirname, '..', '..', 'data', 'minerals.json');
const dst = path.resolve(__dirname, '..', 'assets', 'minerals.json');

if (!fs.existsSync(src)) {
  console.error(`원본이 없습니다: ${src}`);
  process.exit(1);
}
const text = fs.readFileSync(src, 'utf8');
let data;
try {
  data = JSON.parse(text);
} catch (e) {
  console.error('minerals.json 파싱 실패:', e.message);
  process.exit(1);
}
if (!Array.isArray(data)) {
  console.error('minerals.json 은 배열이어야 합니다.');
  process.exit(1);
}
const required = ['id', 'name_ko', 'name_en'];
const bad = data.filter((m) => !m || required.some((k) => typeof m[k] !== 'string'));
if (bad.length) {
  console.error(`필수 필드(id, name_ko, name_en)가 없는 항목 ${bad.length}개`);
  process.exit(1);
}
const ids = new Set();
for (const m of data) {
  if (ids.has(m.id)) console.warn(`경고: 중복 id ${m.id}`);
  ids.add(m.id);
}
fs.writeFileSync(dst, JSON.stringify(data, null, 2) + '\n');
console.log(`광물 ${data.length}종을 ${path.relative(process.cwd(), dst)} 로 복사했습니다.`);
