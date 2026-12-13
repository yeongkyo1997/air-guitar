# Air Guitar

웹캠 앞에서 양손으로 기타 현을 만들고 연주하는 브라우저 앱입니다.

**▶ 바로 해보기: https://yeongkyo1997.github.io/air-guitar/**

설치할 것은 없습니다. 웹캠이 있는 컴퓨터의 브라우저에서 열고 "카메라 켜고 시작"을 누르세요. 소리가 나니 스피커를 켜 두세요.

## 연주 방법

1. **집어 늘리기**: 양손의 엄지와 검지를 붙여 현을 집고 벌립니다. 늘린 길이로 근음(가깝게 C → C# → D → … → B 멀리)을, 기울기로 장·단조(수평이면 장조, 기울이면 단조)를 고릅니다. 12근음 × 장·단조 24개 코드를 쓸 수 있습니다.
2. **고정**: 원하는 코드가 나오면 엄지와 검지를 벌립니다. 현이 그 자리에 남습니다. 다시 집으면 현을 더 만들 수 있고, 현마다 자기 코드를 가집니다.
3. **치기**: 검지 손끝으로 현을 가로지르면 그 현의 코드가 울리고 현이 떨립니다.
4. **지우기**: 손을 편 채 박수를 치면 모든 현이 사라집니다.

## 동작 방식

- 손 추적: [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker)가 브라우저 안에서 돌아갑니다. 카메라 영상은 서버로 보내지 않습니다.
- 소리: 음원 파일 없이 Web Audio로 합성합니다. 기타는 Karplus-Strong 현 합성에 오버드라이브를 걸고, 박수는 노이즈 버스트로 만듭니다.

## 개발

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # vitest
npm run build      # 타입 검사 후 dist/ 빌드
```

`main`에 푸시하면 GitHub Actions가 테스트와 빌드를 거쳐 GitHub Pages에 배포합니다.
