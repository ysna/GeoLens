# 광물 감별 서버 (Cloudflare Workers)

앱이 찍은 광물 사진(1~3장)과 사용자 관찰값을 받아 Claude(Anthropic API)에게 감별을 맡기고,
`docs/CONTRACT.md`에 적힌 JSON 형식으로 돌려주는 작은 서버입니다. 프레임워크 없이 TypeScript로 작성했습니다.

- `POST /identify`: 감별 (계약 문서와 같은 형식)
- `GET /health`: 상태 확인 (`{"ok":true,"minerals":<도감 광물 수>}`)

API 키는 서버에만 둡니다. 앱에는 넣지 않습니다. 앱은 `x-app-key` 헤더에 공유 키(APP_KEY)만 담아 보냅니다.

---

## 예성이를 위한 배포 순서

### 0. 준비물
- Node.js 20 이상
- Cloudflare 계정 (무료로 시작 가능)
- Anthropic API 키: <https://console.anthropic.com> → API Keys에서 발급합니다. 결제 수단을 등록하고 **월 사용 한도(Spend limit)도 꼭 설정해 두세요.**

### 1. 설치와 로그인
```bash
cd server
npm install
npx wrangler login        # 브라우저가 열리면 Cloudflare 계정으로 로그인
```

### 2. 비밀값 등록 (처음 한 번만)
```bash
npx wrangler secret put ANTHROPIC_API_KEY   # 프롬프트가 나오면 sk-ant-... 키를 붙여넣기
npx wrangler secret put APP_KEY             # 앱과 공유할 임의의 긴 문자열 (예: openssl rand -hex 24 결과)
```
- 비밀값은 `wrangler.toml`이나 git에 절대 넣지 마세요.
- 같은 APP_KEY 값을 앱 설정(앱 담당 쪽 환경변수)에도 넣어야 합니다. 맞지 않으면 401이 납니다.
- APP_KEY는 앱 안에 들어가므로 완벽한 보안 장치가 아니라 **남용을 막는 간단한 장치**입니다. 키가 유출되면 `wrangler secret put APP_KEY`로 바꾸고 앱도 업데이트하세요.

### 3. 배포
```bash
npm run deploy
```
배포가 끝나면 `https://mineral-identify.<계정이름>.workers.dev` 같은 주소가 출력됩니다. 이 주소를 앱의 서버 URL로 넣으세요.

배포 직전에 `../data/minerals.json`이 있으면 자동으로 읽어 `src/mineral-index.json`(id·이름 목록)을 만들고, AI가 도감과 같은 `id`를 돌려주게 합니다.
**도감 파일을 고쳤으면 다시 `npm run deploy`** 해야 반영됩니다. 파일이 없어도 배포는 되고, 그때 `id`는 영문명 슬러그로 추정됩니다.

### 4. 확인
```bash
curl https://<배포주소>/health
```

### 로컬에서 돌려보기
```bash
cp .dev.vars.example .dev.vars   # 파일을 열어 ANTHROPIC_API_KEY, APP_KEY 채우기 (.dev.vars는 커밋 금지)
npm run dev                      # http://localhost:8787
```

### 테스트
```bash
npm test            # vitest (Anthropic 호출은 가짜로 대체하므로 API 키·비용 없음)
npm run typecheck   # tsc --noEmit
```

---

## 설정값 (`wrangler.toml`의 `[vars]`)

| 이름 | 기본값 | 설명 |
|---|---|---|
| `MODEL` | `claude-sonnet-5-5` | 사용할 Claude 모델 |
| `EFFORT` | `medium` | 생각 깊이 `low`/`medium`/`high`. 낮을수록 빠르고 싸지만 정확도가 떨어질 수 있음 |
| `TIMEOUT_MS` | `55000` | AI 호출 전체 제한 시간(재시도 포함). 넘기면 502 + "시간이 너무 오래 걸렸습니다" |
| `ALLOWED_ORIGINS` | `*` | CORS 허용 출처(쉼표 구분). 네이티브 앱에는 상관없고 웹 빌드에만 의미 있음 |
| `RATE_LIMIT_PER_MIN` | `10` | 아래 메모리 방식 제한에서 쓰는 IP당 분당 횟수 |
| `FALLBACKS` | `on` | AI가 안전 분류기 때문에 거절하면 서버측 대체 모델로 다시 시도(지원 모델에서만) |

비밀값: `ANTHROPIC_API_KEY`, `APP_KEY` (위 2단계).

### 요청 제한(Rate limit) 방식
- `wrangler.toml`의 `[[ratelimits]]` 바인딩(`RATE_LIMITER`)을 씁니다. 기본값은 **IP당 60초에 10회**이고, 넘으면 429를 돌려줍니다.
  Cloudflare 데이터센터별로 세는 최선노력 방식이라 아주 정확하지는 않습니다.
