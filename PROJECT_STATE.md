# Project state

Last reviewed: 2026-12-29 (UTC)

## 0.22.2 Zhihu summary fallback candidate

- Preserve the post title when the reader supplies only a type label.
  Only links with both question and answer IDs can make a request.
  A failed lookup restores the source link, local description and focus.
  The backend remains opt-in and the accepted release is still 0.22.1.
  Do not enable summaries until the applicable official lookups are verified.

## 0.22.1 Music players on post redraw

- A redraw of the same post can discard the clicked player and show the play
  button again. Preserve the existing frame using state-preserving DOM moves
  where supported. No autoplay request is issued by the redraw itself.
- The previous release is 0.22.0 at `484e169`. The operator records installation
  and real-post acceptance separately.

## 0.22.0 Music activation and Zhihu links

- NetEase and QQ Music players wait for explicit activation. Title lookup and
  automatic expansion no longer replace the play button with a silent iframe.
- With summaries disabled, Zhihu renders a single source link with local text
  or an identifier. No request is issued for a summary. Production acceptance
  of the official summary service is separate.
- Previous release 0.21.1 at `9891405`. The operator records installation,
  settings and rollback evidence separately from source publication.

## 0.21.1 Office fixture import correction

- Discourse treats every file under `test/` as a JavaScript theme field, including
  binary Office fixtures. Importing those files raised `invalid byte sequence in
  UTF-8` before the new version was installed.
- Move synthetic Office fixtures and their generator to top-level `fixtures/`,
  which the Discourse theme importer excludes. Update the Node fixture loader;
  no preview runtime code, asset content or feature settings change.
- Add a regression that checks every file under the imported `test/` tree is
  valid UTF-8. Existing Office parser tests continue to use the same fixture bytes.
- This correction does not waive the explicit settings/backend prerequisites
  for upgrading from the pre-isolation version.

## 0.21.0 Office previews and backend isolation (local integration, not released)

- Local branch `audit/integrated-office-security` is based on Office-preview
  candidate `c52c380`, which already includes owner-service isolation `81a3f9b`.
  It integrates only follow-up `62a1a01`; the first isolation repair is not
  applied twice. The canonical Office branch is unchanged. Nothing is pushed,
  merged, renamed, or installed.
- Browser-local DOCX/XLSX/XLS/PPTX previews and the official PDF ownership
  boundary are preserved. Combined validation passes 179/179 tests on Node
  24.18.0, including Office fixtures and backend isolation regressions.
- Public defaults contain no service URL; reader, WeChat, Zhihu, student-blog, and
  short-link features are off until an administrator configures them. Empty or
  invalid endpoints never fall back to another address. WeChat archives must be
  served from the configured `wechat_archive_origin`.
- Follow-up review added redirect refusal for backend requests, a four-operation
  page limit, archive-origin-aware deduplication, direct reader switch checks,
  strict malformed URL rejection, and polling cancellation when settings change.
- Releasing it to theme 119 requires the operator's explicit settings and backend
  admission controls to be in place first; that ordered plan is private.

## 0.19.0 Whole-post X and Instagram frames, escaped links

