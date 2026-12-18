# 광물 감별기 (모바일 앱)

카메라로 광물 표본을 찍으면 서버(`POST /identify`)가 후보 광물을 알려 주는 Expo(React Native) 앱입니다.
서버·데이터와의 약속은 [`../docs/CONTRACT.md`](../docs/CONTRACT.md)에 있습니다.

- Expo SDK 58 · React Native 0.88 · TypeScript · expo-router
- 화면: 촬영 → 관찰값(선택) → 결과 / 기록 / 도감(오프라인)
- 기록은 기기 안(SQLite + 앱 문서 폴더 썸네일)에만 저장됩니다.

## 폴더 구조

```
src/app/(tabs)/index.tsx         촬영 (카메라 + 갤러리, 최대 3장)
src/app/(tabs)/history.tsx       기록 목록
src/app/(tabs)/encyclopedia.tsx  도감 검색
src/app/observe.tsx              관찰값 입력 (조흔색·경도·자성·무게감·산 반응·메모)
src/app/result.tsx               이미지 압축 → 서버 요청 → 결과 표시 → 기록 저장
src/app/record/[id].tsx          기록 상세
src/app/mineral/[id].tsx         도감 상세
src/lib/                         API, 응답 정리(normalize), 이미지 처리, 기록 저장소, 도감 검색
assets/minerals.json             번들된 도감 데이터 (npm run sync-data 로 갱신)
app.config.ts                    앱 이름·번들 ID·권한 문구 등 스토어 설정
eas.json                         EAS 빌드/제출 프로필
```

## 1. 로컬에서 실행 (Expo Go)

준비물: Node.js 22 이상, 휴대폰에 **Expo Go** 앱 (App Store / Google Play).

```bash
cd app
npm install
cp .env.example .env      # 값 채우기 (아래 참고)
npm run sync-data         # ../data/minerals.json 이 있으면 도감 데이터 갱신
npx expo start            # QR 코드를 Expo Go(안드로이드) 또는 카메라 앱(iOS)으로 스캔
```

- PC와 휴대폰이 같은 Wi‑Fi에 있어야 합니다. 안 되면 `npx expo start --tunnel`.
- 이 앱이 쓰는 모듈(expo-camera, expo-image-picker, expo-image-manipulator, expo-sqlite, expo-file-system)은
  모두 Expo Go에 들어 있어 개발 빌드 없이 실행됩니다.
- 웹(`npm run web`)도 확인용으로 동작합니다(기록은 localStorage에 저장).

### 환경 변수

| 이름 | 설명 |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | 감별 서버 주소, 끝에 `/` 없이. 예: `https://mineral-api.example.com`. 폰에서 PC의 로컬 서버를 쓸 땐 `http://<PC의 LAN IP>:<포트>` |
| `EXPO_PUBLIC_APP_KEY` | 서버의 `APP_KEY`와 같은 값. `x-app-key` 헤더로 보냅니다. |

`EXPO_PUBLIC_` 로 시작하는 값은 **앱 번들 안에 그대로 들어가므로 비밀이 아닙니다.** 남용을 줄이는 간단한 장치일 뿐이니,
진짜 비밀(Claude/OpenAI API 키 등)은 절대 앱에 넣지 말고 서버에만 두세요.

### 자주 쓰는 명령

```bash
npm run typecheck   # tsc --noEmit
npm test            # jest (응답 정리·기록 저장소·도감 검색 테스트)
npm run doctor      # expo-doctor
npm run sync-data   # ../data/minerals.json → assets/minerals.json
```

## 2. 스토어 배포 준비 (예성 님 계정으로)

배포는 **EAS**(Expo Application Services)로 클라우드에서 빌드·제출합니다. Mac이나 Android Studio 없이도 됩니다.
이 저장소에는 어떤 인증 정보도 들어 있지 않습니다. 모든 인증서·키는 예성 님의 계정에서 EAS가 만들어 보관합니다.

### 2-1. 필요한 계정

- **Expo 계정** (무료): https://expo.dev/signup
- **Apple Developer Program** (연 USD 99): https://developer.apple.com/programs/ — iOS 배포용
- **Google Play Console** (1회 USD 25): https://play.google.com/console — Android 배포용

### 2-2. 반드시 바꿔야 할 값 (`TODO` 표시)

`app.config.ts`:

- `BUNDLE_ID = 'com.example.mineralid'` → 본인 소유의 고유 ID로 변경 (예: `kr.yeseong.mineralid`).
  iOS `bundleIdentifier`와 Android `package`에 같이 쓰입니다. **스토어에 한 번 올리면 바꿀 수 없습니다.**
