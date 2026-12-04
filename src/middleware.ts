import { defineMiddleware } from "astro:middleware";

// public/games 下是静态目录，本地 dev 访问 /games 不会自动补 index.html，
// 这里显式跳到 /games/index.html，和线上静态托管的目录索引行为保持一致。
export const onRequest = defineMiddleware((context, next) => {
  const { pathname } = context.url;
  if (pathname === "/games" || pathname === "/games/") {
    return context.redirect("/games/index.html");
  }
  return next();
});
