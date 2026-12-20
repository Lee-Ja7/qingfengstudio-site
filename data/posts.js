/* 文章数据 —— 新增文章只需往数组里加一条，不用改页面代码 */
window.POSTS = [
  {
    slug: "anchor-position-indicator",
    title: "CSS Anchor Positioning：让悬停指示板自己钉住目标卡片",
    date: "2026-11-06",
    category: "tech",
    tags: ["css", "动效", "方法"],
    summary: "悬停指示板不用算坐标、不用监听滚动。把卡片声明成锚点，指示板用 anchor() 直接钉上去，位置自动跟着卡片走。",
    pinned: false,
    body: `做卡片列表时我常遇到一个重复劳动：**悬停某张卡片时，外面那层装饰框要跟着卡片挪**。

以前的做法是 JS 里读 \`getBoundingClientRect()\`，再写回 \`transform\`。滚动、缩放、主题切换、卡片重排，任何一种变化都要重新算一遍。

CSS Anchor Positioning 把这件事交还给浏览器：**卡片是锚点，指示板是跟着锚点走的目标**。

## 两个声明

~~~css
/* 被指着的卡片 */
.tile { anchor-name: --card; }

/* 指示板 */
.indicator {
  position: absolute;
  position-anchor: --card;
  left: anchor(left);
  top: anchor(top);
  width: anchor(width);
  height: anchor(height);
}
~~~

卡片一动，指示板自己就到该到的地方。不需要 JS 记坐标，也不需要在滚动回调里补偿。

## 一个容易踩的坑

锚点定位只有在**同一层叠上下文里**才生效。卡片和指示板如果不是兄弟节点，中间隔着 \`overflow: hidden\` 或者 \`isolation: isolate\`，指示板就会落在默认位置，看起来像"根本没生效"。

我的处理是把两者放在同一个容器里，并且不给容器加会切断层叠的属性。

## 降级

\`anchor()\` 目前不是所有浏览器都支持。没有它时，页面应该仍然能读——指示板退回默认位置，或者干脆隐藏掉，卡片的悬停反馈本身还在。

~~~css
@supports not (top: anchor(top)) {
  .indicator { display: none; }
}
~~~

这和站点其他动效的思路一致：**装饰可以缺席，内容不能缺席**。

> 这类能力的价值不在炫技，在于把"跟着谁动"这种关系写进 CSS，让浏览器替你维护它。`
  },
  {
    slug: "waapi-pseudo-element",
    title: "WAAPI 的伪元素动画：让 ::view-transition 也能被 JS 控制",
    date: "2026-10-31",
    category: "tech",
    tags: ["css", "动效", "方法"],
    summary: "伪元素不能直接用 class 触发动画，但 WAAPI 允许在 animate() 里指定 pseudoElement，把伪元素当成真正的动画目标。",
    pinned: false,
    body: `View Transitions 的 \`::view-transition-old(root)\` 和 \`::view-transition-new(root)\` 是伪元素。它们不像普通元素那样能加 class，也不能用 \`querySelector\` 拿到。

但有时候我们就是要**精确控制它们怎么动**——比如让新主题从某个圆心扩散出来。Web Animations API 给了这条路。

## 关键参数：pseudoElement

\`element.animate()\` 的第三个参数里可以声明 \`pseudoElement\`，动画就落在伪元素上：

~~~js
document.documentElement.animate(
  { clipPath: ["circle(0px at 40px 40px)", "circle(600px at 40px 40px)"] },
  {
    duration: 600,
    easing: "cubic-bezier(.4, 0, .2, 1)",
    pseudoElement: "::view-transition-new(root)"
  }
);
~~~

这段动画不作用于元素本身，而是作用于它的伪元素快照。

## 什么时候用

* **View Transitions**：控制新旧快照的显隐、裁剪、位移；
* **复杂入场**：不想在 CSS 里堆一长串 keyframes，可以用 JS 写更清晰的分段；
* **需要取消**：\`animation.cancel()\` 能立刻回到起点，比手动清 class 更可控。

## 注意 \`fill\`

伪元素动画的默认 fill 是 \`none\`，动画结束后会回到初始状态。如果希望动画停留在结束帧，要显式声明：

~~~js
el.animate(frames, { fill: "forwards", pseudoElement: "..." });
~~~

也可以用 \`fill: "backwards"\` 让入场动画在播放前就停在第一帧，避免闪烁。

## 一点取舍

WAAPI 写起来比 CSS 冗长，但它换来的是**可编程性**：能取消、能等待 \`finished\`、能把动画做成参数化的函数。

> 普通交互动画继续留在 CSS，伪元素和需要精确时序的部分交给 ==WAAPI==。`
  },
  {
    slug: "static-search-zero-dep",
    title: "零依赖搜索：给静态博客加一个不打后端的输入框",
    date: "2026-10-23",
    category: "project",
    tags: ["效率", "静态站点", "方法"],
    summary: "没有后端也能有像样的搜索。把可搜字段预生成到卡片上，输入框加一个 90ms 防抖，剩下的交给浏览器。",
    pinned: false,
    body: `静态站的搜索不需要后端。只要把"可搜内容"提前放到 DOM 里，剩下的就是一次输入事件和一次属性切换。

## 数据怎么放

每张卡片在渲染时就带上 \`data-search\`：

~~~js
const hay = [title, summary, tags.join(" "), category].join(" ").toLowerCase();
card.dataset.search = hay;
~~~

这一步把"能不能搜到"变成纯前端问题：读属性、比字符串。

## 输入怎么处理

直接在 \`input\` 事件里过滤也可以，但连打几个字会连跑多次。加一个小防抖就够了：

~~~js
let timer;
input.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(filter, 90);
});
~~~

90ms 足够把连续击键合并成一次计算，又不至于让结果显得迟钝。

## 结果怎么切换

* 命中的卡片 \`hidden = false\`；
* 不命中的 \`hidden = true\`；
* 全部不中时显示一个空状态。

这里有一个坑：卡片自己写了 \`display: grid\`，浏览器默认的 \`[hidden]{display:none}\` 会被作者样式盖掉。所以全局要补一句：

~~~css
[hidden] { display: none !important; }
~~~

## 状态怎么保存

搜索词写回 URL，刷新后结果还在：

~~~js
const u = new URL(location.href);
kw ? u.searchParams.set("q", kw) : u.searchParams.delete("q");
history.replaceState(null, "", u);
~~~

## 值不值得

几十篇以内，这套方案完全够用。它没有索引、没有分词、没有排序，但**打开页面就能搜，离线也能搜**。

> 等文章多到 \`Array.filter\` 都吃力，再换真正的静态生成索引也不迟。`
  },
  {
    slug: "view-transitions-cross-page",
    title: "跨页转场：用 @view-transition 做多页站点的原生滑动",
    date: "2026-10-15",
    category: "tech",
    tags: ["css", "动效", "架构"],
    summary: "多页站点不需要 SPA 也能有页面转场。一行 @view-transition 让浏览器接管跳转动画，方向和时长都能自己定。",
    pinned: false,
    body: `多页站点做转场，以前只能靠 JS 拦截链接、手动接管导航。现在浏览器给了原生方案。

## 一行开启

在两个页面的 CSS 里都写上：

~~~css
@view-transition { navigation: auto; }
~~~

站内跳转时，浏览器会自动给旧页面和新页面建两个快照层：\`::view-transition-old(root)\` 和 \`::view-transition-new(root)\`。

## 默认观感

不加任何自定义动画时，旧页直接换成新页。想做成滑动，只需给两个快照层加动画：

~~~css
::view-transition-old(root) {
  animation: pt-out 400ms cubic-bezier(.16, 1, .3, 1) both;
}
::view-transition-new(root) {
  animation: pt-in 400ms cubic-bezier(.16, 1, .3, 1) both;
}
@keyframes pt-out { to { opacity: 0; translate: -24px 0; } }
@keyframes pt-in  { from { opacity: 0; translate: 24px 0; } }
~~~

旧页左出、新页右进，就是常见的滑动转场。

## 后退怎么办

后退应该反向。用 \`pagereveal\` 事件配合 Navigation API 判断导航方向：

~~~js
window.addEventListener("pagereveal", (e) => {
  const nav = window.navigation?.activation;
  if (!e.viewTransition || nav?.navigationType !== "traverse") return;
  if (nav.entry.index < nav.from.index) {
    document.documentElement.dataset.ptDirection = "back";
  }
});
~~~

CSS 里根据这个属性切到反向 keyframes：

~~~css
html[data-pt-direction="back"]::view-transition-old(root) { animation-name: pt-out-back; }
html[data-pt-direction="back"]::view-transition-new(root) { animation-name: pt-in-back; }
~~~

## 几条底线

* 不支持时**什么都不做**，页面照常跳转；
* \`prefers-reduced-motion: reduce\` 下关闭所有转场动画；
* 主题切换这类同文档转场要用更高优先级的选择器临时覆盖，别互相抢。

> 多页站的转场不必靠 SPA 换来。浏览器原生的这套能力，成本几乎为 ==零==。`
  },
  {
    slug: "entrance-motion-kit",
    title: "把入场动效抽成三个可复用函数：擦除、逐行、错峰",
    date: "2026-12-03",
    category: "tech",
    tags: ["css", "动效", "方法"],
    summary: "擦除揭示、逐行遮罩、错峰淡入，三段动效用同一个骨架就能复用。核心只有一条：内容默认可见，动画只做锦上添花。",
    pinned: false,
    body: `一个静态博客里，入场动效最怕两件事：**页面闪白**和**脚本失效后内容看不见**。

我把常用的三段入场动效抽成了三个小函数，共用同一套骨架。这篇文章记录这套抽象怎么做的。

## 三个动效分别解决什么问题

* **擦除揭示**：用 \`clip-path\` 从左往右裁开一块遮罩，适合横幅、图片、标题上方的一条线；
* **逐行遮罩升起**：把一段文本按行包进 \`overflow: hidden\` 的容器，让每行从下面顶上来，适合正文首段和标题；
* **错峰淡入上移**：一组元素按序号依次淡入并轻微上移，适合卡片列表。

三种动效共享同一套约束，只是初始态和缓动不一样。

## 统一的骨架

每个函数都长成同一个形状：

~~~js
function enter(el, play) {
  if (!el) return;
  if (reduceMotion()) return;           // 减少动态：直接静止显示
  if (inViewport(el)) {                  // 已在首屏：立即播
    play(el);
  } else {
    observer.observe(el);                // 滚进视口再播
  }
}
~~~

关键点只有三条：

1. **内容默认可见**。CSS 里不写 \`opacity: 0\`，初始态全靠 WAAPI 的 \`fill: 'backwards'\` 在动画期间临时提供。脚本没跑、观察器失效，页面照样能读。
2. **只动 transform / opacity / clip-path**。前两个走合成，\`clip-path\` 走绘制但只在入场时动一次，代价可控。
3. **每个元素只播一次**。\`IntersectionObserver\` 命中后 \`unobserve\`，不反复触发。

## 逐行遮罩的一个坑

要把文本按行拆开，得知道浏览器实际把它排成了几行。我的做法是：只有纯文本段落才拆；段落里一旦含链接、代码、图片，就退回整块淡入——富文本硬拆行会把结构弄乱。

~~~js
const canSplit = !node.querySelector("a, code, img, br");
~~~

拆完的每一行包成：

~~~html
<span class="lmr-line"><span>这一行的文本</span></span>
~~~

外层 \`overflow: hidden\` 负责裁切，内层用 WAAPI 做 \`translateY\` 动画，两行 CSS 就够。

## 错峰的节奏

错峰不用复杂公式，**序号 × 一个固定间隔**最稳。间隔我取 60–80ms，超过 8 个元素就封顶，避免后面几项等到不耐烦。

~~~js
items.forEach((item, i) => {
  item.animate(
    [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }],
    { duration: 500, delay: Math.min(i, 7) * 75, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "backwards" }
  );
});
~~~

## 收尾

这三段动效现在全站共用一份脚本。要新增一种入场效果，只要写一个新的 \`play(el)\`，套进同一个骨架就行。

> 动效不是堆出来的，是约束出来的。==约束越硬，复用越省心==。`
  },
  {
    slug: "static-site-github-heatmap",
    title: "给静态博客加一张零后端的 GitHub 贡献热力图",
    date: "2026-11-25",
    category: "project",
    tags: ["静态站点", "架构", "效率"],
    summary: "静态站点没有服务端，也能有一张会自己更新的贡献热力图。做法是：fetch 一个 CORS 友好的数据源，失败就回落到静态快照。",
    pinned: false,
    body: `静态博客的一个老问题：**没有后端，怎么拿到会更新的数据？**

GitHub 贡献热力图是个典型场景。我想要的是：每次打开首页都拉最新数据；拉不到，就退回本地预置的静态图。整条链路不需要任何服务端代码。

## 数据从哪来

个人主页 HTML 里的贡献图是浏览器渲染出来的，直接抓 HTML 不稳定，也有 CORS 限制。

更省事的路线是用一个 CORS 友好的社区数据源，返回结构化的 JSON：

~~~text
https://github-contributions-api.jogruber.de/v4/{user}?y=last
~~~

返回的数据是一年的逐日贡献记录，每个条目带日期、次数和颜色等级。前端自己负责渲染。

## 渲染：一张 CSS Grid 就够

热力图本质是 7 行 × N 列的格子。给容器 \`display: grid; grid-auto-flow: column; grid-template-rows: repeat(7, 1fr)\`，每个格子按数据序号自动排进去，不需要算坐标。

颜色等级直接映射成几个 class：

~~~css
.contribution-cell.level-0 { background: var(--cell-empty); }
.contribution-cell.level-1 { background: color-mix(in srgb, var(--accent) 25%, transparent); }
.contribution-cell.level-4 { background: var(--accent); }
~~~

月份轴是另一行文字，按「某列的第一格跨入新月份」打标。

## 失败就得有兜底

静态站的生命线是**永远不能因为一个远端接口挂掉而白屏**。所以拉取逻辑要显式处理三件事：

1. **超时**：用 \`AbortController\`，6 秒还没回来就放弃；
2. **失败**：不做任何改动，保留 HTML 里预置的静态热力图；
3. **重入**：请求回来前用户可能已经切走主题或重渲染过 DOM，回调里先检查容器还在不在。

~~~js
const ctrl = new AbortController();
const timer = setTimeout(() => ctrl.abort(), 6000);

fetch(API, { signal: ctrl.signal })
  .then(r => r.ok ? r.json() : Promise.reject(r.status))
  .then(data => { clearTimeout(timer); render(data); })
  .catch(() => clearTimeout(timer)); // 失败保留静态图
~~~

## 为什么不做成"完全实时"

也可以每次都等接口回来再渲染首屏。但那会让首屏被一个第三方接口绑架，不符合我给这个站定的规矩：**先有能看的静态版，再谈增强**。

所以这张热力图的真实定位是：==静态快照打底，远端数据增强==。接口活着，它就是最新的；接口挂了，它只是退回旧版，不会变成空白。

> 对静态站来说，"始终能打开"比"永远是最新的"更重要。`
  },
  {
    slug: "theme-toggle-view-transitions",
    title: "用 View Transitions 给主题切换加一段圆形扩散",
    date: "2026-11-12",
    category: "tech",
    tags: ["css", "动效", "性能"],
    summary: "深浅色切换可以不再是生硬的瞬间翻转。借浏览器的 View Transitions API，从按钮圆心扩散铺满全屏，不支持时自动退回普通切换。",
    pinned: false,
    body: `主题切换最常见的实现是：点按钮，改 \`data-theme\`，页面瞬间换色。能用，但少了点"被回应"的感觉。

View Transitions API 让这件事有了一种很干净的写法：**浏览器替你截旧页、执行改动、再截新页，中间怎么衔接由你决定。**

## API 的分工

\`document.startViewTransition(callback)\` 做三件事：

1. 截一张当前页面的快照；
2. 执行 \`callback\`，里面改 DOM（这里是切换 \`data-theme\`）；
3. 截新状态快照，暴露两个伪元素：\`::view-transition-old(root)\` 和 \`::view-transition-new(root)\`。

你只需要决定：这两张快照怎么动。

## 圆形扩散的写法

换到深色时，让**新主题快照**从按钮圆心长出来；换回浅色时，让**旧主题快照**收回按钮。半径取按钮到最远屏幕角的距离，正好铺满。

~~~js
const t = document.startViewTransition(() => applyTheme());

t.ready.then(() => {
  const small = \`circle(0px at \${cx}px \${cy}px)\`;
  const large = \`circle(\${radius}px at \${cx}px \${cy}px)\`;

  html.animate(
    { clipPath: dark ? [small, large] : [large, small] },
    {
      duration: 600,
      easing: "cubic-bezier(.4, 0, .2, 1)",
      pseudoElement: dark ? "::view-transition-new(root)" : "::view-transition-old(root)"
    }
  );
});
~~~

\`pseudoElement\` 是关键：WAAPI 允许直接驱动伪元素动画，不用写一堆全局 keyframes。

## 三个必须处理的边界

**不支持 API 或开了"减少动态"**：不要强行制造动画，直接 \`applyTheme()\` 就好。降级路径写得越早，后面越安心。

**连点**：上一次转场没结束又点了一下，用 \`document.startViewTransition\` 会自动排队，但自己也要加一个忙碌标记，避免状态错乱。

**层次关系**：两张快照默认叠在一起，需要用 \`z-index\` 明确谁在上面——深色展开时新页在上，浅色收回时旧页在上。

~~~css
html[data-direction="dark"]::view-transition-new(root) { z-index: 2; }
html[data-direction="light"]::view-transition-old(root) { z-index: 2; }
~~~

## 成本

这个方案几乎不增加代码量，动画只发生在两份快照之间，DOM 本身没被反复改写。比起手写一层遮罩再算扩散进度，它更短，也更贴合浏览器自己的节奏。

> 好用的浏览器 API 出现时，值得把原来手搓的那段代码 ==删掉==。`
  },
  {
    slug: "css-motion-60fps",
    title: "只动 transform 和 opacity：让 CSS 动效稳定 60 帧的清单",
    date: "2026-10-24",
    category: "tech",
    tags: ["css", "动效", "性能"],
    summary: "掉帧的元凶大多不是显卡，是浏览器在替你回炉重算布局。这份清单把「只动 transform 和 opacity」落成可勾选的条目。",
    pinned: true,
    body: `动效卡顿的原因，绝大多数时候不是显卡差，是浏览器在背后替你干重活。

一个元素位置变了，浏览器可能要依次经历四步：算样式、算布局、画像素、合成图层。你动画动到哪一步，决定了每一帧要付多少账。

## 为什么偏偏是 transform 和 opacity

浏览器把页面拆成一个个图层，最后一步「合成」只负责把图层拼起来。

* \`transform\` 和 \`opacity\` 只触发「合成」这一步；
* \`top\`、\`left\`、\`width\`、\`height\`、\`margin\` 会一路触发「布局 → 绘制 → 合成」全套。

同一段位移，两者看起来一样，成本差了一个数量级。

| 写法 | 触发的阶段 | 代价 |
| --- | --- | --- |
| \`transform: translateX(100px)\` | 合成 | 低 |
| \`left: 100px\` | 布局 + 绘制 + 合成 | 高 |
| \`opacity: 0.5\` | 合成 | 低 |
| \`background: red\` | 绘制 + 合成 | 中 |

## 可勾选的清单

1. [ ] 位移一律 \`transform: translate\`，不碰 \`top/left/margin\`；
2. [ ] 缩放用 \`transform: scale\`，不动 \`width/height\`；
3. [ ] 淡入淡出用 \`opacity\`；
4. [ ] 旋转用 \`transform: rotate\`；
5. [ ] 需要模糊时用 \`filter: blur\`，但要克制——它走绘制，大面积会掉帧；
6. [ ] 动画前加 \`will-change\`，动画结束移除，别让它常驻占内存；
7. [ ] 滚动监听加 \`{ passive: true }\`，别在滚动回调里读写布局；
8. [ ] 循环动画在页面隐藏时暂停（\`document.hidden\`）。

## 一个反例

同样是让卡片从左滑进来，第一种每帧都在重新排版：

~~~css
/* 差：动 left，每帧触发布局 */
.card { position: relative; animation: slide 0.3s; }
@keyframes slide { from { left: -20px; } to { left: 0; } }
~~~

第二种只动合成：

~~~css
/* 好：动 transform，只合成 */
.card { animation: slide 0.3s; }
@keyframes slide { from { transform: translateX(-20px); } to { transform: translateX(0); } }
~~~

## 什么时候可以破例

这条规矩不是教条。如果布局本身就变了——比如折叠面板要撑开容器、瀑布流要重排——那就老老实实动 \`height\`，别为了「只动 transform」把代码写得更绕。

一句话收尾：**动效的本质是骗眼睛，合成是浏览器给你开的后门，能 ==走后门== 就别翻墙。**

> 补充：\`filter\` 和 \`clip-path\` 也常被当成「能用」的属性，但它们走绘制，不是免费的。大图、全屏背景慎用。`
  },
  {
    slug: "no-build-static-blog",
    title: "不装构建工具的静态博客：file:// 双击也能跑的多页面架构",
    date: "2026-10-18",
    category: "project",
    tags: ["静态站点", "架构", "seo"],
    summary: "这个博客本身没有 package.json。文章存 JSON、页面直接读、双击就能打开，我把这套「零构建多页」的取舍记在这里。",
    pinned: true,
    body: `这个博客没有 \`package.json\`，没有 \`node_modules\`，没有打包步骤。全部文件加起来，双击 \`index.html\` 就能在浏览器里跑。

这篇文章是我自己的架构复盘：怎么在「零构建」的约束下，做出一个能搜索、能筛选、有目录的博客。

## 为什么不要构建工具

构建工具解决的是工程问题：模块化、压缩、Tree-shaking、热更新。这些对个人博客全是奢侈品。

* 我一年写不了几篇文章，打包一次省下的字节，抵不过维护配置的时间；
* 多一个构建步骤，就多一份「换台电脑跑不起来」的风险；
* 文件直接双击打开，是静态站最诚实的形态——不依赖任何服务。

## 三个关键决定

### 1. 文章存 JS，不存 JSON

浏览器在 \`file://\` 下 \`fetch\` 本地文件会被安全策略拦掉。所以文章不放 \`posts.json\`，放 \`posts.js\`：

~~~js
window.POSTS = [
  { slug: "css-motion-60fps", title: "...", body: "# 正文" }
];
~~~

页面用 \`<script src="../data/posts.js">\` 引入，拿到全局数组。JSON 做不到这点。

### 2. 一个 HTML 模板跑所有文章

文章详情页只有一份 \`post.html\`，靠 URL 参数定位：

~~~text
post.html?slug=css-motion-60fps
~~~

JS 读到 \`slug\`，从 \`POSTS\` 里找出对应文章渲染。新增文章不改任何 HTML。

### 3. 分类和标签用同一个列表页

不单独做 \`category-tech.html\`，列表页复用：

~~~text
posts.html?tag=css
posts.html?cat=tech
posts.html?q=动效
~~~

三个参数一个页面吃下，省掉十几份重复模板。

## 代价是什么

零构建不是免费的，这些地方要认：

| 放弃的东西 | 换来的东西 |
| --- | --- |
| 模块化 / npm 依赖 | 双击即开、无环境要求 |
| 自动压缩 | 手写时顺便克制体积 |
| 热更新 | 改完刷新浏览器 |
| TypeScript | 项目小，类型收益有限 |

> 判断标准一句话：**如果一套工具链带来的收益，小于它自己的维护成本，那它就该被 ==删掉==。**

## 这套架构适合谁

文章几十篇以内、一个人维护、想要长期不烂尾的博客。再往上，内容管理和搜索就该考虑真静态生成器了（Hexo、Hugo、Astro 都行）。

但那是以后的事。现在，先把这个能双击打开的版本跑起来。`
  },
  {
    slug: "single-file-toolkit",
    title: "67 个工具塞进一个 HTML：单文件工具箱的取舍",
    date: "2026-10-09",
    category: "project",
    tags: ["效率", "架构", "方法"],
    summary: "把 8 类 67 个工具塞进一个 HTML 文件，双击即用、离线可用。记录这次「体积与功能」拉锯里的每个决定。",
    pinned: false,
    body: `做「清风Studio-kit」的时候，我给自己的约束是：**一个 HTML 文件，装下所有工具，双击就能用，不联网也能用。**

最后装进去了 8 类 67 个工具。这篇文章记的是过程中的取舍。

## 为什么要单文件

理由很朴素：

* 一个文件，拷到 U 盘、发到群里、放进网盘，都是同一个动作；
* 不用装环境，不用等依赖，打开就是全部；
* 离线可用——这一点在没网的时候格外值钱。

代价也很朴素：每个字节都得自己抠。

## 三个硬约束下的决定

### 1. 不引任何 CDN

图省事可以引 Vue、引图标库、引一个轮子。但 CDN 意味着断网即残废，也和「单文件」矛盾——引了 CDN 它就不单了。

结论：全部手写。图标用内联 SVG，交互用原生 JS。

### 2. 工具共用一套壳

67 个工具不可能写 67 份 UI。每个工具只是一个配置对象：

~~~js
{ id: "json-format", name: "JSON 格式化", icon: "<svg>...", render: fn }
~~~

统一的布局、统一的主题、统一的输入输出区。加一个新工具，只加一条配置。

### 3. 体积设上限，超了砍功能

我给自己定了个心理价位：单个文件压在几百 KB 内。快到线时，砍的顺序是——

1. 先砍用得少的工具；
2. 再砍花哨的动画；
3. 最后才动核心功能。

## 最难的三个坑

**坑一：图标。** emoji 跨平台渲染不一致，图库动辄几百 KB。最后用内联 SVG 画了几十个 16×16 的线性图标，总共没几个 KB。

**坑二：主题。** 想省体积就一套配色，但纯白看久了累。最后用 CSS 变量做了明暗两套，切换只改 \`<html>\` 上的一个属性，成本约等于零。

**坑三：动效。** 单文件里塞动画库不现实，就用 \`transform\` 和 \`opacity\` 加一点过渡——和「稳定 60 帧」那篇是同一套思路。

## 值不值

值。单文件工具箱的意义不在功能多，在于**「拿到手就能用」的那种 ==确定感==**。

> 一个没有任何依赖、不会过期的文件，比一个功能更多但会烂尾的项目，有用得多。`
  }
];