- 바인딩을 쓸 수 없는 환경(일부 로컬 실행 등)에서는 Worker 메모리에 IP별로 셉니다. Worker 인스턴스가 여러 개 뜨거나 재시작되면 느슨해집니다.
- 더 엄격하게 막아야 하면 Cloudflare 대시보드의 WAF Rate Limiting 규칙이나 Durable Object를 쓰세요.

### 입력 검증
- 사진은 1~3장, base64 문자열입니다(`data:` 접두사가 있으면 서버가 떼어냄). 한 장에 디코딩 후 약 1.8MB까지(계약은 약 1.5MB), 요청 전체는 8MB까지 받습니다.
- 형식은 JPEG/PNG/WebP/GIF이며 파일 첫 바이트로 판별합니다.
- 관찰 항목은 문자열 또는 null이고 각 200자(메모는 500자)까지입니다.
- 오류는 `{ "error": { "code", "message" } }` 형식이고 메시지는 한국어입니다. 상태 코드는 400/401/429/502이며, 없는 주소는 404, 잘못된 메서드는 405(둘 다 code는 `bad_request`)입니다.

---

## AI 호출 방식 (개발자 참고)

- `POST https://api.anthropic.com/v1/messages`에 `x-api-key`와 `anthropic-version: 2023-06-01` 헤더를 붙여 직접 `fetch`합니다. SDK는 쓰지 않습니다.
- 사진을 이미지 블록으로, 관찰값을 텍스트로 보냅니다. 시스템 프롬프트에는 한국어 광물학자 지침과 도감 목록이 들어가며, 프롬프트 캐시를 씁니다.
- 응답 형식은 `report_identification` 도구 하나(`strict: true`, input_schema가 곧 응답 스키마)로 받습니다.
  **참고:** Claude Sonnet 5.5 / Opus 5.5는 도구 호출 강제(`tool_choice: {type:"tool"}`)를 400 오류로 거부합니다. 그래서
  `tool_choice: auto`에 프롬프트 지시를 더해 호출을 유도하고, 호출하지 않았으면 한 번 다시 시도합니다.
- 서버가 결과를 한 번 더 정리합니다. 확률은 0~100 정수로 자르고, 내림차순으로 정렬해 최대 3개만 남기며, 합이 100을 넘으면 비례해서 줄입니다.
  도감에 없는 `id`는 이름으로 찾아 고치고, 그래도 없으면 `null`로 둡니다. 도감에서 독성·방사성으로 표시된 광물이면 `safety` 경고를 보탭니다.
- Anthropic 429는 앱에 429로, 5xx·529·시간 초과·거절은 502 `upstream`으로 돌려줍니다. 일시 오류는 제한 시간 안에서 한 번 재시도합니다.

---

## 비용 대략 계산 (요청 1회당)

가정: `claude-sonnet-5-5`(입력 $2 / 출력 $10, 캐시 읽기 $0.10, 100만 토큰당), `EFFORT=medium`.
**가격은 바뀔 수 있으니 배포 전에 Anthropic 가격 페이지를 확인하세요.**

| 항목 | 토큰(대략) | 비용 |
|---|---|---|
| 사진 1장 (긴 변 1568px, 약 1.15MP) | 약 1,600 | $0.0032 |
| 사진 3장 | 약 4,800 | $0.0096 |
| 시스템 프롬프트 + 도감 목록 (~200종) | 약 4,000 | 캐시 적중 시 $0.0004, 미적중(5분 이상 요청이 없을 때) 시 약 $0.01 |
| 관찰 텍스트 | 약 200 | $0.0004 |
| 출력 (한국어 JSON + 내부 사고) | 약 1,500~3,000 | $0.015~0.03 |

- **사진 1장이면 약 $0.02(약 30원), 사진 3장이면 약 $0.03~0.045(약 45~65원)** 입니다.
- 하루 100회 쓰면 월 약 $60~130입니다. Anthropic 콘솔에서 월 한도를 걸어 두세요.
- 더 싸게 하려면 `EFFORT=low`로 바꾸거나 `MODEL=claude-haiku-5-5`(Sonnet의 약 1/20 가격)를 쓰면 됩니다. 정확도가 떨어질 수 있으니 실제 사진으로 비교해 보세요.
- Cloudflare Workers 무료 플랜은 하루 10만 요청입니다. 요청당 CPU 10ms 제한이 있는데, 큰 사진 3장을 검증할 때 넘을 수 있습니다.
  "CPU limit exceeded" 오류가 보이면 유료 플랜($5/월)으로 올리세요. AI 응답을 기다리는 시간은 CPU 시간에 들어가지 않습니다.
