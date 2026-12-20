/* 站点配置 —— 改这里即可，不用动页面代码 */
window.SITE = {
  name: "清风个人页",
  en: "qingfengstudio",
  domain: "https://qingfengstudio.cn/",
  author: "清风",
  authorEn: "Qingfeng",
  motto: "清风绕竹，落月栖松",
  desc: "记录前端动效、静态站点与工具实践的个人技术博客。",
  email: "qingfengluoyue@gmail.com",
  github: "https://github.com/Lee-Ja7/qingfengstudio-site",
  icp: "渝ICP备2026025039",
  copyright: "© 2026 清风Studio",
  lang: "zh-CN",
  theme: "dark",              // dark | light | system
  since: 2026,

  /* ===== 动效总控 =====
     preset 三选一：
       silk  丝滑（默认）— 淡入 14px 上移，推近式转场，最稳
       drift 水波        — 淡入 24px + 轻微模糊，交叉淡化转场，慢而柔
       snap  干脆        — 淡入 8px + 微缩，横向滑动转场，快而利
     下面每一项都可以单独覆盖 preset 的默认值，删掉就用 preset 的。 */
  motion: {
    preset: "silk",
    // page: "push",       // push | crossfade | slide
    // enter: 520,         // 整页入场时长 ms
    // distance: 14,       // 入场位移 px
    // stagger: 45,        // 列表逐项延迟 ms
    // pageOut: 340        // 离场时长 ms
  },

  // 关于页三段式（身份 / 态度 / 用途），可自行修改
  intro: [
    "清风，前端开发。",
    "白天写页面，晚上琢磨动效为什么掉帧。",
    "这里放那些在别处放不下的笔记。"
  ],

  /* 项目分两组：项目（app / desktop）在前，网页（web）在后。
     projects.html 目前仍是手写，改项目时两处都要动。
     字段顺序：name 名称 / desc 简介 / meta 标签 / href 链接（无链接则省略）。 */
  projects: {
    project: [
      {
        name: "重科小助手 App",
        desc: "一站式解决校园同学的日常问题。",
        meta: "Kotlin · Android",
        href: "https://ea.qingfengstudio.cn",
        out: true
      },
      {
        name: "批量照片处理",
        desc: "批量修改照片信息与照片格式。",
        meta: "Android · Windows",
        href: "https://photo.qingfengstudio.cn/#contact",
        repo: "https://github.com/Lee-Ja7/Batch-Photo-File-Info-Editor",
        out: true
      },
      {
        name: "汽水音乐批量分类",
        desc: "将文件夹内的音乐一键分类并导入到汽水音乐歌单里面。",
        meta: "Windows",
        href: "https://qs-music.qingfengstudio.cn",
        out: true
      },
      {
        name: "渝旅-你的重庆旅游规划助手",
        desc: "自助规划重庆旅游路线，计算开销，也可以接入 AI 进行分析。",
        meta: "Web",
        href: "https://cqtravel.qingfengstudio.cn",
        out: true
      }
    ],
    web: [
      {
        name: "重科摇摇乐",
        desc: "随机摇出和园、容园、校外的美食与娱乐去处。",
        meta: "Web",
        href: "https://choice.qingfengstudio.cn",
        out: true
      },
      {
        name: "小工具合集",
        desc: "常用小工具收在一处，要用了直接打开。",
        meta: "Web",
        href: "https://kit.qingfengstudio.cn",
        out: true
      },
      {
        name: "3D圣诞树",
        desc: "精美华丽的圣诞树，可手势操控也可变化多种形态。",
        meta: "Web",
        href: "https://tree.qingfengstudio.cn",
        out: true
      },
      {
        name: "雾溪实验室·Wuxi Lab 2001",
        desc: "中文转乱码转译码器 V1.2，千禧风格。",
        meta: "Web",
        href: "https://wuxi.qingfengstudio.cn/",
        out: true
      },
      {
        name: "Easter Eggs",
        desc: "彩蛋的内容需要你自己去发掘哦。",
        meta: "Web",
        out: true
      },
      {
        name: "雨夜便利店街角（三渲二微缩场景）",
        desc: "雨夜里的便利店街角，用三渲二风格搭一座可细细看的微缩场景。",
        meta: "Web · 3D 场景",
        href: "https://rainy.qingfengstudio.cn",
        out: true
      },
      {
        name: "jhey.dev 博客动效灵感库",
        desc: "整理 jhey.dev 的动效原型，按博客场景归类，方便随时翻看借鉴。",
        meta: "Web · 动效",
        href: "https://jhey.qingfengstudio.cn",
        out: true
      }
    ]
  },

  nav: [
    { label: "首页", href: "index.html" },
    { label: "文章", href: "posts.html" },
    { label: "项目", href: "projects.html" },
    { label: "关于", href: "about.html" },
    { label: "友链", href: "links.html" },
    { label: "联系", href: "contact.html" }
  ],

  categories: [
    { slug: "tech", name: "技术学习", desc: "前端、动效与性能的笔记。" },
    { slug: "project", name: "项目记录", desc: "做过的项目，和其中的取舍。" }
  ],

  tags: ["css", "动效", "性能", "静态站点", "架构", "seo", "ai", "效率", "方法"],

  // 友链（真实友链后续替换，示例已标注）
  links: [
    { name: "清风Studio-kit", url: "#", desc: "示例占位 · 单文件工具箱" },
    { name: "示例友链", url: "#", desc: "示例占位 · 后续替换" },
    { name: "示例友链", url: "#", desc: "示例占位 · 后续替换" }
  ]
};
