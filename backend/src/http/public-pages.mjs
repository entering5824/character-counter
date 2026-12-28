import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { origin, paths, publicCopy, games, gamePaths, demoVideo } from "../../../shared/publicPages.js";
import { policies } from "../../../shared/policies.js";
import { canonicalGameId, GAME_IDS, GAMES } from "../../../shared/games/ids.js";

const escape = value => value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const url = (path, lang) => origin + path + (lang === "en" ? "?lang=en" : "");

// Bound the cost of the first render. The public API shares this pending read.
async function showcaseStats(service, lang, copy) {
  if (!service) return "";
  let timer;
  try {
    const stats = await Promise.race([
      service.stats(),
      new Promise(resolve => { timer = setTimeout(() => resolve(null), 200); }),
    ]);
    if (!stats) return "";
    const fmt = new Intl.NumberFormat(lang === "vi" ? "vi-VN" : "en-US");
    const byGame = GAME_IDS.map(id => [GAMES[id].label, stats.totalPullsTracked[id] ?? 0]);
    const total = byGame.reduce((sum, [, count]) => sum + count, 0);
    const rows = [[copy.stats.accounts, stats.totalUniqueStreamers], [copy.stats.active, stats.activeLast7Days],
      [copy.stats.total, total], ...byGame];
    if (rows.some(([, count]) => !Number.isFinite(count))) return "";
    return "<dl>" + rows.map(([label, count]) =>
      "<dt>" + escape(label) + "</dt><dd>" + fmt.format(count) + "</dd>").join("") + "</dl>";
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

export function registerPublicPages(app, root, { measurements, publicService, registrationClosed }) {
  app.get("/robots.txt", (_, res) => res.type("text").send("User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n"));
  app.get("/sitemap.xml", (_, res) => res.type("xml").send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    paths.flatMap(path => ["vi","en"].map(lang => "<url><loc>" + url(path,lang) + "</loc></url>")).join("") + "</urlset>"));
  app.get("/index.html", (_, res) => res.redirect(301, "/"));
  let template;
  app.get(/^(?!\/(?:api|health|ready)(?:\/|$)).*/, async (req, res, next) => {
    const path = req.path.replace(/\/+$/, "") || "/";
    const indexable = paths.includes(path);
    if (indexable && (req.path !== path || req.query.lang === "vi")) {
      const params = new URLSearchParams(req.originalUrl.split("?").slice(1).join("?"));
      if (req.query.lang === "vi") params.delete("lang");
      return res.redirect(301, path + (params.size ? "?" + params : ""));
    }
    const profile = /^\/u\/[^/]+(?:\/([^/]+))?$/.exec(path);
    const overlay = /^\/(?:en\/)?obs(?:\/([^/]+))?$/.exec(path);
    if (!profile && /\.[^/]+$/.test(path)) return next();
    const game = profile?.[1] || overlay?.[1];
    const known = indexable || /^\/(login|register|account|admin(?:\/[^/]+\/roster)?)$/.test(path)
      || ((profile || overlay) && (!game || canonicalGameId(game)));
    if (!known) res.status(404);
    if (!indexable || (req.query.lang && !["vi","en"].includes(req.query.lang))) res.set("X-Robots-Tag","noindex");
    try {
      if (!template) {
        const html = await readFile(join(root, "index.html"), "utf8");
        template = registrationClosed
          ? html.replace("</head>", '<meta name="cc-registration" content="closed"></head>') : html;
      }
      res.set("Cache-Control","no-cache").type("html");
      const shell = measurements && ["/", "/register", "/login"].includes(path)
        ? template.replace("</head>", '<meta name="cc-measurements" content="1"></head>') : template;
      if (!indexable) return res.send(shell);
      const lang = req.query.lang && req.query.lang !== "vi" ? "en" : "vi";
      const copy = publicCopy(lang);
      const [heading, description] = copy.pages[path];
      const title = heading + " | Character Counter";
      const canonical = url(path,lang);
      const link = (href, label) => '<a href="' + url(href,lang).slice(origin.length) + '">' + escape(label) + '</a>';
      const sections = copy.articles[path] || policies[lang][path.slice(1)] || [];
      const renderSections = (items, tag) => items.map(([h, p]) =>
        "<" + tag + ">" + escape(h) + "</" + tag + "><p>" + escape(p) + "</p>").join("");
      let body = "<main><h1>" + escape(heading) + "</h1><p>" + escape(description) + "</p>";
      if (path === "/" || path === "/showcase") body += "<p>" + escape(games) + "</p>";
      if (path === "/showcase") {
        body += await showcaseStats(publicService, lang, copy);
        body += "<p>" + escape(copy.stats.note) + "</p>";
      }
      body += renderSections(sections, "h2");
      if (path === "/guides/obs-overlay") body += '<a href="' + escape(demoVideo) + '">' + escape(copy.demoVideoLabel) + '</a>';
      if (path === "/" || Object.hasOwn(gamePaths, path)) {
        body += "<h2>" + escape(copy.guide) + "</h2><ol>" +
          copy.steps.map(s => "<li>" + escape(s) + "</li>").join("") +
          "</ol><h2>" + escape(copy.faq) + "</h2>" + renderSections(copy.answers, "h3");
      }
      if (path === "/about") body += '<a href="https://github.com/entering5824/character-counter">Character Counter · GitHub</a>';
      body += "<nav>" + [link("/login",copy.login),...(registrationClosed ? [] : [link("/register",copy.start)]),...paths.map(p => link(p,copy.pages[p][0]))].join(" · ") + "</nav></main>";
      let tags = '<link rel="canonical" href="' + canonical + '"><meta property="og:url" content="' + canonical + '">';
      for (const code of ["vi","en"]) tags += '<link rel="alternate" hreflang="' + code + '" href="' + url(path,code) + '">';
      tags += '<link rel="alternate" hreflang="x-default" href="' + url(path,"vi") + '"><meta property="og:locale" content="' + (lang === "vi" ? "vi_VN" : "en_US") + '">';
      if (path === "/") tags += '<script type="application/ld+json">' + JSON.stringify({"@context":"https://schema.org","@type":"WebApplication",name:"Character Counter",url:canonical,description,inLanguage:lang,applicationCategory:"UtilitiesApplication",operatingSystem:"Web browser",isAccessibleForFree:true,creator:{"@type":"Person",name:"Entering5824",url:"https://github.com/entering5824"},sameAs:["https://github.com/entering5824/character-counter"]}) + '</script>';
      res.send(shell.replace('lang="vi"', 'lang="' + lang + '"')
        .replace(/<title>.*?<\/title>/, "<title>" + escape(title) + "</title>" + tags)
        .replace(/((?:name="description"|property="og:description") content=")[^"]*/g, "$1" + escape(description))
        .replace(/(property="og:title" content=")[^"]*/, "$1" + escape(title))
        .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>'));
    } catch (error) { next(error); }
  });
}
