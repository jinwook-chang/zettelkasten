# Zettelkasten

문장과 출처를 모으는 개인 아카이브([tranquilmorn.ing](https://tranquilmorn.ing)). 편집 원본은 [dist/cards](dist/cards)의 Markdown 파일입니다. 같은 출처에서 가져온 인용문은 해당 파일에 `## 인용문` 단락을 더해 기록합니다. Markdown 인용 블록에는 출처에서 확인한 원문 또는 출판된 번역의 발췌만 적습니다. 아카이브 해설을 인용문이나 한국어 번역에 섞지 않습니다. 하이라이트 문장만 떼지 말고, 앞뒤의 이어지는 원문 문단을 함께 싣고 같은 범위를 번역합니다. 장 첫 문장인 경우에는 그 장 제목과 뒤의 이어지는 문단으로 맥락을 보존합니다. 원문 발췌에서 색인과 상세 화면에서 강조할 구절만 `**강조할 구절**`로 표시합니다. 발췌 중 생략한 곳은 `[…]`로 표시합니다. `order`는 색인의 표시 순서를 결정합니다.

새 카드를 작성하거나 기존 카드에 인용문을 추가할 때의 상세 규칙(front matter 스키마, 본문 구조, 표지 이미지 제작 기준, 검증 절차)은 [AGENTS.md](AGENTS.md)를 참고합니다.

```sh
npm ci
npm run build
npm test
npm run lint
```

빌드가 갱신한 `dist/generated-cards.js`도 함께 커밋합니다. 빌드한 정적 파일은 `dist/`에서 제공됩니다. 이전 버전에서 브라우저에 저장한 카드는 같은 브라우저에서 계속 보이지만 자동 게시되지 않습니다.

아카이브 본문에는 영어와 한국어만 표시합니다. 화면의 기본 읽기·미리보기 언어는 한국어(`KOR`)이며, 상단의 `KOR` / `ENG` 토글로 영어 원문과 한국어 번역의 표시 순서를 바꿀 수 있습니다(선택값은 브라우저 `localStorage`에 저장). 원전이 영어·한국어 외의 언어인 경우 별도의 원어 읽기 섹션을 두지 않고 원문 링크로 연결합니다.

공개 사이트의 하이라이트 변경 사항은 GitHub `main` 브랜치의 Markdown에서 읽어옵니다. Worker는 짧은 캐시 주기(60초)마다 GitHub의 최신 하이라이트를 갱신하며, GitHub를 읽을 수 없을 때는 배포본에 포함된 마커를 사용합니다. 본문 텍스트 자체를 수정하거나 새 인용문을 추가한 경우에는 일반 배포 빌드가 끝나야 반영됩니다.

공개 사이트의 하이라이트 편집과 인용문 추가는 [GitHub 로그인](https://tranquilmorn.ing/login) 후 소유자만 할 수 있습니다. 방문자는 로그인 없이 읽을 수 있습니다. 편집 내용은 GitHub `main`의 해당 Markdown에 저장됩니다.

카드 등록일은 한국시간 기준의 `registeredOn`(YYYY-MM-DD)으로 표시합니다. 브라우저에서 새로 만들면 그날을 기록합니다.

## 도메인 및 호스팅

- **도메인 등록기관(Registrar)**: `tranquilmorn.ing` 도메인은 [Porkbun](https://porkbun.com)에서 구매·관리합니다. 도메인 갱신, 소유자 정보, 네임서버 위임 설정은 Porkbun에서 관리합니다.
- **DNS 및 호스팅**: Porkbun의 네임서버를 Cloudflare로 연결해 DNS와 TLS 인증서를 Cloudflare에서 관리합니다. 운영 커스텀 도메인(`tranquilmorn.ing`)은 [wrangler.jsonc](wrangler.jsonc)의 `routes`(`custom_domain: true`)로 Worker에 바인딩되어 있습니다.

## GitHub 기준 빌드 및 배포

GitHub `main`의 앱 코드와 `dist/cards/*.md`가 편집 원본입니다. `npm run build`가 카드 색인(`dist/generated-cards.js`)과 Worker 번들(`dist/server/index.js`)을 다시 생성하므로, 사이트 UI에서 하이라이트만 저장하는 커밋도 이후 배포에 포함됩니다. `dist/server/`는 빌드 결과라 커밋하지 않습니다.

GitHub Actions는 푸시와 PR에서 빌드·테스트·Worker 패키징을 검사합니다. 이 워크플로 자체는 배포하지 않습니다. Cloudflare Workers Builds가 `main` 업데이트를 빌드·검사하고 `tranquilmorn.ing`에 자동 배포합니다. 운영 도메인은 `wrangler.jsonc`에서 관리합니다.

### Cloudflare Worker 편집

- GitHub OAuth App은 로그인한 계정의 숫자 ID만 확인합니다. 저장소 쓰기 권한은 로그인 토큰에 요청하지 않습니다.
- Worker 런타임에 `GITHUB_AUTH_ORIGIN`과 `GITHUB_OAUTH_CLIENT_ID`를 설정합니다. OAuth callback은 편집 호스트의 `/auth/github/callback`입니다. 운영 로그인과 콜백은 모두 `tranquilmorn.ing`에서 처리합니다.
- `GITHUB_OAUTH_CLIENT_SECRET`, 충분히 긴 무작위 `SESSION_SECRET`, 저장소 하나로 제한한 Contents 읽기/쓰기 `GITHUB_HIGHLIGHTS_TOKEN`은 Worker Secret에만 저장합니다.
- `+ Add a quotation`으로 새 카드를 만들거나 기존 책·출처에 인용문을 추가하면 해당 Markdown을 GitHub에 커밋합니다. 새 인용은 배포 빌드가 끝나면 공개 사이트에 표시됩니다.
- 운영에서 인용문과 하이라이트를 저장하는 브랜치는 `main`입니다.
