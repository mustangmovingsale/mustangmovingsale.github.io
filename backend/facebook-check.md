# Facebook ads check (moving sale site)

Instructions for Claude: both the scheduled task "Facebook ads check" and the Laptop's
"Check for new ads" button (Claude Code) follow this file. It brings Debbie's current Facebook
Marketplace ads into the sale site's admin page, where Richard taps Add or Archive on each new one.

## Rules

1. Use only Richard's own Chrome: the one where https://www.facebook.com/me opens the profile of
   his account **DaubantFFXI**. Browser numbers change, so check each time: try each connected
   browser, starting with Browser 1, and keep the first one where facebook.com/me shows DaubantFFXI.
   Never use Debbie's Chrome and never go into her Facebook account. If none shows DaubantFFXI,
   stop and say so.
2. Read only. Never message, comment, like, save, follow or change anything on Facebook.
3. Close every tab you opened when done. Don't leave pages loaded.
4. Finish with one short report with the time (America/Chicago): how many ads on her page,
   how many new, how many sold or removed, or what stopped you. Send it as a push notification too.

## Steps

1. **Admin page.** In that Chrome open https://mustangmovingsale.github.io/admin.html?tab=fb
   and wait for it to load. If the password box shows, stop: Richard needs to sign in once on that
   Chrome with the 🔑 (you never type passwords). Then run in the page:
   `({ url: Fb.url(), known: Fb.known() })`
   `url` is her seller page; `known` lists listing numbers already imported or archived.
2. **Her seller page.** Open `url` in a second tab. Scroll to the bottom repeatedly (wait about
   1.5 s each time) until the number of `a[href*="/marketplace/item/"]` links stops growing for
   3 rounds. Then collect each listing once:
   ```js
   (() => { const out = {}; document.querySelectorAll('a[href*="/marketplace/item/"]').forEach(a => {
     const m = a.href.match(/marketplace\/item\/(\d+)/); if (!m || out[m[1]]) return;
     const lines = a.innerText.split('\n').map(s => s.trim()).filter(Boolean);
     const pi = lines.findIndex(s => /^(\$|US\$|Free)/i.test(s));
     const img = a.querySelector('img');
     out[m[1]] = { id: m[1], price: pi >= 0 ? lines[pi] : '', title: lines[pi >= 0 ? pi + 1 : 0] || img?.alt || '', photo: img?.src || '' };
   }); return Object.values(out); })()
   ```
   Set `complete` to true only if the page clearly finished loading her listings (no error, no
   login wall, no "something went wrong"). If it didn't, use `complete: false` so nothing is marked
   sold by mistake. If the page shows zero listings, check with a screenshot before trusting it.
3. **New ads only.** For each listing number not in `known`, open
   `https://www.facebook.com/marketplace/item/NUMBER/` in that same tab and read the full
   description (the seller's description text, with line breaks), the exact title and price, and
   the main photo's src (the large image at the top). Skip the "See more"/"See less" words.
   Don't open ads that are already known.
4. **Save.** Back on the admin tab run:
   `await Fb.runImport({ seen: LISTINGS, details: { NUMBER: { desc, title, price, photo }, ... }, complete: true })`
   It returns `{ added, gone, back, changed, listed }`. New ads now wait under
   "New from Facebook" on the admin page, and Richard gets an email when there are new or sold ones.
5. Close your tabs and report (rule 4).
