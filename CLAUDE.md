# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트

웹캠 앞에서 양손 엄지·검지로 기타 현(한 줄)을 집어 늘리고(길이로 코드가 정해짐), 엄지·검지를 벌리면 현이 그 자리에 고정되며(여러 개 쌓임), 이후 손끝으로 현을 가로지르면 그 현의 코드가 울리고, 박수를 치면 모든 현이 사라지는 브라우저 앱. Vite + TypeScript, 손 추적은 MediaPipe HandLandmarker, 소리는 Web Audio 합성(음원 파일 없음).

## 명령

- `npm run dev` — 개발 서버. 카메라 권한 때문에 localhost(또는 HTTPS)에서만 동작한다
- `npm test` — vitest 전체 실행. 한 파일만: `npx vitest run src/chords.test.ts`, 한 테스트만: `npx vitest run -t "경계를 살짝"`
- `npm run typecheck` — `tsc --noEmit`
- `npm run build` — 타입 검사 후 `dist/`로 빌드
- 배포: `main`에 푸시하면 `.github/workflows/deploy.yml`이 테스트·빌드 후 GitHub Pages(https://yeongkyo1997.github.io/air-guitar/)에 올린다. 하위 경로에서 서비스되므로 `vite.config.ts`의 `base: './'`를 유지한다

## 구조

상태(`main.ts`의 `run`): 고정된 현 목록 `fixed`와 늘리는 중인 현 `stretch`(없거나 하나). 양손 집기 → `stretch` 시작(두 집은 지점 = 엄지·검지 끝 중점, 길이로 코드 구간 결정) → 한 손이라도 엄지·검지를 벌리거나 손이 사라지면 `fixed`에 추가(기존 현은 유지) → 검지 손끝이 고정된 현을 가로지르면 그 현의 코드를 스트럼 → 박수(`ClapDetector`)면 `fixed` 비움. `main.ts`가 requestAnimationFrame 루프에서 이 판정과 그리기를 돌린다.

- 순수 로직(테스트 대상): `gesture.ts`(집기 판정·집은 지점·거리·박수 감지, 정규화 좌표), `chords.ts`(거리 → 코드 구간), `fretboard.ts`(손끝 이동이 현 선분을 가로질렀는지 판정, 프레임 간 손 짝짓기, 픽셀 좌표). 판정 규칙을 바꿀 때는 여기에 두어 테스트 가능하게 유지한다.
- 집기는 `PINCH_ON`/`PINCH_OFF` 두 임계값(엄지–검지 거리 ÷ 손 크기)으로 히스테리시스를 둔다. 코드 구간도 `zoneFor` 히스테리시스로 경계 떨림을 막는다.
- 코드 선택: 현 길이 → `zoneFor`로 12근음 구간(`ROOTS`, 화면 세로 길이 단위 `DEFAULT_ZONES.min/max`), 현 기울기 → `qualityFor`로 장·단조(수평 장조, `MINOR_ON_DEG`/`MINOR_OFF_DEG` 히스테리시스). `chordAt(root, quality)`이 보이싱을 만든다: 개방현 모양(`OPEN_SHAPES`)이 있으면 그것, 없으면 E 모양·A 모양 바레 중 낮은 프렛. 현 하나는 선분 한 줄이고 고정 시점의 코드를 가진다. 치면 `Guitar.strum`이 코드 전체를 다운/업 번갈아 스트럼한다.
- 오작동 방지 장치는 `main.ts` 상단 상수에 모여 있다: 고정 직후 연주 금지(`FIX_SETTLE_MS`), 재트리거 간격(`RETRIGGER_MS`), 늘리는 중 손 유실 유예(`LOST_GRACE_MS`). 현 양 끝 8%에서의 교차는 `crosses`가 무시한다.
- 박수 판정 조건(`ClapDetector`): 두 손바닥 중심이 손 크기의 `FAR`배 이상 떨어져 있다가 `WINDOW_MS` 안에, 평균 `MIN_SPEED`(손 크기/초) 이상으로, 높이 차 `MAX_DY` 이하인 채 `NEAR`배 이하로 모이면 박수. 맞닿는 순간 MediaPipe가 한 손을 놓치는 경우가 많아, 같은 조건으로 다가오던 중 `LOST_MS` 안에 한 손이 사라져도 박수로 본다. 오인식이 잦으면 `MIN_SPEED`/`MAX_DY`부터 조정한다. 손바닥을 마주 세우면 옆모습이라 엄지·검지가 겹쳐 보이므로 집기 제외는 `PINCH_ON` 기준이고, 현 늘리기 시작 판정이 `main`에서 박수보다 먼저 온다.
- 박수가 감지되면 `clap-sound.ts`(노이즈 버스트 합성, 기타 체인을 거치지 않고 바로 출력)로 소리를 내고, `effects.ts`가 박수 위치의 충격파·불꽃·섬광과 사라지는 현이 끊어져 떨어지는 애니메이션을 그린다. 현 데이터는 즉시 지워지고 애니메이션은 `Effects`가 복사본으로만 그린다.
- MediaPipe는 손 순서를 프레임마다 보장하지 않으므로, 연주 판정은 `matchPrevious`로 직전 손끝과 가장 가까운 것끼리 짝지어 이동 경로를 만든다.
- `guitar.ts`: 음마다 Karplus-Strong 파형을 `AudioBuffer`로 미리 만들어 캐시하고, 오버드라이브(WaveShaper tanh) → 캐비닛 로우패스 → 마스터 게인으로 보낸다. 새로 치면 이전 소리를 짧게 끊는다. `strings-view.ts`는 친 현의 감쇠 떨림을 그린다.
- 손 추적·판정은 새 비디오 프레임에서만, 그리기는 매 rAF 프레임마다 한다.
- `AudioContext`는 시작 버튼 클릭 핸들러 안에서 만들어야 한다(브라우저 자동재생 정책).
- MediaPipe wasm은 jsDelivr CDN, 모델(`hand_landmarker.task`)은 Google Storage에서 런타임에 받는다. `hands.ts`의 `WASM_URL` 버전은 `package.json`의 `@mediapipe/tasks-vision` 버전과 맞춰야 한다.
- 비디오와 캔버스는 CSS `scaleX(-1)`로 좌우 반전(거울 모드)해서 보여준다. 랜드마크 좌표 자체는 반전하지 않는다. 그래서 캔버스에 글자를 그릴 때는 `drawLabel`처럼 그 자리에서 `scale(-1, 1)`로 다시 뒤집어야 바로 읽힌다.
