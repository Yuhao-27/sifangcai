"use strict";
const app = document.getElementById("app");
const recipes = window.RECIPES || [];
const home = { word: "", tag: "", scroll: 0 };
const ticked = new Set();   // 已备好的用料，刷新后清空
let step = 0;               // 做饭模式：0 是备料，之后是第几步
let lock = null;
let shown = "";
let viaDish = false;        // 是否从菜谱页进入做饭模式

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const link = (r, tail = "") => `#/${encodeURIComponent(r.id)}${tail}`;
const seconds = at => String(at).split(":").reduce((sum, n) => sum * 60 + Number(n), 0) || 0;

function cover(r, extra = "") {
  return `<div class="cover ${extra}"><b${r.name.length > 5 ? ` class="long"` : ""}>${esc(r.name)}</b>${
    r.cover ? `<img src="${esc(r.cover)}" alt="${esc(r.name)}成品照" loading="lazy">` : ""}</div>`;
}

/* 首页 */
function matches(r) {
  const text = [r.name, ...r.tags, ...r.ingredients.map(i => i[0])].join(" ").toLowerCase();
  const words = home.word.toLowerCase().split(/\s+/).filter(Boolean);
  return (!home.tag || r.tags.includes(home.tag)) && words.every(w => text.includes(w));
}
function drawWall() {
  // 还没写做法的排在最后
  const list = recipes.filter(matches).sort((a, b) => !a.steps.length - !b.steps.length);
  document.getElementById("wall").innerHTML = list.length
    ? `<ul class="wall">${list.map(r => `<li><a href="${link(r)}">${cover(r)}${r.cover ? `<strong>${esc(r.name)}</strong>` : ""}<small>${esc(r.tags.join("，"))}${r.steps.length < 2 ? `<em>待补充</em>` : ""}</small></a></li>`).join("")}</ul>`
    : `<p class="empty">没有找到，换个菜名或食材试试。</p>`;
}
function drawHome() {
  document.title = "私房菜";
  const tags = [...new Set(recipes.flatMap(r => r.tags))];
  app.innerHTML = `
    <header class="top"><h1>私房菜</h1><span>${recipes.length} 道菜</span></header>
    <input class="search" type="search" aria-label="搜索菜谱" placeholder="搜菜名或食材，如 鸡蛋" value="${esc(home.word)}">
    <div class="tags">${["", ...tags].map(t => `<button type="button" data-tag="${esc(t)}" aria-pressed="${t === home.tag}">${esc(t || "全部")}</button>`).join("")}</div>
    <div id="wall"></div>`;
  drawWall();
  app.querySelector(".search").addEventListener("input", e => { home.word = e.target.value; drawWall(); });
}