- Symptom (forum topic 14060, 2026-10-09): an X link stayed a bare link. Its raw
  text was `https://x.com/JosephJacks\_/status/2108329300848201828?s=20`, copied
  from a Markdown source with the underscore escaped; Discourse cooked it into a
  plain `a.onebox` whose href encodes the backslash as `%5C_`, and the exact X
  handle grammar rejected `JosephJacks%5C_`. The parser now strips Markdown
  escapes (`\` or `%5C` before ASCII punctuation) from a link before parsing it,
  for every provider, and the strict grammars then decide as before; the card's
  canonical link and title use the clean handle.
- Second finding (every X post): long or image posts were cut off at
  `x_embed_height` (420px) and scrolled internally. X's player does send
  `twttr.private.resize` with the post's height (682px for the photo post on
  that topic, 225px for a one-line post, re-sent on every width change), but it
  sends it after `twttr.private.results`, and the previous bridge removed its
  listener on `results`, so the report was never applied; the stylesheet also
  capped the frame at 74vh (70vh on phones). The 0.16.0 record that "X's
  current build never sends a resize report" described this unsubscription,
  not X.
- The bridge now stays attached for the life of the frame (one shared window
  listener; a bridge leaves when its frame leaves the document) and applies
  every resize report, bounded by the new `x_embed_max_height` (default 6000,
  600–12000). `x_embed_height` is only the initial height. The 74vh/70vh caps
  are removed. Ready, empty-result, and timeout handling are unchanged.
- Instagram's embed page reports its height the same way its own loader expects
  (`MEASURE`: 898px for a photo post, 1094px with its caption); the same bridge
  now follows it up to `instagram_embed_max_height` (default 4000), and the
  captioned official embed is the default (`instagram_embed_captioned`), so the
  caption is shown instead of a "view more" link.
- A pasted URL is no longer used as a card title; the provider fallback title
  (`@JosephJacks_ 的 X 帖子`) names the post and labels the frame.
- Validation: 118/118 Node tests (eight new behavioral bridge tests in
  `test/embed-height-bridge.test.mjs`, two new parser tests); against the
  0.18.4 source all eight bridge tests fail and the parser file fails to load.
  Headless Chromium against the exact cooked HTML of post 237829 and the live
  X/Instagram embed pages: one `x` card, `ready`, reported and rendered 682px
  (517px at 360px width), the deleted-post control fell back to the source
  card, a captioned Instagram post rendered whole at 1092px, a one-line post at
  225px. Syntax, JSON, YAML, diff, and Foliate hash checks pass.
- Scope: GitHub source only. Theme 119 is not refreshed by this task; the user
  updates the forum manually. Rollback anchor: `925511f` (0.18.4).

## 0.18.4 NetEase 163cn.tv share links

- Live check on 2026-09-29 (logged-in browser): theme 119 already serves the
  0.18.3 code, and `forum.rdfzer.com/t/topic/11696/199` still had no card. Its
  cooked anchor is `<a href="https://163cn.tv/bhsX5BFl" class="inline-onebox">`,
  an opaque NetEase mobile share token. Live `enable_short_link_resolution` is
  `true` and the endpoint is `https://reader.bdfz.net/read`.
- Site-owner decision (same day): resolve `163cn.tv`. The client now sends exact
  `163cn.tv/<5-12 alnum>` tokens to the existing `/resolve` path and accepts
  only a NetEase identity for them (Bilibili hosts still accept only a Bilibili
  video). Everything else about the short-link path is unchanged.
- Dependency: `expand-reader` 0.5.0 (`release/netease-short-resolver-20260929`,
  `d2bf1a1`) must be serving at 100% before this matters. Until then `/resolve`
  answers 400 for `163cn.tv` and the row stays as its original text (fail-open).
- Validation: 108/108 Node tests pass (three new).
- **Live on 2026-09-29:** theme 119 serves 0.18.4 and `expand-reader` 0.5.0
  (`1b6fb822`) serves 100%. In a logged-in browser `t/topic/11696/199` shows
  one card with the official NetEase outchain player for song `3797218` below
  the preserved share paragraph, after one `/resolve` call. Evidence:
  `/Users/ylsuen/CF/reports/operations/netease-short-resolver-20260929/`.

## 0.18.3 Copied share text with Discourse inline oneboxes

- Symptom (forum topic 11696, 2026-09-29): a pasted NetEase share row
  `分享Versengold的单曲《In einem Meer Aus Wein》: <URL> (来自@网易云音乐)` stayed a
  plain link. Discourse had cooked the URL inside the sentence as an inline
  onebox, replacing its label with the page title. The visible-URL detector
  requires the label to spell the URL, so it rejected the row.
- Anchors marked `inline-onebox`/`inline-onebox-loading` by Discourse are now
  accepted by the same visible-URL collector using their href as identity, for
  every provider the collector already supports (including opaque Bilibili
  short links while `enable_short_link_resolution` is on). Segment, one-anchor,
  `max_embeds_per_post`, code/list/blockquote/media/PDF and unsupported-host
  rules are unchanged; author-titled Markdown links are still left alone. The
  card title comes from the inline onebox label, with provider suffixes removed.
- NetEase desktop share path IDs (`/song/<ID>/?userid=…`, and the same for
  playlist/album/program/dj, with optional `/m/`) now parse to the canonical
  `?id=` identity; the sharer `userid` is dropped.
- Not covered in 0.18.3: opaque short links other than Bilibili. NetEase
  `163cn.tv` was added in 0.18.4; QQ Music and `v.douyin.com` remain out.
- Validation: 105/105 Node tests pass; the three new tests include two that fail
  against 0.18.2. Source-only change; theme 119 is not refreshed by this task.
- Baseline/rollback source: `51e77db` (0.18.2).


## 0.18.2 Bilibili playback requires a click

- Bilibili video, bangumi, and live players now stay behind their play button,
  regardless of `auto_expand_embeds`. Both scheduling and automatic activation
  enforce this boundary, so this component creates no Bilibili player iframe
  before a user activates the button. Other providers retain their expansion
  behavior, and original source links remain available.
- Root cause: automatic expansion inserted Bilibili frames on post decoration,
  and the supposed non-autoplay video/bangumi URLs omitted `autoplay` instead
  of setting `autoplay=0`. Live expansion also fell back to the normal player URL.
- Video/bangumi with `autoplay_on_click=false` and the recovery retry now send
  explicit `autoplay=0`. Retry removes autoplay permission before reloading.
  Avoiding unrequested player loads also reduces background iframe work.
- Validation: 102/102 Node tests pass, including nine new behavioral regression
  tests using the actual card/click/iframe code with a minimal DOM and isolated
  metadata requests. The same nine tests fail against the previous source.
  Required syntax, JSON, YAML, diff and pinned Foliate hash checks pass.
- Scope: GitHub component update only. The user will update the forum manually;
  this task neither refreshes theme 119 nor claims live forum acceptance.
- Baseline/rollback source: `110d8c218a9d94ea8771d84ac110fcae6456c7c1` (0.18.1).

## 0.18.1 Replies were rendered but unreachable: fixed

- The first live thread (`forum.rdfzer.com/t/serin/13648`) showed the article
  and no sign of its one reply. The reply was in the DOM and correct; it sat
  921px down inside a 566px reader pane whose `overflow-y: auto` gave the reader
  nothing to indicate there was anything below. Any article long enough to fill
  the pane hid every reply under it.
- The replies now render as a sibling of the article's scroll box rather than
  inside it: the article keeps `expand_reader_height`, and the reply list gets
  its own bounded, always-visible block below it with the new
  `rdfz_blog_comments_height` setting (default 360, bounded 160-900).
- Verified against the live reader payload for that exact article: the pane
  still scrolls at 566px, the `回复 1` heading and the reply begin immediately
  below it inside the card, with no scrolling of the article box required.
  Re-checked with the seven-reply article as well. 93/93 tests pass.

## 0.18.0 rdfz.net student blog articles and their replies: implemented and tested

- A link to the school's own student blog platform (`<handle>.rdfz.net/p/<slug>`)
  stayed a bare link in a forum thread. Those pages answer with
  `X-Frame-Options: DENY`, `frame-ancestors 'none'`, and no CORS header —
  verified against `serin.rdfz.net` and `suen.rdfz.net` on 2026-09-10 — so the
  browser can neither frame nor read one. The only sanctioned path is the
  operator's `expand-reader` service, per the 2026-08-22 decision.
- This release adds provider `rdfz-blog`. The article opens by default with no
  click step, and the replies published under it are rendered below it as
  replies, each with its author, that author's blog link, and its timestamp.
  Reply state is reported honestly: a count, `还没有回复。`, or the author's own
  closed-replies notice. The reply box itself stays on the blog; it is a
  cross-origin form that cannot work in a forum page.
- Identity comes from the blog platform's own handle and slug grammar rather
  than a host list, because every blog is a new hostname. `rdfz.net` is a shared
  zone, so `www`, the `blog` control plane, `go`, `recite`, `s`, `api`, `admin`,
  and `console` are excluded by name, and blog homes, archives, tag pages,
  feeds, and media objects are outside the accepted path.
- The service returns the article and the replies as two separately sanitized
  regions; both are re-sanitized locally against the existing reader allowlist
  before they touch the DOM. Article images may resolve only to the article's own
  host, `blog.rdfz.net`, or `img.bdfz.net`. A view whose provider, handle, slug,
  or host does not match the link is discarded, and every failure falls back to
  the source card with the original link.
- Containment settings: `enable_rdfz_blog_inline` (kill switch back to link-only
  cards) and `enable_rdfz_blog_comments` (article without replies). The source
  link is always shown for this provider regardless of `show_open_link`.
- Local validation: 93/93 tests pass in `test/url-parsers.test.mjs`, covering the
  handle and slug grammar, canonicalization from share and `http` forms, the
  shared-zone and non-article negative controls, settings hooks, reader-view
  identity matching, the image host boundary, and the plain-text URL collector.
- Depends on `expand-reader` 0.4.0, which was accepted in production on
  2026-09-10 (immutable version `5e3b157b-b5e3-467c-b3fc-38553b0703e8` at 100%,
  built on the accepted resolver source rather than on that repository's `main`).
  A real-host read of `suen.rdfz.net/p/圖圖` through `reader.bdfz.net` with the
  exact forum Origin returns the article and its seven replies.
- **Theme 119 has not been refreshed to this release.** The forum still runs
  0.17.1, so nothing changes there until an administrator updates the component
  to `main`. Refresh, then read back `RemoteTheme.local_version`,
  `remote_version`, `theme_version`, and `last_error_text`, and smoke-test a
  student blog link with replies, one without, an excluded-handle link such as
  `recite.rdfz.net`, and one existing provider as a regression control.

## 0.17.1 BDFZ post visualizations and script sandbox: implemented and tested

- BDFZ blog posts may contain interactive visual charts (such as ECharts via the
  Hugo shortcode `echart`, e.g. `https://bdfz.net/posts/195-hs/`) and KaTeX math formulas.
  Previously the `bdfz-post` embed iframe sandbox was restricted to
  `allow-popups allow-popups-to-escape-sandbox` without script execution, leaving
  chart containers blank in embedded forum posts.
- This release adds `allow-scripts` to the `bdfz-post` iframe sandbox:
  `allow-scripts allow-popups allow-popups-to-escape-sandbox`.
- Security boundary: `allow-same-origin` strictly remains omitted. The embedded
  document executes in an opaque unique origin (`origin: null`). It cannot access
  parent window / forum (`forum.rdfzer.com`) cookies, localStorage, session state,
  or DOM, and cannot access `bdfz.net` credentials or cookies. Forms and top-level
  navigation remain blocked.
- Validation: 87/87 tests pass in `test/url-parsers.test.mjs`. Chrome verification
  confirmed 6/6 ECharts containers on `bdfz.net/posts/195-hs/` initialize and render
  `<canvas>` elements under `allow-scripts` with `origin: null`.

## 0.17.0 Instagram post and reel embeds: implemented and tested

- Discourse core does not render inline embed players for public Instagram posts
  and reels. This release adds inline playback and card takeover using Instagram's
  official embed player (`https://www.instagram.com/{p|reel}/{shortcode}/embed/`).
- Accepted identities are `instagram.com` and `www.instagram.com` URLs with
  `/p/<shortcode>/`, `/reel/<shortcode>/`, and legacy `/tv/<shortcode>/`.
  Shortcodes are `[A-Za-z0-9_-]{6,64}`. Unsafe protocols, user credentials,
  custom ports, profile links, stories, and explore pages are rejected.
- Embed frames use `loading="lazy"`, `referrerPolicy="no-referrer"`, and are
  sandboxed with `allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox`.
- Containment settings: `enable_instagram_inline_embed=true` (kill-switch to
  revert to link-only cards) and `instagram_embed_height=640` (bounded 400–1200).
- Local validation: 87/87 tests pass in `test/url-parsers.test.mjs`, covering
  post/reel/tv parsing, canonicalization, tracking parameter stripping, negative
  controls, settings hooks, and plain-link collectors.

## 0.16.0 X (Twitter) post embeds: accepted in production

- Discourse core previews `x.com` status links only with paid Twitter API
  credentials, which this forum does not have, so those links currently stay
  unstyled URLs. The candidate fills exactly that gap with X's own official
  embed player and defers to Discourse whenever an onebox for the same link
  already exists.
- Accepted identities are `x.com`/`twitter.com` (`www`/`mobile` included)
  `/<handle>/status/<ID>`, `/<handle>/statuses/<ID>`, the `/photo/<n>` and
  `/video/<n>` views of that post, and `/i/status/<ID>` or `/i/web/status/<ID>`.
  Handles are `[A-Za-z0-9_]{1,15}` and never a reserved product path; IDs never
  carry a leading zero. Profiles, search, broadcasts, intents, lookalike hosts,
  `fxtwitter`/`vxtwitter`/`nitter` mirrors, `t.co`, credentials, and custom
  ports are rejected. `?s=`/`?t=` share tokens are dropped, not forwarded.
- Only `https://platform.twitter.com/embed/Tweet.html?id=<ID>&dnt=true` plus
  theme, language, and a per-frame `embedId` is loaded: no scraping, no API
  token, no resolver service, no mirror, and no new Worker or endpoint. The
  frame is lazy, `no-referrer`, and sandboxed to `allow-scripts
  allow-same-origin allow-popups allow-popups-to-escape-sandbox`. Live probing
  proved `allow-same-origin` is required: without it the player reports
  `no_results` for every post.
- The player's `postMessage` reports are read only from the player origin and
  only from that exact frame. `results`/`rendered` accept the embed,
  `no_results` and a post-load readiness timeout both fall back to the source
  card plus a short explanation, and a `resize` report, which X's current build
  never sends, is clamped to the setting bounds. The frame height is therefore
  the bounded `x_embed_height` setting, default `420` pixels.
- Containment is `enable_x_inline_embed=false`, which keeps link-only source
  cards. `x_embed_height` is bounded `240`–`1200`.
- Local validation: `84/84` Node tests pass, including the exact accepted
  grammar, twenty-one negative controls, official embed URL shape, `embedId`
  grammar, language and color-scheme mapping, height clamping, kill-switch
  behavior, onebox non-takeover, standalone and visible-URL collection, and
  copied-text extraction. Initializer/test syntax, JSON, YAML, Foliate hash, and
  diff checks pass.
- Real-browser candidate probe against a static local fixture of the compiled
  card rendered one auto-expanded official embed per link, `lang=zh-cn` from the
  page language, `dnt=true`, distinct per-frame `embedId`s, the exact sandbox and
  `no-referrer` attributes, the retained `在 X 打开` original link, and the
  `no_results` fallback notice for a non-existent post. This does not replace
  authenticated forum acceptance.
- `CAPABILITY_FIT=no-new-capability`: a leaf theme-component provider using X's
  public official player. No Cloudflare product, Worker, binding, route,
  storage, identity, cost model, forum core, or CSP change is involved.
- Implementation `fb509f1dcc69ad4eafe5543e82dd8a553becfdde` passed hosted
  Actions run `33944384786` with one real job and every step successful.
- Guarded theme `119` refresh and an independent database readback proved exact
  local/remote SHA parity at `fb509f1`, `commits_behind=0`, version `0.16.0`,
  27 settings, `enable_x_inline_embed=true`, `x_embed_height=420`, unchanged
  parents `[1, -1, 117, -2, 8, 14, 118]`, and no setting, field, or import error.
- The forum has 718 existing posts containing an X status link, and every
  sampled one cooks as a plain `a.onebox` anchor with zero onebox elements:
  Discourse produces no preview for them, which is exactly the gap this release
  fills. The most recent one asks `话说为什么x的链接没有预览`.
- Authenticated browser acceptance on `13528/10` rendered three `x` cards, all
  reporting `data-bilibili-x-embed="ready"`, each framing
  `platform.twitter.com/embed/Tweet.html` with `dnt=true`, `lang=en` (the
  forum's own interface locale), `theme=light` resolved from Discourse's
  `--scheme-type`, `loading=lazy`, `referrerpolicy=no-referrer`, and the exact
  sandbox. Every card kept `X 官方嵌入 · 保留原帖链接` and the `在 X 打开`
  original link, and the page contained zero oneboxes to take over. Regression
  controls: PDF route `5970/77` kept both PDF oneboxes with zero component
  cards, and BDFZ route `13449` still rendered its one loaded `bdfz-post` frame.
  No post, draft, or forum content was created or changed for acceptance.
- The Rails-runner refresh again left the web process serving the previous
  compiled stylesheet `common_theme_119_8ff86b0c…`, the same staleness recorded
  for `0.15.1`, so X cards briefly used the generic black frame backdrop while
  sizing and behavior were already correct. The site owner ran the standard
  admin `Update to latest` path; the served asset is now
  `common_theme_119_e311f11a…`, it contains every X rule, and a re-check on
  `13528/3` showed two ready cards with a white `rgb(255, 255, 255)` frame
  background at the expected 420-pixel height. No database edit or restart was
  used.
- Rollback anchor for this release is the clean pre-change commit
  `242a2f87ffccc94be88eb7e59ca1e0e19eb79d41` (`0.15.3`); immediate containment
  without a rollback is `enable_x_inline_embed=false`.

## 0.15.3 opaque Bilibili short-link resolution: accepted in production

- The theme recognizes only exact HTTPS `b23.tv` and `bili2233.cn` paths whose
  opaque token is 5-12 ASCII alphanumeric characters. `www`, query, fragment,
  credentials, ports, lookalikes, `v.douyin.com`, and every other provider are
  rejected. Existing directly parseable BV/av short paths remain synchronous.
- Resolution is behind `enable_short_link_resolution`, whose source default is
  `false`; theme 119 has an explicit accepted production override of `true`. The
  client derives `/resolve` from the existing operator-controlled
  `expand_reader_endpoint` origin, sends a credential-free/no-referrer GET, and
  accepts only contract version 1 plus a canonical URL that passes the existing
  local Bilibili video parser again. Failures preserve the original content.
- Identical URLs share a 24-entry, five-minute in-memory promise cache and a
  ten-second client timeout. Failed or invalid responses are evicted. Candidates
  consume `max_embeds_per_post` before resolution. Paragraph placement and
  downstream exclusion remain unchanged; anchor and paragraph are both marked
  while awaiting resolution, and same-paragraph results are inserted in source
  order after all pending results for that paragraph settle.
- Accepted implementation `a265077319a492fefe3ca25ff8dc41d508dbae12`
  passed 80/80 Node tests plus initializer syntax, JSON,
  YAML, Foliate SHA-256, and diff checks pass. New tests cover the exact short
  grammar, default-off behavior, same-origin endpoint derivation, mixed copied
  text with NBSP and terminal punctuation, pre-resolution card budgeting,
  shared in-flight fetch, local response revalidation, bounded TTL/LRU behavior,
  failure eviction, re-decoration blocking while a request is pending, and
  removal of the visible short URL from generated card titles without changing
  the source paragraph. Hosted Actions run `33599017104` completed successfully.
- Worker prerequisite is already accepted: clean resolver version
  `392e13be-70f7-464c-9c09-34e1a139eff6` is active at 100%, while preserved
  blocked Zhihu candidate `3edbcd17-da5e-4dc2-9de1-314609717bb7` is restored at
  0%. The resolver passed real-host override, 10%, 50%, and 100% acceptance.
- `CAPABILITY_FIT=no-new-cloudflare-capability`: the client reuses the accepted
  Worker, custom domain, Cache API, limiter, observability, and CSP origin. Theme
  containment is `enable_short_link_resolution=false`; full theme rollback is
  source `b3f9006a4d83bd74b1d8b76ca1f9e9edd2972b88`. Worker rollback restores
  `b5d4ccac-b84a-4c5c-8716-4d20f4691689@100%` plus the preserved Zhihu version
  at 0%.
- Guarded theme 119 refresh and database readback proved exact local/remote SHA
  parity at `a265077319a492fefe3ca25ff8dc41d508dbae12`,
  `commits_behind=0`, version `0.15.3`, 25 settings, effective short-link switch
  `true`, and no import/field errors. Authenticated composer acceptance used the
  exact supplied text and opaque `b23.tv/cUbeWZt` link: the original paragraph
  and anchor remained visible, exactly one card linked canonical
  `BV1XntA6eEED`, its title omitted the short URL, and both paragraph and anchor
  completion markers were present. Adding and removing a harmless trailing
  space triggered two new previews without creating a second card or a second
  `/resolve` request. The draft was discarded and reopened empty; no post was
  created. The only console error was the pre-existing Douyin iframe WebSocket
  diagnostic and did not involve this provider.

## 0.15.2 BR-delimited copied-share rendering: accepted in production

- The candidate treats direct-child `<br>` elements in one cooked paragraph as
  visual-segment boundaries. Each segment may contribute one URL-labelled,
  locally supported anchor; multiple links in one segment remain rejected.
- `candidate.target` remains the paragraph so downstream ebook, iframe, and raw
  embed-text exclusion contracts do not change. A separate anchor marker gives
  each card its own identity, while the existing paragraph marker remains the
  re-decoration guard. Preserved-source cards use a moving insertion cursor so
  multiple cards retain source order after the paragraph. Card metadata is
  extracted from a detached clone of that card's visual segment, preventing a
  later row from inheriting the first row's copied title.
- Each accepted visual segment consumes one `max_embeds_per_post` slot. Visible
  anchor text and raw `href` receive the same bounded trailing-punctuation trim
  only in this detector; the shared URL parser remains strict.
- Local candidate evidence: 71/71 Node tests plus initializer syntax, JSON,
  YAML, Foliate SHA-256, and diff checks pass. New tests cover separate BR
  segments, same-segment multi-link rejection, card-budget counting, NBSP and
  terminal Chinese punctuation, stable insertion order, and same-element
  re-decoration without duplicate cards. An authenticated composer-preview
  probe exposed cross-row title reuse in the first published candidate; the
  segment-clone correction and a dedicated regression test now cover it.
- Corrected implementation `b3f9006a4d83bd74b1d8b76ca1f9e9edd2972b88`
  passed hosted Actions run `33594231330`, was installed into theme 119 with
  exact local/remote SHA parity, `commits_behind=0`, version `0.15.2`, 24
  settings, and no import/field errors. Authenticated composer preview rendered
  two BR-separated rows as two ordered cards with distinct canonical URLs and
  distinct row titles; the same-segment two-link negative remained untouched.
  The draft was discarded and reopened empty, so no forum post was created.
- `CAPABILITY_FIT=no-new-capability`: this is a leaf-only cooked-DOM detector
  correction. It adds no endpoint, Worker, binding, route, storage, identity,
  data, cost, or CSP surface. Immediate rollback is theme source `7ddffd5`.

## 0.15.1 Douyin official-player portrait layout: accepted in production

- Exact public-video identities are accepted from `douyin.com/video/<ID>`,
  `douyin.com/user/<SEC_UID>?modal_id=<ID>`, historical
  `iesdouyin.com/share/video/<ID>`, and Douyin Open Platform player URLs. Every
  accepted form normalizes to `https://www.douyin.com/video/<ID>` and embeds
  only `https://open.douyin.com/player/video?vid=<ID>&autoplay=<0|1>`.
- The implementation does not scrape Douyin, call a private API, resolve opaque
  short links, download media, send credentials, add a signature, or introduce
  a Worker/service dependency. Notes, lookalike hosts, credentials, custom
  ports, duplicate IDs, invalid IDs, and `v.douyin.com` links remain untouched.
- The official player internally fixes its portrait surface at `324 × 672`.
  Version `0.15.1` centers a 326-pixel bordered card, removes the iframe baseline
  gap, preserves the complete portrait canvas, and uses a `ResizeObserver` to
  scale the fixed iframe proportionally only when the cooked-post width is below
  324 pixels. No document-level horizontal overflow is introduced.
- Implementation commit `fea74ee121b4cf0f36a827782e4f21defbb6ea24`
  passes Node `26.7.0` validation with `65/65` parser, cooked-DOM, provider,
  layout-scaling, sandbox, retry, reader, and regression tests. JSON, YAML,
  syntax, vendored Foliate hash, and diff checks also pass. Hosted Actions run
  `33294642222` used one real runner job and every step succeeded; synchronized
  layout documentation commit `262c7983e4e9845b3576190d9d04da7a60f0f066`
  passed run `33294899042` the same way.
- `CAPABILITY_FIT: no-new-capability`: this is a leaf theme-component change
  using Douyin's existing public official iframe player. No Cloudflare runtime,
  binding, route, data, identity, monitoring, hub, or Companion contract changes.
- Guarded theme `119` refresh and independent database readback proved exact
  local/remote SHA parity, `commits_behind=0`, version `0.15.1`, 24 settings,
  and zero field/import errors. The first Rails-runner refresh updated source and
  JavaScript but the web process retained the old compiled stylesheet asset;
  the standard Discourse admin `Update to latest` path rebuilt the CSS asset from
  `d3958660…` to `4269ec9e…` without a restart or server/configuration change.
- Logged-in Brave acceptance on topic `13472/3` found one centered 326-pixel
  card and an exact `324 × 672` iframe at desktop and 390-pixel viewports, with
  `centerDelta=0`. At a 320-pixel viewport the cooked area was 298.5625 pixels,
  the iframe scaled to `0.915316`, the internal viewport remained `324 × 672`,
  and document `scrollWidth` remained exactly 320. A real click advanced the
  official video to `1.926258 / 87.005011` seconds with `paused=false`.
- The direct `www.douyin.com/video/<ID>` fallback remains present. No forum
  content/data, setting, CSP, server, Cloudflare resource, or other provider
  changed. Immediate theme rollback is the pre-layout SHA
  `6d9a3f902e82fe28cf0e50f7ff1cb0599e50a45c` (`0.15.0`).

## 0.14.2 WeChat pending-conversion resilience: accepted in production

- The WeChat client now treats HTTP `202` as a pending state, honors a bounded
  `Retry-After` or response retry delay, and retries transient request
  interruptions. The complete wait is capped at four minutes and 64 attempts;
  only two network failures are retried. All terminal failures still preserve
  the original source card and link.
- Node `24.18.0` validation passes `63/63` parser, retry, timeout, cooked-DOM,
  provider, sandbox, and regression tests, plus syntax, JSON, YAML, Foliate hash,
  and diff checks. Implementation SHA
  `a605fa0f317c7675d8db47c056f3bc59352edd00` passed hosted Actions run
  `33178183580` with one real job and every step successful.
- Guarded theme `119` refresh and independent database readback proved exact
  local/remote SHA parity, `commits_behind=0`, version `0.14.2`, 24 settings,
  and zero setting, field, or import errors.
- Logged-in browser acceptance on topic `13456` rendered one default-open iframe
  and archive link at `https://wx.bdfz.net/wx-9eab6673`, retained both original
  WeChat links, and showed no conversion fallback or error. Existing WeChat
  control `13235/7` still rendered its archive; PDF control `5970/77` produced
  zero WeChat frames; BDFZ control `13449` retained its one article frame.
- Paired Worker version `252a0d7f-7b73-466e-aca1-38e1e92dbeea` is active at
  100% through deployment `a770a777-c716-4eee-8b51-b6a72ca73e87`; its two-minute
  lease and bounded image-mirror work prevent long stale locks.
- Immediate theme rollback is the clean pre-change SHA
  `b834f530fce5e01863f0c07fc97572ed847a2c61`; immediate containment is
  `enable_wechat_inline=false`. Worker rollback is immutable version
  `ded62088-877e-4d92-b0c8-5164efc69387` at 100% with R2 data preserved.
- Capability fit: `no-new-capability`; no forum core, post, database, route,
  binding, schema, storage, identity, or new Cloudflare product was added.
- Archive disposition: `not_applicable`; Git contains the source and fixtures,
  and no non-reproducible local release artifact was created.

## 0.14.1 BDFZ post full-page release: accepted in production

- The release recognizes only one exact article slug at
  `bdfz.net/posts/<article>/`. It normalizes HTTP and `www` forms to the stable
  HTTPS canonical URL while rejecting the posts index, pagination, nested
  paths, credentials, custom ports, non-web schemes, and lookalike hosts.
- Every supported BDFZ article is lazy-loaded in a fixed-height, script-free
  sandboxed iframe and defaults to expanded. The footer permanently retains
  the canonical original link and exposes one `收起正文` / `展开正文` button with
  synchronized `aria-expanded` and `aria-controls` state. The admin kill switch
  is `enable_bdfz_posts_inline=false`; the height is bounded to 480–1600 pixels.
  Width-aware automatic scaling uses an 800-pixel reference viewport, stays
  within 70%–100%, and can be restored to original 100% rendering with
  `enable_bdfz_post_auto_scale=false`.
- Local validation passes `61/61` parser, cooked-link, provider,
  sandbox, default-open, collapse-state, and legacy regression tests, plus
  initializer/test syntax, JSON, YAML, Foliate hash, and diff checks. GitHub
  implementation commit `50c48df001ac5af93d7812ca5e4deb1893af8847`
  passed hosted Actions run `33145461980` with one real job and every step
  successful. Guarded theme `119` refresh and independent database readback
  then proved exact local/remote SHA parity, `commits_behind=0`, version
  `0.14.1`, 24 settings, auto-scale enabled, and zero import/field errors. Live
  `https://bdfz.net/posts/180-qishike/` returns the full server-rendered article
  with no `X-Frame-Options` or `frame-ancestors` restriction.
- The user-selected acceptance route `13449/7` exposed a source-side stylesheet
  defect: both BDFZ SRI CSS links lacked `crossorigin`, so the opaque-origin
  sandbox rejected the theme and exposed browser-default black text. The plugin
  sandbox remained unchanged. BDFZ Blog commit `e017bbf` / Pages deployment
  `bc41eabd-32ef-4421-a993-25873bd7750f` added anonymous CORS to both links.
  Authenticated Brave revalidation from that exact route to its embedded first
  post found one default-open `180-qishike` wrapper in `auto` mode at 70%; live
  computed styles were background `#fcfcfc`, body `#444`, heading `#222`, the
  expected font stack, and 27.6px line height. Collapse changed to `展开正文` /
  `aria-expanded=false`; restore preserved the same frame ID and auto scale.
  Earlier regression checks also retained one WeChat wrapper on `13235/7` and
  zero plugin takeover on PDF control `5970/77`.
- Source rollback anchor is the clean pre-change commit
  `06cfb26b7ab8d53ae717b68891076c1f8e758000`. No Worker, route, DNS, forum
  core, forum post, BDFZ source, or data mutation is part of the release.
- Capability fit: `no-new-capability`. This reuses the existing remote-theme
  iframe runtime and public `bdfz.net` pages; it adds no Cloudflare product,
  binding, route, storage, identity, shared-service contract, or cost model.
- Archive disposition: `not_applicable`; Git contains every source and test
  input, and the task creates no non-reproducible release artifact or backup.

## 0.13.0 WeChat full-text release: accepted in production

- The candidate recognizes only exact `mp.weixin.qq.com/s/<token>` and
  identity-bearing `/s?__biz=...&mid=...&idx=...` article URLs. It sends the
  public URL with credentials omitted and `no-referrer` to the exact
  `https://wx.bdfz.net/api/ingest` endpoint, requires a matching semantic
  source identity plus an exact `https://wx.bdfz.net/<slug>` response, and
  shares successful conversions through a 24-entry, five-minute LRU.
- Successful conversions render the script-free archived article in a
  sandboxed, lazy iframe by default. The original cooked paragraph and WeChat
  source link remain available, and the accepted archive URL is added as a
  separate link. Network, validation, environment-verification, or conversion
  failures remain fail-open source cards and are evicted from the cache so a
  later render can retry.
- The paired `wx-ingest` release adds CORS only for
  `https://forum.rdfzer.com` on `/api/ingest` and permits that same exact forum
  origin as the only external `frame-ancestor` of stored article pages. No
  route, binding, R2 schema, existing archive, forum core, or post data changes
  are part of the candidate.
- Local validation: theme tests `58/58` pass; initializer syntax passes. The
  paired Worker tests `33/33` and Worker syntax pass. Worker source
  `36c24fdd58919e37be921d02edfb43387aa36457` was promoted through 0%, 10%, and
  100%; immutable version `ded62088-877e-4d92-b0c8-5164efc69387` is now at
  100% in deployment `b526fa0a-af16-42ba-af71-86c955e7b011` after exact-origin
  CORS, denied-origin, stored-article CSP, cached-ingest, and health checks.
  Theme implementation commit `b335cc5f0bd4c1df05e051a19772ec1b76d478f6`
  passed GitHub Actions run `32952009174` and was installed into theme `119`.
  Database readback matched both local and remote versions at that SHA,
  `commits_behind=0`, version `0.13.0`, 21 settings, and zero setting, field, or
  import errors. Public forum and Worker health probes returned 200.
- Logged-in browser acceptance on existing post `13235/7` preserved the exact
  WeChat source link, added archive
  `https://wx.bdfz.net/26bdfz-helpeer-6f8ab6a7`, and rendered a default-open,
  lazy, no-referrer sandboxed iframe whose visible article body contained 1,405
  characters. PDF control `5970/77` retained its onebox with zero WeChat or
  reader wrappers. No forum post was created or changed for acceptance.
- Source rollback anchor is the clean pre-change theme commit
  `d8c43282ba19e7a0f4191e457f3b8573f00f60d9`. Worker rollback is immutable
  version `72803e25-6f81-4965-aeea-aaf11cd7770e` at 100%.
- Capability fit: `no-new-capability`. This reuses the existing Worker, R2
  archive, remote-theme runtime, and exact production domains; it adds no new
  Cloudflare product, binding, route, storage class, identity path, or cost
  model.
- Archive disposition: `not_applicable`; no source archive, export, backup
  payload, or historical snapshot is created.

## 0.12.0 candidate: blocked before coordinated release

- Candidate implementation is committed and pushed at
  `d329dc06f006330c970882db8edd94ae04a2bafa`; production theme `119` remains
  on the accepted `0.11.1` state below. GitHub Actions run `32727691071`
  completed successfully for that implementation. A later documentation-only
  closeout commit does not change this runtime implementation authority.
- Zhihu question, answer, and article URLs now default to an expanded,
  summary-only reader card. The consumer requires `provider=zhihu`,
  `summaryOnly=true`, an exact content type and numeric ID, and the exact
  canonical returned URL before rendering. It rejects returned images,
  re-sanitizes all HTML, explicitly labels the result as an official-search
  summary, and always keeps the original source link. Every failure remains
  fail-open to the source card.
- A common visible-URL paragraph detector now recognizes every existing
  non-Zhihu provider when its only anchor visibly spells the supported URL,
  even after explanatory text or a line break. The paragraph is preserved and
  the card is inserted after it. Code, navigation/multiple anchors, non-URL
  anchor labels, lists, blockquotes, media, existing oneboxes, PDF, and
  component-owned markup remain negative controls.
- Current local verification: `52/52` parser, cooked-DOM, reader-contract,
  sanitizer, cache, PDF, code, and legacy-provider tests pass; initializer and
  test syntax, JSON, YAML, vendored Foliate hash, and diff checks pass.
- Release gate: `expand-reader` 0.3.0 received its required secret through the
  interactive undeployed-version flow, and candidate
  `3edbcd17-da5e-4dc2-9de1-314609717bb7` is attached at 0%. The accepted Worker
  remains at 100% because exact-ID readback currently receives official Zhihu
  API rate-limit code `30001`. Only after an exact type+ID+URL summary succeeds
  and the Worker completes controlled promotion may this tested theme commit be
  refreshed into theme `119` and verified in a real forum page. No secret value
  belongs in this repository or its release procedure.
- Candidate source rollback anchor is the pre-change clean commit
  `b7a8ea0ed15a1bb8f4d45d10430d31e4b25b80ff`. Production behavior rollback
  remains the accepted `0.11.1` authority below until a 0.12.0 release is
  actually accepted.
- Archive disposition: `not_applicable`; the task creates no local source
  archive, backup payload, export, or historical snapshot. Git and the existing
  installed remote-theme revision are the rollback authorities.

## Accepted production state

- Accepted runtime/theme release: `0.16.0`.
- Accepted implementation and JavaScript runtime source SHA:
  `fb509f1dcc69ad4eafe5543e82dd8a553becfdde`.
- Production surface: Discourse remote theme component `119` on `forum.rdfzer.com`.
- Accepted release readback: theme `119` was refreshed exactly to `fb509f1`; its
  `RemoteTheme.local_version` and `remote_version` both matched the full accepted
  implementation SHA, `commits_behind=0`, `theme_version=0.16.0`, 27 settings,
  effective `enable_short_link_resolution=true`, `enable_x_inline_embed=true`,
  and `last_error_text=nil`.
- GitHub Actions run `33944384786` completed successfully for the accepted
  implementation.
- The component is enabled and attached to parent themes `[-2, -1, 1, 8, 14, 117, 118]`.
- The effective production reader settings were `enable_expand_reader=true`, `expand_reader_endpoint=https://reader.bdfz.net/read`, and `expand_reader_height=560`. They were defaults, not database overrides.
- The accepted reader Worker version is
  `392e13be-70f7-464c-9c09-34e1a139eff6` at 100%, with blocked Zhihu candidate
  `3edbcd17-da5e-4dc2-9de1-314609717bb7` preserved at 0%. Its custom-domain routing,
  allowlist, monitoring, and Cloudflare rollback are owned by
  `/Users/ylsuen/CF/services/expand-reader`, not by this repository.
- Immediate containment is `enable_x_inline_embed=false` for X and
  `enable_short_link_resolution=false` for opaque Bilibili short links.
  Runtime-behavior rollback reference is
  `242a2f87ffccc94be88eb7e59ca1e0e19eb79d41` (`0.15.3`). Restore that tree
  through a reviewed revert commit on `main`; do not rewrite history or point
  the remote theme at an unreviewed detached revision.
- Live state is authoritative over this file. Use the readback procedure in `docs/OPERATIONS.md` before any mutation.

### Source authority after the 0.15.3 release

Theme `119` accepted the 0.15.3 JavaScript implementation at
`a265077319a492fefe3ca25ff8dc41d508dbae12` after hosted CI, guarded refresh,
exact database readback, and authenticated browser acceptance. A later
documentation-only synchronization commit does not constitute a second
JavaScript release; record its exact installed SHA in the shared-hub receipt and
action log while retaining `a265077` as the runtime implementation authority.

## 0.11.1 scope

- Recognize the real Discourse cooked shape used by topic/post `2327/1`: a short source note, a `<br>`, and one direct auto-linked Marxists URL whose displayed text is the URL. Preserve the note and add one reader card after it.
- Keep scope deliberately narrow: the paragraph's only element children must be one `<br>` followed by one direct `a.onebox`; the displayed and target Marxists URLs must canonicalize identically, the URL must end the paragraph, surrounding text is capped at 48 characters, and list, blockquote, media, onebox-container, and component-owned content are rejected.
- Explicitly leave pasted article navigation alone. Topic/post `9340/1` has six previous/contents/next links and `6813/1` has a three-link cluster; neither is a source-card candidate.
- Preserve existing standalone and onebox behavior. Public acceptance uses the
  standalone document at `1330/2`; the only current Marxists onebox control,
  `5970/77`, is a PDF and must remain an unclaimed PDF onebox. A synthetic
  document-onebox fixture covers the positive parser path without pretending it
  is that public post.
- Replace the unbounded lifetime reader cache with a 24-entry, five-minute LRU; ignore source fragments in the fetch key, keep endpoint identity in the key, and immediately evict failed responses.
- Re-sanitize reader images to same-source HTTPS only, force lazy loading and no-referrer, and scope anchor `id`, `name`, and fragment references uniquely per reader pane.
- Reject reader endpoints containing credentials and discard endpoint fragments.
- Add polite loading/error announcements, `aria-busy`, a keyboard-focusable labelled reader region, and reduced-motion behavior.
- Repair stale architecture, settings, verification, resource, and rollback documentation; `docs/OPERATIONS.md` is now the project-local operational authority.

## Verification evidence

- Parser, cooked-DOM, cache, endpoint, sanitizer-policy, and legacy-provider suite:
  `50/50` passing with the workspace authority Node `24.18.0`.
- JavaScript syntax check passed for the initializer and test file.
- Regression fixtures encode the live shapes for `1330/2`, `2327/1`, the PDF
  non-takeover at `5970/77`, `6813/1`, and `9340/1` without storing post text;
  a separately labelled synthetic fixture covers a document onebox.
- Production browser acceptance at the implementation SHA:
  - `1330/2` and `2327/1` each produced exactly one wrapper, one reader pane,
    and one open reader state.
  - Both readers used the real source title without Discourse `link clicked N
    times` telemetry. Each pane exposed a labelled `region`, had `tabindex=0`,
    and accepted keyboard focus.
  - `2327/1` retained its original source paragraph beside the added reader.
  - The PDF onebox at `5970/77`, the non-standalone article links at `9340/1`,
    and the navigation links at `6813/1` each produced zero takeovers.
- GitHub publication, successful hosted CI, exact theme refresh/readback, Worker
  deployment readback, and real-browser acceptance are complete for `0.11.1`.

## Ongoing operational cautions

- The test suite uses bounded DOM-shape fixtures rather than a full Discourse
  browser runtime; every future runtime release still requires real-post browser
  acceptance after theme refresh.
- The reader response is fetched as JSON in one operation; the Worker currently caps sanitized output, but the client has no independent streaming byte cap.
- GitHub Actions currently relies on the runner's Node installation and `actions/checkout@v4`; exact Node/action pinning remains a reproducibility-hardening follow-up.
- No release or browser-acceptance action remains outstanding for `0.11.1`.
  Continue routine health, theme-import, Worker, and real-post monitoring.

Exact test, release, readback, restore, and rollback commands are in `docs/OPERATIONS.md`.
