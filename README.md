# Zettelkasten

문장과 출처를 모으는 개인 아카이브. 편집 원본은 [dist/cards](dist/cards)의 Markdown 파일입니다. 같은 출처에서 가져온 인용문은 해당 파일에 `## 인용문` 단락을 더해 기록합니다. 원문 발췌는 Markdown 인용 블록에 적고, 색인과 상세 화면에서 강조할 구절만 `**강조할 구절**`로 표시합니다. 발췌 중 생략한 곳은 `[…]`로 표시합니다. `order`는 색인의 표시 순서를 결정합니다.

```sh
npm ci
npm run build
npm run lint
```

빌드가 갱신한 `dist/generated-cards.js`도 함께 커밋합니다. Sites의 배포 폴더는 `dist/`입니다. 브라우저에서 추가한 문장은 해당 브라우저에 저장됩니다.

English is the default reading language. Korean translations are kept alongside the source excerpts in the card Markdown. The archive displays English or Korean passages. When a source is in another language, its original-language edition remains accessible through the source link.

Highlight edits are scoped to a signed-in Sites account and saved in the server's R2 bucket. The deployed Worker needs an R2 binding named `BUCKET` and Sites-provided authentication. GitHub contains the editorial defaults in Markdown. The personal overrides are stored by the Site.

To enable public highlight commits, set the private Sites runtime secret `GITHUB_HIGHLIGHTS_TOKEN` to a credential with Contents read/write access to `jinwook-chang/zettelkasten` only. Restart or redeploy if Sites requires it for changes to take effect. GitHub edits affect only the selected Markdown passage and use the current file's SHA, so concurrent content changes are preserved. Without the secret the site explicitly reports a site-only save.
