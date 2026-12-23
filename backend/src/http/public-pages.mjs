import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { origin, paths, publicCopy, games } from "../../../shared/publicPages.js";
import { policies } from "../../../shared/policies.js";
import { canonicalGameId } from "../../../shared/games/ids.js";

const escape = value => value.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const url = (path, lang) => origin + path + (lang === "en" ? "?lang=en" : "");

export function registerPublicPages(app, root) {
  app.get("/robots.txt", (_, res) => res.type("text").send("User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n"));
  app.get("/sitemap.xml", (_, res) => res.type("xml").send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    paths.flatMap(path => ["vi","en"].map(lang => "<url><loc>" + url(path,lang) + "</loc></url>")).join("") + "</urlset>"));
  app.get("/index.html", (_, res) => res.redirect(301, "/"));
  let template;
  app.get(/^(?!\/(?:api|health|ready)(?:\/|$)).*/, async (req, res, next) => {
    const path = req.path.replace(/\/+$/, "") || "/";
    const indexable = paths.includes(path);
    const profile = /^\/u\/[^/]+(?:\/([^/]+))?$/.exec(path);
    const overlay = /^\/(?:en\/)?obs(?:\/([^/]+))?$/.exec(path);
    if (!profile && /\.[^/]+$/.test(path)) return next();
    const game = profile?.[1] || overlay?.[1];
    const known = indexable || /^\/(login|register|account|admin(?:\/[^/]+\/roster)?)$/.test(path)
      || ((profile || overlay) && (!game || canonicalGameId(game)));
    if (!known) res.status(404);
    if (!indexable || (req.query.lang && !["vi","en"].includes(req.query.lang))) res.set("X-Robots-Tag","noindex");
    try {
      template ??= await readFile(join(root,"index.html"),"utf8");
      res.set("Cache-Control","no-cache").type("html");
      if (!indexable) return res.send(template);
      const lang = req.query.lang && req.query.lang !== "vi" ? "en" : "vi";
      const copy = publicCopy(lang);
      const [heading, description] = copy.pages[path];
      const title = heading + " | Character Counter";
      const canonical = url(path,lang);
      const link = (href, label) => '<a href="' + url(href,lang).slice(origin.length) + '">' + escape(label) + '</a>';
      const sections = path === "/" ? copy.answers : policies[lang][path.slice(1)] || [];
      let body = "<main><h1>" + escape(heading) + "</h1><p>" + escape(description) + "</p>";
      if (path === "/" || path === "/showcase") body += "<p>" + escape(games) + "</p>";
      if (path === "/") body += "<h2>" + copy.guide + "</h2><ol>" + copy.steps.map(s => "<li>" + escape(s) + "</li>").join("") + "</ol><h2>" + copy.faq + "</h2>";
      const tag = path === "/" ? "h3" : "h2";
      body += sections.map(([h,p]) => "<" + tag + ">" + escape(h) + "</" + tag + "><p>" + escape(p) + "</p>").join("");
      body += "<nav>" + [link("/login",copy.login),link("/register",copy.start),...paths.map(p => link(p,copy.pages[p][0]))].join(" · ") + "</nav></main>";
      let tags = '<link rel="canonical" href="' + canonical + '"><meta property="og:url" content="' + canonical + '">';
      for (const code of ["vi","en"]) tags += '<link rel="alternate" hreflang="' + code + '" href="' + url(path,code) + '">';
      if (path === "/") tags += '<script type="application/ld+json">' + JSON.stringify({"@context":"https://schema.org","@type":"WebApplication",name:"Character Counter",url:canonical,description,inLanguage:lang}) + '</script>';
      res.send(template.replace('lang="vi"', 'lang="' + lang + '"')
        .replace(/<title>.*?<\/title>/, "<title>" + escape(title) + "</title>" + tags)
        .replace(/((?:name="description"|property="og:description") content=")[^"]*/, "$1" + escape(description))
        .replace(/(property="og:title" content=")[^"]*/, "$1" + escape(title))
        .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>'));
    } catch (error) { next(error); }
  });
}
