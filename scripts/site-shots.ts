// Screenshots the public page (/) and checks its main interactions, downloads included.
// Needs `pnpm dev` running. Output: $SHOTS_DIR or ./.shots/site.
import fs from "node:fs";
import path from "node:path";
import { chromium, devices, type Page } from "playwright";
import { auditLayout } from "./layout-audit";

const base = process.env.BASE_URL ?? "http://localhost:5180";
const out = process.env.SHOTS_DIR ?? path.resolve(".shots/site");
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let failed = 0;
const check = (name: string, ok: boolean, extra: unknown = "") => {
  if (!ok) failed++;
  console.log(ok ? "ok  " : "FAIL", name, extra);
};
const shot = (p: Page, name: string) => p.screenshot({ path: path.join(out, `${name}.png`) });

async function open(kind: "phone" | number, theme: "light" | "dark", query = "") {
  const opts = kind === "phone" ? { ...devices["iPhone 13"] } : { viewport: { width: kind, height: 950 } };
  const ctx = await browser.newContext({ ...opts, colorScheme: "dark", acceptDownloads: true });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && console.log("CONSOLE", m.text()));
  await page.addInitScript((t) => localStorage.setItem("oars-theme", t), theme);
  await page.goto(`${base}/${query}`);
  await page.locator("[data-card]").first().waitFor();
  await page.waitForTimeout(800);
  const over = await page.evaluate(() => [...document.querySelectorAll("main, main > div")].map((e) => e.scrollWidth - e.clientWidth));
  check(`no sideways overflow (${kind})`, over.every((n) => n <= 0), over);
  return page;
}

