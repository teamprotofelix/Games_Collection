# 이미지와 라이브러리 출처

## EQ 오락실 카드

[teamprotofelix/enter의 main](https://github.com/teamprotofelix/enter/tree/4627465)에서 한·영 카드 데이터와 이미지를 가져왔습니다. 배틀최강전과 심사기준 스트라이커의 JPG는 16:9 WebP로 변환했습니다. 나머지 7개 WebP는 원본 파일을 그대로 복사했습니다.

| 카드 ID | EQ 원본 이미지 |
| --- | --- |
| battles | `battlecard.jpg` |
| striker | `strikercard.jpg` |
| skill | `img_game/skill-core.webp` |
| rejection-legion | `img_game/rejection-legion.webp` |
| claim-match | `img_game/claim-match.webp` |
| cafe-bara | `img_game/cafe-bara.webp` |
| cafe-bara-danaka | `img_game/cafe-bara-danaka.webp` |
| ink-fist | `img_game/ink-fist.webp` |
| ashen-frontier | `img_game/ashen-frontier.webp` |

## EON 전용 카드

이미지 생성 서비스가 계정 사용량 제한으로 429 응답을 반환했습니다. 아래 카드는 원본 게임에서 확인한 이미지로 제작했습니다. 원본이 1280px보다 좁은 경우 확대하지 않았습니다.

| 카드 ID | 원본 게임 및 사용 이미지 |
| --- | --- |
| witch | [Game_Witch_Ara](https://github.com/teamprotofelix/Game_Witch_Ara/tree/68bb1dc)의 `assets/ui/cover.webp`를 16:9로 크롭 |
| chrono | [Game_2045_Shooting](https://github.com/teamprotofelix/Game_2045_Shooting/tree/7158073)의 `assets/backgrounds/bg_stage1_convoy.webp`와 `assets/sprites/player_straight.webp`를 합성 |
| spider | [Game_Spider_Card](https://github.com/teamprotofelix/Game_Spider_Card/tree/7d9bbd3)의 `assets/cover.webp`를 16:9로 크롭 |
| starlight | [Starlight_Princess_Games](https://github.com/teamprotofelix/Starlight_Princess_Games/tree/4f9553f)의 `assets/intro.webp` |
| dutchman | [Game_LostDutchman](https://github.com/teamprotofelix/Game_LostDutchman/tree/101ae6e)의 `assets/title.webp` |
| witch-heal | [Game_Witch_Heal](https://github.com/teamprotofelix/Game_Witch_Heal/tree/e4181bb)의 `assets/ui/cover.webp`. 상세 페이지는 포털에 이미 있던 사용자 제공 전체 아트를 사용 |

`assets/portal-hero.webp`는 EON GAMES의 기존 히어로 이미지입니다.

## 수작업 스프라이트, 아이콘과 수련장 아트

`tools/draw_arcade.py`에서 투명 WebP 8프레임 시트 10종을 래스터로 렌더링했습니다. 유령, 아케이드 게임기, 우주선, 코인, 게임패드, 슬라임, 보석, 주사위, 로봇, 하트가 포함됩니다. 메인 화면에서는 유령, 게임기, 우주선, 코인, 주사위, 하트를 사용합니다. `assets/sprites/frames.json`에 프레임 크기, 피벗, 재생 길이를 기록했습니다.

아케이드 게임기를 일반 PWA PNG, maskable PNG, Apple Touch PNG, favicon PNG 및 고해상도 투명 WebP로 내보냈습니다. 수련장의 산과 대나무 배경, 공격용 붓 자국도 동일한 스크립트에서 WebP로 렌더링했습니다.

수련장의 캐릭터, 수련장 구조물과 게임 코드는 이 포털을 위해 별도로 제작했습니다. [먹선의 무인](https://game-ink-fist.moip.ai.kr/)의 흑백 무술 분위기를 참고했습니다. 3D 렌더링은 [Three.js 0.183.2](https://www.npmjs.com/package/three/v/0.183.2)를 사용합니다. 배포 파일과 MIT 라이선스를 `vendor/`에 포함했습니다.

그리드용 640px WebP는 `tools/make_thumbnails.py`로 각 카드의 로컬 원본에서 파생했습니다. 원본 파일은 `assets/covers/`에 보존합니다.
