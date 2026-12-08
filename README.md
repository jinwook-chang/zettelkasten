# Zettelkasten

문장과 출처를 모으는 개인 아카이브. 편집 원본은 [dist/cards](dist/cards)의 Markdown 파일입니다. 같은 출처에서 가져온 인용문은 해당 파일에 `## 인용문` 단락을 더해 기록합니다. Markdown 인용 블록에는 출처에서 확인한 원문 또는 출판된 번역의 발췌만 적습니다. 아카이브 해설을 인용문이나 한국어 번역에 섞지 않습니다. 하이라이트 문장만 떼지 말고, 앞뒤의 이어지는 원문 문단을 함께 싣고 같은 범위를 번역합니다. 장 첫 문장인 경우에는 그 장 제목과 뒤의 이어지는 문단으로 맥락을 보존합니다. 원문 발췌에서 색인과 상세 화면에서 강조할 구절만 `**강조할 구절**`로 표시합니다. 발췌 중 생략한 곳은 `[…]`로 표시합니다. `order`는 색인의 표시 순서를 결정합니다.

```sh
npm ci
npm run build
npm run lint
```

빌드가 갱신한 `dist/generated-cards.js`도 함께 커밋합니다. Sites의 배포 폴더는 `dist/`입니다. 이전 버전에서 브라우저에 저장한 카드는 같은 브라우저에서 계속 보이지만 자동 게시되지 않습니다.

English is the default reading language. Display only English and Korean text; other-language editions belong in source links, not in extra reading sections. Korean translations are kept alongside the source excerpts in the card Markdown. The archive displays English or Korean passages. When a source is in another language, its original-language edition remains accessible through the source link.

Public highlight changes are read from the Markdown on GitHub main. The Worker refreshes the live markers from GitHub after a short cache period and uses the deployed markers when the live source is unavailable. Changes to the passage text still require a normal site build and deployment.

To edit highlights from the public site, the owner can sign in via /signin-with-chatgpt?return_to=%2F. Set the Sites runtime secrets HIGHLIGHT_EDITOR_EMAIL to the site owner’s ChatGPT email and GITHUB_HIGHLIGHTS_TOKEN to a GitHub credential with Contents read/write access to jinwook-chang/zettelkasten only. Anonymous visitors can read the highlights. A successful edit updates the selected Markdown passage on GitHub. Personal highlights are no longer read or written.

카드 등록일은 한국시간 기준의 `registeredOn`(YYYY-MM-DD)으로 표시합니다. 브라우저에서 새로 만들면 그날을 기록합니다.

## GitHub 기준 빌드 및 배포

GitHub `main`의 앱 코드와 `dist/cards/*.md`가 편집 원본입니다. `npm run build`가 카드 색인과 Worker를 다시 생성하므로, 사이트 UI에서 하이라이트만 저장하는 커밋도 이후 배포에 포함됩니다. `dist/server/`는 빌드 결과라 커밋하지 않습니다.

GitHub Actions는 푸시와 PR에서 빌드·테스트·Worker 패키징을 검사합니다. 이 워크플로 자체는 배포하지 않습니다. 운영 전환 전에는 기존 ChatGPT Sites 배포와 도메인을 유지합니다.

### Cloudflare Worker 편집

- GitHub OAuth App은 로그인한 계정의 숫자 ID만 확인합니다. 저장소 쓰기 권한은 로그인 토큰에 요청하지 않습니다.
- Worker 런타임에 `GITHUB_AUTH_ORIGIN`과 `GITHUB_OAUTH_CLIENT_ID`를 설정합니다. OAuth callback은 편집 호스트의 `/auth/github/callback`입니다. 공개 도메인에서 편집 링크를 누르면 해당 편집 호스트로 이동합니다.
- `GITHUB_OAUTH_CLIENT_SECRET`, 충분히 긴 무작위 `SESSION_SECRET`, 저장소 하나로 제한한 Contents 읽기/쓰기 `GITHUB_HIGHLIGHTS_TOKEN`은 Worker Secret에만 저장합니다.
- `+ Add a quotation`으로 새 카드를 만들거나 기존 책·출처에 인용문을 추가하면 해당 Markdown을 GitHub에 커밋합니다. 새 인용은 배포 빌드가 끝나면 공개 사이트에 표시됩니다.
- 운영 전환 전에 읽기·표지, 소유자 로그인, 하이라이트 저장·삭제, 신규 인용 추가, 비로그인 상태의 편집 차단을 확인합니다. 스테이징의 쓰기 브랜치는 `highlight-staging`으로 분리하고 운영만 `main`을 씁니다.