- `EAS_PROJECT_ID` → 아래 `eas init` 후 생성된 ID (또는 환경변수 `EAS_PROJECT_ID`)
- `OWNER` → (선택) Expo 계정/조직 이름
- 아이콘(`assets/images/icon.png`, `android-icon-*.png`)과 스플래시(`splash-icon.png`)는 템플릿 기본 이미지입니다. 실제 이미지로 교체하세요.
- 버전: `VERSION`(사용자에게 보이는 버전, 예 `1.0.1`)은 직접 올리고, 빌드 번호는 `eas.json`의
  `appVersionSource: "remote"` + `autoIncrement` 설정으로 EAS가 자동으로 올립니다.

`eas.json`의 `submit.production.ios`에는 나중에 App Store Connect 앱 ID(`ascAppId`)를 넣을 수 있습니다(없으면 `eas submit`이 물어봅니다).

### 2-3. 처음 한 번

```bash
npm install -g eas-cli          # 또는 npx eas-cli@latest <명령>
eas login                       # 예성 님의 Expo 계정
eas init                        # 프로젝트 생성 → projectId 를 app.config.ts 에 반영
```

서버 주소/키는 EAS 환경 변수로 넣습니다(eas.json 의 각 프로필은 `environment` 로 연결됨):

```bash
eas env:create --environment production --name EXPO_PUBLIC_API_URL --value https://<서버주소> --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_APP_KEY --value <APP_KEY> --visibility plaintext
# preview / development 환경에도 같은 방식으로 추가
```

### 2-4. 빌드

```bash
eas build -p ios --profile production       # App Store 용 (.ipa)
eas build -p android --profile production   # Google Play 용 (.aab)
```

- `preview` 프로필: 내부 테스트용 (Android는 바로 설치 가능한 `.apk`)
- `development` 프로필: 개발 빌드(expo-dev-client) — Expo Go에 없는 네이티브 모듈을 추가했을 때만 필요
- iOS 첫 빌드 때 EAS가 Apple 계정 로그인을 요청하고 인증서·프로비저닝 프로파일을 자동으로 만듭니다.

### 2-5. 제출

```bash
eas submit -p ios --profile production       # App Store Connect → TestFlight
eas submit -p android --profile production   # Google Play (internal 트랙, draft)
```

- **iOS**: App Store Connect에서 앱을 먼저 만들고(번들 ID 일치), TestFlight로 확인 후 심사 제출.
  개인정보 처리방침 URL과 "앱 개인정보(데이터 수집)" 항목이 필요합니다. 사진이 서버(및 AI API)로 전송되므로 그 내용을 적어야 합니다.
- **Android**: Google Play 정책상 **첫 번째 AAB는 Play Console에서 직접 업로드**해야 할 수 있습니다.
  이후부터는 `eas submit`이 Google 서비스 계정 키(Play Console에서 발급, EAS에 업로드)로 자동 제출합니다.
  키 파일은 이 저장소에 커밋하지 마세요.

### 2-6. ⚠️ Google Play 신규 개인 계정: 비공개 테스트 12명 · 14일

2023년 11월 이후 만든 **개인(Personal) 개발자 계정**은 프로덕션(전체 공개) 출시 전에

1. **비공개 테스트(Closed testing)** 트랙에 앱을 올리고,
2. **테스터 12명 이상**이 옵트인한 상태를
3. **14일 연속** 유지해야

프로덕션 출시 신청을 할 수 있습니다. (조직 계정은 해당 없음. 기준은 바뀔 수 있으니 Play Console 안내를 확인하세요.)

준비 팁:
- 테스터 12명 이상의 Google 계정(Gmail)을 미리 모으세요. 이메일 목록 또는 Google 그룹으로 추가합니다.
- 테스터는 옵트인 링크로 참여 → Play 스토어에서 설치 → 14일 동안 참여 상태 유지(중간에 나가면 다시 계산될 수 있음).
- `eas.json`의 `submit.production.android.track`을 `"alpha"`(비공개 테스트)로 바꾸거나, Play Console에서 internal → closed로 승격하세요.
- 14일이 지나면 Play Console에서 "프로덕션 액세스 신청" 설문(테스트 내용, 피드백 반영 등)을 작성합니다.

## 3. 알려진 제약 / TODO

- 사진만으로는 광물을 확정할 수 없습니다. 앱은 모든 결과 화면에 이 안내를 표시합니다.
- `assets/minerals.json`은 3종짜리 임시 데이터입니다. 실제 데이터가 `../data/minerals.json`에 생기면 `npm run sync-data`.
- 관찰값 선택지 문자열(`src/lib/observations.ts`)은 서버 프롬프트와 같아야 합니다. 바꿀 때는 서버도 같이 바꾸세요.
