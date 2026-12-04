# EON GAMES · Living Arcade

GitHub Pages에서 운영하는 정적 게임 포털입니다. 홈에서 게임을 고르거나 먹선 수련장에서 자동 대련을 구경하고 직접 조작할 수 있습니다.

## 로컬 실행

```sh
python build_site.py
python -m http.server 8000
```

[localhost:8000](http://localhost:8000/)에서 엽니다. 운영 주소는 [game-collection.moip.ai.kr](https://game-collection.moip.ai.kr/)입니다. GitHub Pages는 현재 `main` 루트와 기존 `CNAME`을 사용합니다. 사용자 지정 도메인과 GitHub Pages 프로젝트 하위 경로를 모두 지원합니다.

## 게임 목록 관리

`data/games.json`이 편집 원본입니다. 카드 추가 시 기존 항목의 형태를 따라 고유 ID, 한·영 이름, 플레이 URL, 장르, 설명, 특징을 입력합니다. 확인된 저장소가 있을 때 `repo`를 채웁니다. 조작법을 확인하지 못했으면 해당 배열을 비워 둘 수 있습니다. `assets/covers/<id>.webp`에 대표 아트를 추가한 다음 `python build_site.py`를 실행합니다. 카드용 640px 프리뷰도 갱신하려면 빌드 전에 `python tools/make_thumbnails.py`를 실행합니다. 빌드는 카드 수, 메인 화면, 안내 페이지, 이전·다음 링크, 캐시 목록과 버전을 갱신합니다.

한국어 카드를 기본으로 표시하고 영어 제목을 함께 보여 줍니다. EQ 오락실에서 가져온 영문 설명, 특징, 상태도 데이터에 수록합니다. 즐겨찾기와 최근 실행은 같은 브라우저에 저장됩니다. 기존 `skill`과 `games/skill.html`은 계속 사용합니다.

## 먹선 수련장

- 게임 영역이 보이면 자동 대련합니다. 화면을 클릭하거나 `직접 플레이`를 눌러 참여합니다. 동작 줄이기 설정에서는 직접 시작할 수 있습니다.
- PC에서는 게임 화면에 초점을 두고 A/D 또는 좌우 방향키로 이동합니다. Shift는 달리기, J는 공격, U는 강공격, K는 점프, L은 회피, P/Esc는 일시정지입니다.
- 모바일에서는 좌우 이동과 공격·점프·회피 버튼을 동시에 사용할 수 있습니다.
- 자동 대련은 최고 기록에 반영하지 않습니다. 직접 플레이에서 승리하면 다음 대련으로 진행하고, 패배하면 재도전할 수 있습니다. 소리는 기본 음소거입니다.

## PWA

서비스 워커가 포털과 상세 페이지를 먼저 준비하고 게임 아트와 수련장 리소스를 이어서 저장합니다. 저장이 완료되면 인터넷 연결 없이 수련장을 플레이할 수 있습니다. 외부 게임 사이트를 열려면 인터넷에 연결해야 합니다.

## 확인 명령

```sh
python build_site.py
python tests/catalog.py
node --test tests/combat.mjs
python tests/browser.py
```

카탈로그 테스트에 Pillow가 필요합니다. 브라우저 테스트에는 Playwright와 Chromium이 필요하며 `CHROMIUM_PATH`로 실행 파일을 지정할 수 있습니다. `--evidence` 옵션은 `review/`에 실제 스크린샷과 GIF를 저장합니다. `python tests/catalog.py --eq ../enter`로 EQ main의 데이터와 WebP 바이트를 대조할 수 있습니다. 출처는 [ASSET_CREDITS.md](ASSET_CREDITS.md), 테스트 범위는 [VALIDATION.md](VALIDATION.md)에 기록합니다.
