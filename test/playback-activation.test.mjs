import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import { documentPreviewBindings, stripInitializerImports } from "./helpers/initializer.mjs";

const source = await readFile(
  new URL("../javascripts/discourse/api-initializers/init-bilibili-inline-player.js", import.meta.url),
  "utf8"
);

// Minimal DOM for exercising the real card, click handler and iframe renderer.
// Network metadata and delayed help are isolated; playback code is not stubbed.
class Element {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.dataset = {};
    this.className = "";
    this.attributes = {};
    this.listeners = {};
    this.style = { setProperty() {} };
    this.classList = {
      add: (name) => { this.className += ` ${name}`; },
      remove: (name) => {
        this.className = this.className.split(/\s+/u).filter((item) => item !== name).join(" ");
      },
    };
  }
  get childElementCount() { return this.children.length; }
  append(...children) {
    for (const child of children) { child.parentElement = this; }
    this.children.push(...children);
  }
  matches(selector) { return selector === ".cooked" && this.className === "cooked"; }
  closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector); }
  remove() {
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
  }
  moveBefore(child, reference) {
    child.remove();
    child.parentElement = this;
    this.children.splice(reference ? this.children.indexOf(reference) : this.children.length, 0, child);
  }
  appendChild(child) { this.append(child); return child; }
  prepend(child) { this.children.unshift(child); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  querySelectorAll(selector) {
    const matches = (node) => selector.startsWith(".")
      ? node.className.split(/\s+/u).includes(selector.slice(1))
      : node.tagName === selector.toUpperCase();
    return this.children.flatMap((child) => [
      ...(matches(child) ? [child] : []), ...child.querySelectorAll(selector),
    ]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  click() { return this.disabled ? undefined : this.listeners.click?.(); }
}

function harness(settings = {}, userAgent = "") {
  const createdFrames = [];
  const opened = [];
  const context = {
    URL, URLSearchParams, console, settings, queueMicrotask, navigator: { userAgent },
    ...documentPreviewBindings,
    apiInitializer: (callback) => callback,
    document: {
      createElement(tag) {
        const element = new Element(tag);
        if (tag === "iframe") { createdFrames.push(element); }
        return element;
      },
    },
    window: { setTimeout() {}, open: (...args) => opened.push(args) },
  };
  vm.runInNewContext(stripInitializerImports(source)
    .replace("export default apiInitializer((api) => {", "const themeInitializer = apiInitializer((api) => {")
    .concat(`
      fetchVideoInfo = async () => { throw new Error("Fixture metadata unavailable"); };
      fetchQQMusicSongInfo = async () => { throw new Error("No metadata"); };
      globalThis.api = { maybeResolveMusicPreviewMetadata, getFallbackTitle, buildMetadata, buildWrapper, buildIframeUrl, buildNoAutoplayIframeUrl,
        parseBilibiliUrl, autoExpandWrapper, wrapperState, preserveMusicOnRedraw };
    `), context);
  function card(url, placeholder = false) {
    const parsed = context.api.parseBilibiliUrl(url);
    assert.ok(parsed, url);
    // A known cid exercises the existing direct-player fallback when metadata
    // is unavailable, without any request to Bilibili in this test suite.
    if (parsed.kind === "video") { parsed.cid ||= "12345"; }
    return context.api.buildWrapper({
      parsed, title: placeholder ? context.api.getFallbackTitle(parsed) : "Playback fixture", canonicalUrl: parsed.canonicalUrl,
      metaLine: "fixture", environmentRisk: { level: "none" },
    });
  }
  return { ...context.api, card, createdFrames, opened };
}

const sources = [
  ["BV video", "https://www.bilibili.com/video/BV1xx411c7mD?p=2"],
  ["AV video", "https://www.bilibili.com/video/av170001"],
  ["player URL", "https://player.bilibili.com/player.html?bvid=BV1xx411c7mD&cid=12345&autoplay=1"],
  ["episode", "https://www.bilibili.com/bangumi/play/ep123456"],
  ["season", "https://www.bilibili.com/bangumi/play/ss12345"],
  ["live room", "https://live.bilibili.com/12345678"],
];

for (const [label, url] of sources) {
  test(`${label}: no player before click with automatic expansion enabled or disabled`, async () => {
    for (const autoExpand of [true, false]) {
      const h = harness({ auto_expand_embeds: autoExpand });
      const wrapper = h.card(url);
      await h.wrapperState.get(wrapper).resolvePromise;
      await Promise.resolve();
      // Also exercise the entry point directly to guard future callers.
      await h.autoExpandWrapper(wrapper);
      assert.equal(h.createdFrames.length, 0);
      const button = wrapper.querySelector(".bilibili-inline-player__play");
      assert.equal(button.tagName, "BUTTON");
      assert.equal(button.type, "button");
      assert.ok(button.attributes["aria-label"]);
      assert.ok(wrapper.querySelector(".bilibili-inline-player__footer-link"));

      await Promise.all([button.click(), button.click()]);
      assert.equal(h.createdFrames.length, 1, "repeated clicks create only one player");
      assert.equal(wrapper.querySelectorAll("iframe").length, 1);
      assert.equal(h.opened.length, 0);
      await h.autoExpandWrapper(wrapper);
      assert.equal(h.createdFrames.length, 1, "automatic expansion cannot reload playback");
    }
  });
}

test("video and bangumi explicitly opt out of autoplay, retaining the source identity", () => {
  for (const [, url] of sources.filter(([label]) => label !== "live room")) {
    const h = harness({ autoplay_on_click: false });
    const parsed = h.parseBilibiliUrl(url);
    const clickedUrl = new URL(h.buildIframeUrl(parsed));
    const retryUrl = new URL(h.buildNoAutoplayIframeUrl(parsed));
    assert.equal(clickedUrl.searchParams.get("autoplay"), "0");
    assert.equal(retryUrl.searchParams.get("autoplay"), "0");
    for (const key of ["bvid", "aid", "cid", "page", "episodeId", "seasonId"]) {
      assert.equal(retryUrl.searchParams.get(key), clickedUrl.searchParams.get(key), key);
    }
  }
});

test("autoplay_on_click=false creates a non-autoplay frame after explicit activation", async () => {
  for (const [, url] of sources.filter(([label]) => label !== "live room")) {
    const h = harness({ autoplay_on_click: false });
    const wrapper = h.card(url);
    await wrapper.querySelector(".bilibili-inline-player__play").click();
    const frame = wrapper.querySelector("iframe");
    assert.equal(new URL(frame.src).searchParams.get("autoplay"), "0");
    assert.equal(frame.allow, "fullscreen; picture-in-picture");
  }
});

test("no-autoplay retry removes permission and keeps identity without creating another frame", async () => {
  const h = harness();
  const wrapper = h.card(sources[0][1]);
  await wrapper.querySelector(".bilibili-inline-player__play").click();
  const frame = wrapper.querySelector("iframe");
  const before = new URL(frame.src);
  assert.equal(before.searchParams.get("autoplay"), "1");
  assert.match(frame.allow, /autoplay/u);
  const retry = wrapper.querySelector(".bilibili-inline-player__retry-button");
  await retry.click();
  const after = new URL(frame.src);
  assert.equal(after.searchParams.get("autoplay"), "0");
  for (const key of ["bvid", "cid", "page"]) {
    assert.equal(after.searchParams.get(key), before.searchParams.get(key));
  }
  assert.equal(frame.allow, "fullscreen; picture-in-picture");
  assert.equal(retry.disabled, true);
  assert.equal(h.createdFrames.length, 1);
});

const music = [
  ["https://music.163.com/song/123/", "auto", "id", "123"],
  ["https://music.163.com/#/playlist?id=345", "auto", "id", "345"],
  ["https://music.163.com/album?id=456", "auto", "id", "456"],
  ["https://music.163.com/program?id=21", "auto", "id", "21"],
  ["https://music.163.com/djradio?id=42", "auto", "id", "42"],
  ["https://music.163.com/outchain/player?type=2&id=45&auto=0", "auto", "id", "45"],
  ["https://i.y.qq.com/v8/playsong.html?songid=56", "autoplay", "songid", "56"],
  ["https://y.qq.com/n/ryqq/songDetail/AbcDef123", "autoplay", "songmid", "AbcDef123"],
];

for (const [url, flag, key, id] of music) {
  test(`music waits for activation, even with missing metadata: ${url}`, async () => {
    for (const auto of [true, false]) {
      for (const autoplay of [true, false]) {
        const h = harness({ auto_expand_embeds: auto, autoplay_on_click: autoplay });
        const wrapper = h.card(url, true);
        h.maybeResolveMusicPreviewMetadata(wrapper);
        await h.wrapperState.get(wrapper).previewMetadataPromise;
        await h.autoExpandWrapper(wrapper);
        assert.equal(h.createdFrames.length, 0);
        const button = wrapper.querySelector(".bilibili-inline-player__play");
        assert.equal(button.type, "button");
        const source = wrapper.querySelector(".bilibili-inline-player__footer-link").href;
        button.click();
        const frame = wrapper.querySelector("iframe");
        assert.ok(frame, "the click itself inserts the player");
        const params = new URL(frame.src).searchParams;
        assert.equal(params.get(key), id);
        assert.equal(params.get(flag) === "1", autoplay);
        assert.equal(frame.allow.includes("autoplay"), autoplay);
        assert.equal(frame.loading, autoplay ? "eager" : "lazy");
        await button.click();
        await h.autoExpandWrapper(wrapper);
        assert.equal(h.createdFrames.length, 1);
        assert.equal(wrapper.querySelector(".bilibili-inline-player__footer-link").href, source);
        await wrapper.querySelector(".bilibili-inline-player__footer-button").click();
        assert.equal(wrapper.querySelector("iframe"), null);
        await wrapper.querySelector(".bilibili-inline-player__play").click();
        assert.equal(wrapper.querySelector("iframe").src, frame.src);
        assert.equal(h.opened.length, 0);
      }
    }
  });
}

function redrawFixture() {
  const h = harness();
  const post = {};
  const parent = new Element("div");
  parent.isConnected = true;
  function decorate(tracks, model = post) {
    const root = new Element("div");
    root.className = "cooked";
    root.append(...tracks.map((track) => h.card(music[track][0])));
    const cleanup = h.preserveMusicOnRedraw(root, model, false);
    parent.append(root);
    root.isConnected = true;
    return { root, teardown() { cleanup(); root.remove(); root.isConnected = false; } };
  }
  return { ...h, parent, decorate };
}

test("same-post redraw keeps the activated frame, including duplicate song slots", async () => {
  const h = redrawFixture();
  let view = h.decorate([0, 0, 6]);
  const playing = view.root.children.slice(1);
  playing.forEach((card) => card.querySelector("button").click());
  const frames = [...h.createdFrames];
  for (let i = 0; i < 3; i++) {
    view.teardown();
    view = h.decorate([0, 0, 6]);
    await Promise.resolve();
    assert.equal(view.root.children[0].querySelector("iframe"), null);
    assert.equal(view.root.children[1].querySelector("iframe"), frames[0]);
    assert.equal(view.root.children[2].querySelector("iframe"), frames[1]);
    assert.equal(h.parent.children.length, 1);
    assert.equal(h.createdFrames.length, 2);
  }
  playing.forEach((card) => card.querySelector("button").click());
  view.teardown();
  view = h.decorate([0, 0, 6]);
  await Promise.resolve();
  assert.equal(h.parent.querySelectorAll("iframe").length, 0);
  assert.equal(h.createdFrames.length, 2);
});

test("navigation, ambiguous duplicates, track or post changes cannot revive playback", async () => {
  for (const change of ["leave", "post", "track", "duplicates", "unsupported"]) {
    const h = redrawFixture();
    if (change === "unsupported") { h.parent.moveBefore = undefined; }
    const view = h.decorate([0]);
    view.root.querySelector("button").click();
    view.teardown();
    if (change !== "leave") {
      h.decorate(change === "track" ? [2] : change === "duplicates" ? [0, 0] : [0],
        change === "post" ? {} : undefined);
    }
    await Promise.resolve();
    assert.equal(h.parent.querySelectorAll("iframe").length, 0, change);
    assert.equal(h.createdFrames.length, 1);
  }
});

test("mobile music opens the HTTPS mobile player on activation", () => {
  const h = harness({}, "iPhone");
  const wrapper = h.card(music[0][0]);
  wrapper.querySelector(".bilibili-inline-player__play").click();
  assert.match(wrapper.querySelector("iframe").src, /^https:\/\/music\.163\.com\/m\/outchain\/player\?.*auto=1/u);
});

test("Zhihu source-only mode uses cooked text and one canonical link without a loading state", () => {
  const h = harness({ enable_expand_reader: true, expand_reader_endpoint: "https://reader.example/read",
    enable_zhihu_summary: false });
  for (const url of ["https://www.zhihu.com/question/13", "https://www.zhihu.com/question/13/answer/15",
    "https://zhuanlan.zhihu.com/p/17", "https://www.zhihu.com/answer/15"]) {
    const parsed = h.parseBilibiliUrl(url + "?share=xyz");
    const block = new Element("aside");
    block.textContent = "一篇分享 - 知乎";
    block.querySelector = () => ({ textContent: "帖子已有的说明" });
    const wrapper = h.buildWrapper(h.buildMetadata(block, null, parsed));
    const link = wrapper.querySelector(".bilibili-inline-player__zhihu-source");
    assert.equal(link.href, url);
    assert.match(link.rel, /noreferrer/u);
    assert.equal(link.querySelector(".bilibili-inline-player__reading-title").textContent, "一篇分享");
    assert.equal(link.querySelector(".bilibili-inline-player__reading-text").textContent, "帖子已有的说明");
    assert.equal(wrapper.querySelector(".bilibili-inline-player__reading-status"), null);
    assert.equal(h.createdFrames.length, 0);
    block.textContent = "知乎安全验证";
    block.querySelector = () => ({ textContent: "请求存在异常" });
    const fallback = h.buildWrapper(h.buildMetadata(block, null, parsed));
    assert.equal(fallback.querySelector(".bilibili-inline-player__reading-title").textContent, "#" + parsed.rawId);
    assert.equal(fallback.querySelector(".bilibili-inline-player__reading-text"), null);
  }
});
