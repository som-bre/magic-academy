# 루멘가드 온라인 배포

화면(index.html, game.js, art/)은 어디서든 올릴 수 있지만, 게임 서버(server.js)는
계속 켜져 있어야 한다. 웹소켓 연결, 초당 10번 도는 몬스터 루프, 저장 파일 때문이다.
그래서 Vercel에는 화면만 올리고 서버는 Render에 둔다.

```
플레이어 브라우저 ──화면──▶ Vercel (lumengard.vercel.app)
                 └─wss──▶ Render (lumengard-xxxx.onrender.com/ws) ── /data/saves.json
```

## 1. GitHub에 올리기

1. github.com에서 빈 저장소 `lumengard`를 만든다 (README 추가하지 않기, 비공개 가능).
2. 이 폴더에서:

```bash
git remote add origin https://github.com/<내 아이디>/lumengard.git
```

```bash
git push -u origin main
```

비밀번호 대신 GitHub 토큰을 물어볼 수 있다. GitHub Desktop의 "Add existing repository"
로 이 폴더를 열고 Publish 해도 된다.

`data/`(저장 파일)와 `node_modules/`는 올라가지 않는다.

## 2. Render에 서버 올리기

1. render.com에 GitHub 계정으로 로그인.
2. New → Blueprint → `lumengard` 저장소 선택. `render.yaml`대로 서버가 만들어진다
   (Docker, 싱가포르, Starter 플랜 + 1GB 디스크 `/data`, 월 약 7달러).
3. 배포가 끝나면 주소가 생긴다. 예: `https://lumengard-xxxx.onrender.com`
   이 주소만으로도 게임 전체가 돌아간다 (서버가 화면도 같이 보낸다).

무료 플랜은 디스크를 붙일 수 없어서, 서버가 잠들거나 다시 배포될 때 저장이 날아간다.
테스트만 할 거면 render.yaml의 `plan: starter`를 `plan: free`로 바꾸고 `disk:` 부분을 지운다.

## 3. 화면이 Render 서버를 보게 하기

`config.js`:

```js
export const SERVER_URL = 'wss://lumengard-xxxx.onrender.com/ws';
```

커밋하고 push.

## 4. Vercel에 화면 올리기

1. vercel.com → Add New → Project → `lumengard` 저장소 Import.
2. Framework Preset은 Other, 나머지는 그대로 두고 Deploy (`vercel.json`이 설정을 갖고 있다).
3. 주소가 생긴다. 예: `https://lumengard.vercel.app`

## 5. 다른 사이트에서 서버에 붙지 못하게 막기

Render → 서비스 → Environment에 추가:

```
ALLOWED_ORIGINS = https://lumengard.vercel.app
```

(여러 개면 쉼표로 구분. Render 자기 주소는 항상 허용된다.)

## 서버 환경 변수

| 이름 | 기본값 | 뜻 |
|---|---|---|
| `PORT` | 4300 (Docker에선 8080) | 서버 포트 |
| `DATA_DIR` | `./data` (Docker에선 `/data`) | saves.json 위치 |
| `ALLOWED_ORIGINS` | 비어 있음 = 모두 허용 | 접속을 허락할 화면 주소 |
| `MAX_PLAYERS` | 60 | 동시 접속 한도 |

`fly.toml`은 Fly.io(도쿄)로 옮기고 싶을 때 쓸 수 있다.
