import { defineAstroPaperConfig } from "./src/types/config";

export default defineAstroPaperConfig({
  site: {
    url: "https://melody-raven.github.io/OpaoGuard",
    title: "Opao团队的博客",
    description: "Opao 团队的技术博客：项目动态、开发记录与经验分享。",
    author: "Opao",
    profile: "https://github.com/Melody-Raven",
    ogImage: "default-og.jpg",
    lang: "zh-CN",
    timezone: "Asia/Shanghai",
    dir: "ltr",
  },
  posts: {
    perPage: 4,
    perIndex: 4,
  },
  features: {
    lightAndDarkMode: true,
    dynamicOgImage: true,
    showArchives: true,
    showBackButton: true,
    editPost: {
      enabled: true,
      url: "https://github.com/Melody-Raven/OpaoGuard/edit/main/",
    },
    search: "pagefind",
    toc: true,
    comments: {
      provider: "giscus",
      repo: "Melody-Raven/OpaoGuard",
      repoId: "R_kgDOVnVCWg",
      category: "Announcements",
      categoryId: "DIC_kwDOVnVCWs4DKrRb",
      mapping: "pathname",
      strict: false,
      reactionsEnabled: true,
      inputPosition: "top",
      lang: "zh-CN",
    },
  },
  socials: [
    { name: "github", url: "https://github.com/Melody-Raven" },
  ],
  shareLinks: [
    { name: "whatsapp", url: "https://wa.me/?text=" },
    { name: "facebook", url: "https://www.facebook.com/sharer.php?u=" },
    { name: "x", url: "https://x.com/intent/post?url=" },
    { name: "telegram", url: "https://t.me/share/url?url=" },
    { name: "pinterest", url: "https://pinterest.com/pin/create/button/?url=" },
    { name: "mail", url: "mailto:?subject=See%20this%20post&body=" },
  ],
});