/* 菜谱页 */
function drawDish(r) {
  document.title = `${r.name} · 私房菜`;
  const v = r.video;
  const next = recipes.find(x => x.id === r.next);
  app.innerHTML = `
    <nav class="bar"><a href="#/">‹ 全部菜谱</a></nav>
    <article class="dish">
      ${r.cover ? cover(r, "hero") : ""}
      <h1>${esc(r.name)}</h1>
      <p class="meta">${[r.minutes && `${r.minutes} 分钟`, r.servings && `${r.servings} 人份`, ...r.tags].filter(Boolean).map(esc).join("，")}</p>
      ${r.steps.length ? `<a class="cook" href="${link(r, "/cook")}">开始做</a>` : ""}
      ${r.todo ? `<section class="todo"><h2>还差这些</h2><ul>${r.todo.map(t => `<li>${esc(t)}</li>`).join("")}</ul></section>` : ""}
      ${r.ingredients.length ? `<section><h2>用料</h2><ul class="goods">${r.ingredients.map(([name, amount], i) => {
        const key = `${r.id}/${i}`;
        return `<li><label><input type="checkbox" data-key="${esc(key)}"${ticked.has(key) ? " checked" : ""}><span>${esc(name)}</span><span>${esc(amount)}</span></label></li>`;
      }).join("")}</ul></section>` : ""}
      ${v ? `<section id="video"><h2>视频</h2><div class="screen"><button type="button" data-play="0">播放视频</button></div>
        <p class="credit">${esc(v.title)}<br>UP 主：${esc(v.up)}<br><a href="https://www.bilibili.com/video/${encodeURIComponent(v.bvid)}/" target="_blank" rel="noopener">在 B 站打开</a></p></section>` : ""}
      ${r.steps.length ? `<section><h2>做法</h2><ol class="steps">${r.steps.map((s, i) => `<li><b>${i + 1}</b><div>${esc(s.text)}${
        s.at && v ? `<button type="button" class="at" data-play="${seconds(s.at)}">看视频 ${esc(s.at)}</button>` : ""}</div></li>`).join("")}</ol>${next ? `<a class="more" href="${link(next)}">接着看：${esc(next.name)}</a>` : ""}</section>` : ""}
      ${r.notes?.length ? `<section><h2>我的心得</h2><ul class="notes">${r.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul></section>` : ""}
      ${r.log?.length ? `<section><h2>做菜记录</h2><ul class="log">${[...r.log].sort((a, b) => b.date.localeCompare(a.date)).map(l =>
        `<li><time>${esc(l.date)}</time>${l.photo ? `<img src="${esc(l.photo)}" alt="${esc(l.date)} 做的${esc(r.name)}" loading="lazy">` : ""}<p>${esc(l.text)}</p></li>`).join("")}</ul></section>` : ""}
      ${v ? "" : `<a class="more" href="https://search.bilibili.com/all?keyword=${encodeURIComponent(r.name + " 做法")}" target="_blank" rel="noopener">去 B 站搜「${esc(r.name)}」的视频</a>`}
    </article>`;
}
function play(r, at) {
  const box = app.querySelector(".screen");
  box.innerHTML = `<iframe title="${esc(r.video.title)}" allow="autoplay; fullscreen"
    src="https://player.bilibili.com/player.html?bvid=${encodeURIComponent(r.video.bvid)}&autoplay=1&danmaku=0&t=${at}"></iframe>`;
  if (at) document.getElementById("video").scrollIntoView();
}

/* 做饭模式 */
function drawCook(r) {
  document.title = `正在做${r.name}`;
  const last = r.steps.length;
  app.innerHTML = `
    <div class="cooking">
      <header><strong>${esc(r.name)}</strong><a href="${link(r)}" data-exit>退出</a></header>
      <div class="dots" aria-hidden="true">${r.steps.map((_, i) => `<i class="${i < step ? "on" : ""}"></i>`).join("")}</div>
      <div class="now" aria-live="polite"><div>${step === 0
        ? `<h2>先备好这些</h2><ul>${r.ingredients.map(([n, a]) => `<li><span>${esc(n)}</span><span>${esc(a)}</span></li>`).join("")}</ul>`
        : `<h2>第 ${step} 步，共 ${last} 步</h2><p>${esc(r.steps[step - 1].text)}</p>`}</div></div>
      <footer><button type="button" data-move="-1"${step === 0 ? " disabled" : ""}>上一步</button>
      <button type="button" data-move="1">${step === 0 ? "备好了" : step === last ? "做好了" : "下一步"}</button></footer>
    </div>`;
}
async function keepAwake(on) {
  try {
    if (on && !lock && navigator.wakeLock) {
      const got = await navigator.wakeLock.request("screen");
      if (!location.hash.endsWith("/cook")) return got.release();
      lock = got;
      got.addEventListener("release", () => { if (lock === got) lock = null; });
    } else if (!on && lock) await lock.release();
  } catch { /* 有的浏览器不支持常亮，不影响使用 */ }
}

function leaveCook(r) {
  if (viaDish) history.back();   // 这样手机返回键不用多按一次
  else location.replace(link(r));
}

/* 页面切换 */
function find() {
  const [id, mode] = location.hash.replace(/^#\/?/, "").split("/");
  let name = id;
  try { name = decodeURIComponent(id); } catch { /* 网址不完整时按原样查找 */ }
  return { r: recipes.find(x => x.id === name), mode };
}
function route() {
  if (shown === "home") home.scroll = scrollY;
  const { r, mode } = find();
  const cooking = Boolean(r && mode === "cook");
  if (r && cooking) { step = 0; viaDish = shown === "dish"; drawCook(r); }
  else if (r) drawDish(r);
  else drawHome();
  shown = cooking ? "cook" : r ? "dish" : "home";
  window.scrollTo(0, r ? 0 : home.scroll);
  keepAwake(cooking);
}
history.scrollRestoration = "manual";
addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && location.hash.endsWith("/cook")) keepAwake(true);
});
app.addEventListener("error", e => { if (e.target.tagName === "IMG") e.target.remove(); }, true);
app.addEventListener("change", e => {
  const key = e.target.dataset.key;
  if (key) ticked[e.target.checked ? "add" : "delete"](key);
});
app.addEventListener("click", e => {
  const el = e.target.closest("button, a");
  if (!el) return;
  const { r } = find();
  if (el.dataset.tag !== undefined) {
    home.tag = el.dataset.tag;
    app.querySelectorAll("[data-tag]").forEach(b => b.setAttribute("aria-pressed", b === el));
    drawWall();
  } else if (el.dataset.play !== undefined) play(r, Number(el.dataset.play));
  else if (el.dataset.move) {
    step += Number(el.dataset.move);
    if (step > r.steps.length) leaveCook(r);
    else {
      drawCook(r);
      app.querySelector('[data-move="1"]').focus({ preventScroll: true });   // 键盘和读屏用户不会丢失位置
    }
  } else if (el.dataset.exit !== undefined) { e.preventDefault(); leaveCook(r); }
});
route();