/** Width and height from a PNG's header. */
const pngSize = (file: string) => {
  const b = fs.readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

for (const [k, t] of [["phone", "light"], ["phone", "dark"], [768, "light"], [1440, "light"], [1440, "dark"]] as const) {
  const p = await open(k, t);
  await shot(p, `list-${t}-${k}`);
  await p.context().close();
}

// Phone: search, open a club, download every size.
const p = await open("phone", "light");
const text = await p.locator("body").innerText();
check("no internal words or other sources", !/OarSpotter|RegattaCentral|Row Timer|Wikipedia|Difficulty|Status|Method|admin/i.test(text));
await p.getByRole("searchbox", { name: "Search clubs" }).fill("tacoma");
await p.waitForTimeout(400);
const firstName = await p.locator("[data-card]").first().innerText();
check("name match comes first", firstName.startsWith("Tacoma Rowing"), firstName.split("\n")[0]);
await shot(p, "search-phone");
await p.locator("[data-card]").first().click();
await p.getByRole("dialog").waitFor();
await p.waitForTimeout(500);
await shot(p, "sheet-phone");
check("open club has its own address", new URL(p.url()).pathname === "/tacoma-rowing", p.url());
const dl = p.getByRole("dialog");
const expect = { svg: null, "1000px": [1000, 527], "200px": [200, 105], "50px": [50, 26] } as const;
for (const [name, size] of Object.entries(expect)) {
  const button = name === "svg" ? dl.getByRole("button", { name: /^Download design/ }) : dl.getByRole("button", { name: new RegExp(`, ${name.replace("px", "")} ×`) });
  const [download] = await Promise.all([p.waitForEvent("download"), button.click()]);
  const file = path.join(out, download.suggestedFilename());
  await download.saveAs(file);
  if (size) check(`PNG ${name}`, JSON.stringify(pngSize(file)) === JSON.stringify(size) && file.endsWith(`-engineroom-${name}.png`), [download.suggestedFilename(), pngSize(file)]);
  else check("SVG download", fs.readFileSync(file, "utf8").startsWith("<svg") && file.endsWith("-engineroom.svg"), download.suggestedFilename());
}
await dl.locator("> div").nth(2).evaluate((e) => e.scrollTo({ top: e.scrollHeight }));
await shot(p, "sheet-phone-bottom");
const before = await dl.getByRole("heading").innerText();
await dl.getByRole("button", { name: "Next" }).click();
await p.waitForTimeout(200);
check("next club", before !== (await dl.getByRole("heading").innerText()));
await p.getByRole("button", { name: "Close" }).click();

// Filters on a phone.
await p.getByRole("button", { name: "Clear search" }).click();
await p.getByRole("button", { name: "Country", exact: true }).click();
await p.keyboard.type("canad");
await p.waitForTimeout(250);
await shot(p, "country-menu-phone");
await p.keyboard.press("Enter");
await p.keyboard.press("Escape");
await p.waitForTimeout(300);
check("filter is in the URL", /country=Canada/.test(p.url()), p.url());
await shot(p, "filtered-phone");
await p.context().close();

// A club with no design, and the desktop dialog.
const none = await open(1440, "light", (await (await fetch(`${base}/site-data.json`)).json()).clubs.find((c: { svg: string | null }) => !c.svg).slug);
await shot(none, "no-design-1440");
check("no downloads without a design", (await none.getByRole("dialog").getByRole("button", { name: /^Download/ }).count()) === 0);
await none.context().close();
const d = await open(1440, "dark", "tacoma-rowing");
await shot(d, "dialog-dark-1440");
await d.context().close();


// Layout: nothing cut off, off screen, truncated or too small to tap, at every common width,
// in every state: plain, with long filter values, with menus open, and with the longest club open.
type Club = { slug: string; name: string; country: string; location: string; category: string; website: string | null; svg: string | null };
const all: Club[] = (await (await fetch(`${base}/site-data.json`)).json()).clubs;
const longest = (f: (c: Club) => string) => all.reduce((a, c) => (f(c).length > f(a).length ? c : a));
const longName = longest((c) => c.name);
const longPlace = longest((c) => [c.location, c.country].join(", "));
// Long filter values that still match a club, so the list isn't empty.
const longFilters = longest((c) => (c.location ? c.country + c.location + c.category : ""));
// A 1x1 PNG, for photo uploads.
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const states: Array<[string, string, ((p: Page) => Promise<void>)?]> = [
  ["plain", ""],
  ["long filters", `?q=${encodeURIComponent(longFilters.name.split(" ")[0]!)}&country=${encodeURIComponent(longFilters.country)}&type=${encodeURIComponent(longFilters.category)}&city=${encodeURIComponent(longFilters.location)}`],
  ["sort menu", "", async (p) => { await p.getByRole("combobox", { name: "Sort by" }).click(); }],
  ["club type menu", "", async (p) => { await p.getByRole("button", { name: "Club type", exact: true }).click(); }],
  ["longest name", longName.slug],
  ["longest place", longPlace.slug],
  ["no design", all.find((c) => !c.svg)!.slug],
  ["about", "/about"],
  ["contact", "/contact"],
  ["topic menu", "/contact", async (p) => { await p.getByRole("combobox", { name: "Topic" }).click(); }],
  ["design errors", "/contact?topic=design", async (p) => { await p.getByRole("button", { name: "Send" }).click(); }],
  ["design with photos", `/contact?topic=design&club=${longName.slug}`, async (p) => {
    await p.locator("input[type=file]").setInputFiles(Array.from({ length: 4 }, (_, i) => ({ name: `oar-${i}.png`, mimeType: "image/png", buffer: PIXEL })));
  }],
  ["idea errors", "/contact?topic=idea", async (p) => { await p.getByRole("button", { name: "Send" }).click(); }],
  ["register errors", "/contact?topic=register", async (p) => { await p.getByRole("button", { name: "Register club" }).click(); }],
  ["register with photos", `/contact?topic=register&club=${longName.slug}`, async (p) => {
    await p.locator("input[type=file]").setInputFiles(Array.from({ length: 5 }, (_, i) => ({ name: `blade-${i}.png`, mimeType: "image/png", buffer: PIXEL })));
    await p.getByRole("button", { name: "Register club" }).click();
  }],
  ["kind of club menu", "/contact?topic=register", async (p) => { await p.getByRole("combobox", { name: "Kind of club" }).click(); }],
];
// The audit must catch the original bug: a sort menu cut off at the edge of a row that scrolls sideways.
{
  const t = await browser.newPage({ viewport: { width: 320, height: 400 } });
  await t.setContent(`<main><div style="display:flex;overflow-x:auto;gap:8px;width:320px"><button style="width:120px;height:40px">Country</button><button style="width:120px;height:40px">City</button><button style="width:160px;height:40px">Name, A to Z</button></div><span style="display:block;width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Wellesley Island, NY, USA</span></main>`);
  const found = await auditLayout(t, { minTarget: 40 });
  check("audit catches cut-off controls and truncated text", found.some((f) => f.includes("Name, A to Z")) && found.some((f) => f.includes("truncated")), found);
  await t.close();
}
const WIDTHS = [320, 360, 375, 390, 414, 430, 600, 768, 1024, 1280, 1440];
let worst: string[] = [];
for (const w of WIDTHS) {
  const phone = w < 640;
  const ctx = await browser.newContext({ viewport: { width: w, height: phone ? 760 : 900 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
  const page = await ctx.newPage();
  for (const [label, query, act] of states) {
    const isPage = query.startsWith("/");
    await page.goto(isPage ? `${base}${query}` : `${base}/${query}`);
    await page.locator(isPage ? "h1" : "[data-card]").first().waitFor();
    const isClub = !!query && !query.startsWith("?") && !isPage;
    if (isClub) await page.getByRole("dialog").waitFor();
    if (act) await act(page);
    await page.waitForTimeout(450);
    const problems = await auditLayout(page, { minTarget: phone ? 40 : 0 });
    // Scroll the open sheet to the end too, so the downloads and details are checked as well.
    if (isClub) {
      await page.getByRole("dialog").locator("> div").nth(phone ? 2 : 1).evaluate((e) => e.scrollTo({ top: e.scrollHeight }));
      await page.waitForTimeout(150);
      problems.push(...(await auditLayout(page, { minTarget: phone ? 40 : 0 })));
    }
    const unique = [...new Set(problems)];
    if (w === 320) await page.screenshot({ path: path.join(out, `w320-${label.replace(/\s+/g, "-")}.png`) });
    check(`layout ${w}px, ${label}`, unique.length === 0, unique.slice(0, 6));
    if (unique.length) {
      await page.screenshot({ path: path.join(out, `layout-fail-${w}-${label.replace(/\s+/g, "-")}.png`) });
      worst = worst.length ? worst : unique;
    }
  }
  await ctx.close();
}

// Club addresses: /<slug> opens the club, old ?club= links move to /<slug>, Back closes, unknown slugs fall back.
{
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const u = await ctx.newPage();
  const path_ = () => new URL(u.url()).pathname + new URL(u.url()).search;
  const heading = () => u.getByRole("dialog").getByRole("heading").innerText();
  await u.goto(`${base}/tacoma-rowing`);
  await u.getByRole("dialog").waitFor();
  check("/<slug> opens that club", (await heading()) === "Tacoma Rowing" && path_() === "/tacoma-rowing", path_());
  await u.getByRole("button", { name: "Close" }).click();
  await u.waitForTimeout(300);
  check("closing a linked club shows the list at /", path_() === "/" && (await u.getByRole("dialog").count()) === 0, path_());
  await u.goto(`${base}/?club=tacoma-rowing&q=tacoma`);
  await u.getByRole("dialog").waitFor();
  await u.waitForTimeout(300);
  check("old ?club= links move to /<slug>, keeping the search", path_() === "/tacoma-rowing?q=tacoma", path_());
  await u.goto(`${base}/?q=tacoma`);
  await u.locator("[data-card]").first().click();
  await u.getByRole("dialog").waitFor();
  const opened = path_();
  await u.getByRole("button", { name: "Next" }).click();
  await u.waitForTimeout(200);
  const next = path_();
  check("opening and browsing change the address", opened.startsWith("/tacoma-rowing?q=tacoma") && next !== opened && /^\/[a-z0-9-]+\?q=tacoma$/.test(next), [opened, next]);
  await u.goBack();
  await u.waitForTimeout(400);
  check("Back closes the club and keeps the search", path_() === "/?q=tacoma" && (await u.getByRole("dialog").count()) === 0, path_());
  await u.goForward();
  await u.getByRole("dialog").waitFor();
  check("Forward reopens it", path_() === next, path_());
  await u.getByRole("button", { name: "Close" }).click();
  await u.waitForTimeout(400);
  check("closing goes back, so Back doesn't reopen it", path_() === "/?q=tacoma", path_());
  await u.goto(`${base}/not-a-real-club`);
  await u.locator("[data-card]").first().waitFor();
  await u.waitForTimeout(400);
  check("an unknown slug falls back to the list", path_() === "/" && (await u.getByRole("dialog").count()) === 0, path_());
  await ctx.close();
}

// One person made this site, so its text never says "we", "us" or "our". And it uses American spelling.
{
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const u = await ctx.newPage();
  const found: string[] = [];
  const spelling: string[] = [];
  const none = all.find((x) => !x.svg)!.slug;
  for (const path_ of ["/", "/tacoma-rowing", `/${none}`, "/about", "/contact", "/contact?topic=register", "/contact?topic=design", "/contact?topic=other"]) {
    await u.goto(`${base}${path_}`);
    await u.locator(path_.startsWith("/contact") || path_ === "/about" ? "h1" : "[data-card]").first().waitFor();
    await u.waitForTimeout(300);
    if (path_.startsWith("/contact")) await u.getByRole("button", { name: /^(Send|Register club)$/ }).click();
    const text = await u.evaluate(() => document.body.innerText + " " + [...document.querySelectorAll("[aria-label],[placeholder],[title],img[alt]")].map((e) => e.getAttribute("aria-label") ?? e.getAttribute("placeholder") ?? e.getAttribute("title") ?? e.getAttribute("alt")).join(" "));
    const hits = text.match(/\b(we|us|our|ours|we're|we've|we'll)\b/gi);
    if (hits) found.push(`${path_}: ${[...new Set(hits)].join(", ")}`);
    // American spelling throughout.
    const british = text.match(/\b\w*(colour|centre|grey|programme|licence|favour|behaviour|neighbour|catalogue|travell|cancell|labelled|organis|recognis|realis|normalis|optimis|analys(e|ed|ing)\b|whilst|amongst)\w*/gi);
    if (british) spelling.push(`${path_}: ${[...new Set(british)].join(", ")}`);
  }
  check('no "we", "us" or "our" in the text', found.length === 0, found);
  check("American spelling in the text", spelling.length === 0, spelling);
  await ctx.close();
}

// Header buttons, the About page, and the Contact page's two forms.
{
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  // Never reach the real Formspree form: answer each send with the next reply in this list.
  const replies: { status: number; body: unknown }[] = [];
  const sent: string[] = [];
  await ctx.route("https://formspree.io/**", async (route) => {
    sent.push(route.request().postDataBuffer()?.toString("latin1") ?? "");
    const r = replies.shift() ?? { status: 500, body: {} };
    await route.fulfill({ status: r.status, contentType: "application/json", body: JSON.stringify(r.body) });
  });
  // Nor the real Blob store: hand out a fake upload token, and accept each photo at a made-up address.
  const uploaded: string[] = [];
  await ctx.route("**/api/upload", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ type: "blob.generate-client-token", clientToken: "vercel_blob_client_teststore_x" }) }),
  );
  await ctx.route("https://vercel.com/api/blob/**", async (route) => {
    const name = new URL(route.request().url()).searchParams.get("pathname") ?? "";
    const url = `https://teststore.public.blob.vercel-storage.com/${name}`;
    uploaded.push(name);
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ url, downloadUrl: `${url}?download=1`, pathname: name, contentType: "image/png", contentDisposition: "inline" }) });
  });
  const u = await ctx.newPage();
  u.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  const at = () => new URL(u.url()).pathname + new URL(u.url()).search;
  await u.goto(`${base}/?q=tacoma`);
  await u.locator("[data-card]").first().waitFor();
  await u.getByRole("link", { name: "About EngineRoom Oars" }).click();
  await u.getByRole("heading", { name: "About EngineRoom Oars" }).waitFor();
  const aboutText = await u.locator("main").innerText();
  check("About page credits OarSpotter and Doug Rathburn", /OarSpotter/.test(aboutText) && /Doug Rathburn/.test(aboutText));
  const sig = u.locator("[data-signature]");
  check("About page is signed by Chris Gregory", ((await sig.innerText()).trim() || (await sig.locator("img").getAttribute("alt"))) === "Chris Gregory");
  const hrefs = await u.locator("main a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  check("About links to OarSpotter, its thanks page and the contact page", ["https://www.oarspotter.com", "https://www.oarspotter.com/thanks.html", "/contact"].every((h) => hrefs.includes(h)), hrefs);
  check("About has its own title", (await u.title()) === "About · EngineRoom Oars", await u.title());
  await u.goBack();
  await u.locator("[data-card]").first().waitFor();
  check("Back from About returns to the search", at() === "/?q=tacoma", at());

  await u.getByRole("link", { name: "Contact", exact: true }).click();
  await u.getByRole("heading", { name: "Contact" }).waitFor();
  check("Contact button opens /contact", at() === "/contact", at());
  check("before a topic, only the topic shows", (await u.locator("form input, form textarea").count()) === 0);
  await u.getByRole("button", { name: "Send" }).click();
  check("the topic is required", (await u.getByText("Please choose a topic.").count()) === 1);
  const pick = async (label: string) => {
    await u.getByRole("combobox", { name: "Topic" }).click();
    await u.getByRole("option", { name: label }).click();
    await u.waitForTimeout(150);
  };
  const labels = async () => (await u.locator("form label").allInnerTexts()).map((l) => l.replace(/\s+/g, " ").trim());
  await pick("An idea for the site");
  check("an idea asks for a message and an email", JSON.stringify(await labels()) === JSON.stringify(["Topic", "Message", "Your email"]), await labels());
  await u.getByRole("button", { name: "Send" }).click();
  check("an idea needs a message and an email", (await u.getByText("Please write a message.").count()) === 1 && (await u.getByText("Please add your email").count()) === 1);
  await u.getByLabel("Your email").fill("rower@example.com");
  await u.getByLabel("Message").fill("Lovely site.");
  replies.push({ status: 200, body: { ok: true } });
  await u.getByRole("button", { name: "Send" }).click();
  await u.getByText("Thanks, your message was sent.").waitFor();
  const idea = sent.at(-1) ?? "";
  check("the message goes to Formspree with its fields", ["rower@example.com", "Lovely site.", "An idea for the site", 'name="topic"'].every((x) => idea.includes(x)));
  await shot(u, "contact-sent-phone");
  await u.getByRole("button", { name: "Send another message" }).click();
  check("sending another clears the message", (await u.getByLabel("Message").inputValue()) === "");
  await pick("A design is wrong");
  check("a wrong design asks which club", JSON.stringify(await labels()) === JSON.stringify(["Topic", "Which club?", "What's wrong with it?", "Photos (optional)", "Add photos Tap to choose, or drop them here. Up to 10, 30 MB each.", "Your email"]), await labels());
  check("answers carry over between topics", (await u.getByLabel("Your email").inputValue()) === "rower@example.com");
  await u.locator("input[type=file]").setInputFiles([{ name: "oar.png", mimeType: "image/png", buffer: PIXEL }]);
  check("a wrong design can include photos", (await u.getByRole("list", { name: "Chosen photos" }).locator("li").count()) === 1);
  await u.getByLabel("Which club?").fill("Tacoma Rowing");
  await u.getByLabel("What's wrong with it?").fill("The red is too bright.");
  replies.push({ status: 422, body: { errors: [{ code: "EMAIL_INVALID", message: "Please give a valid email." }] } });
  await u.getByRole("button", { name: "Send" }).click();
  await u.getByRole("alert").waitFor();
  check("photos are optional for a wrong design", (await u.locator("form [id$=-error]").count()) === 0);
  const design = sent.at(-1) ?? "";
  check("photos go to Blob, and the message links to them", JSON.stringify(uploaded) === JSON.stringify(["contact/oar.png"]) && design.includes("https://teststore.public.blob.vercel-storage.com/contact/oar.png") && !design.includes("filename="), uploaded);
  check("a refused send shows Formspree's reason and keeps the answers", /Please give a valid email/.test(await u.getByRole("alert").innerText()) && (await u.getByLabel("What's wrong with it?").inputValue()) === "The red is too bright.");
  await shot(u, "contact-failed-phone");
  await u.getByRole("button", { name: "Remove oar.png" }).click();

  await pick("Register my club");
  check("the topic is in the address", at() === "/contact?topic=register", at());
  check("registering asks for the club's details", JSON.stringify(await labels()) === JSON.stringify(["Topic", "Club name", "Club website", "Kind of club", "Photos of the blades", "Add photos Tap to choose, or drop them here. Up to 10, 30 MB each.", "About the club (optional)", "Your email"]), await labels());
  await u.getByRole("button", { name: "Register club" }).click();
  const errs = ["Please add the club's name.", "Please add the club's website.", "Please choose the kind of club.", "Please add at least one photo of the blades."];
  check("register needs name, website, kind of club and a photo", (await Promise.all(errs.map((e) => u.getByText(e).count()))).every((n) => n === 1));
  await u.locator("input[type=file]").setInputFiles([
    { name: "a.png", mimeType: "image/png", buffer: PIXEL },
    { name: "b.png", mimeType: "image/png", buffer: PIXEL },
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x") },
  ]);
  check("photos are added, other files are left out", (await u.getByRole("list", { name: "Chosen photos" }).locator("li").count()) === 2 && (await u.getByText("1 file was left out").count()) === 1);
  await u.getByRole("button", { name: "Remove a.png" }).click();
  check("a photo can be removed", (await u.getByRole("list", { name: "Chosen photos" }).locator("li").count()) === 1);
  await u.getByRole("combobox", { name: "Kind of club" }).click();
  const kinds = await u.getByRole("option").allInnerTexts();
  check("kind of club lists the site's club types", kinds.includes("Rowing Clubs") && kinds.length >= 5, kinds.length);
  await u.getByRole("option", { name: "Rowing Clubs", exact: true }).click();
  await shot(u, "register-phone");
  await ctx.close();

  // From a club: "Something wrong" fills in the club; "Send us a photo" fills in the registration.
  const c = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  await c.goto(`${base}/tacoma-rowing`);
  await c.getByRole("dialog").waitFor();
  await c.getByRole("link", { name: /Something wrong with this design/ }).click();
  await c.getByRole("heading", { name: "Contact" }).waitFor();
  check("report link fills in the club and topic", (await c.getByLabel("Which club?").inputValue()) === "Tacoma Rowing" && /A design is wrong/.test(await c.getByRole("combobox", { name: "Topic" }).innerText()));
  await c.goBack();
  await c.getByRole("dialog").waitFor();
  check("Back returns to the club", new URL(c.url()).pathname === "/tacoma-rowing");
  const none = all.find((x) => !x.svg && x.category)!;
  await c.goto(`${base}/${none.slug}`);
  await c.getByRole("link", { name: "Send a photo" }).click();
  await c.getByRole("heading", { name: "Contact" }).waitFor();
  check("photo link fills in the registration", (await c.getByLabel("Club name").inputValue()) === none.name && /Register my club/.test(await c.getByRole("combobox", { name: "Topic" }).innerText()));
  await c.context().close();
}

await browser.close();
process.exit(failed ? 1 : 0);
