# Facebook ads check (moving sale site)

Instructions for Claude: both the scheduled task "Facebook ads check" and the Laptop's
"Check for new ads" button (Claude Code) follow this file. It brings Debbie's current Facebook
Marketplace ads into the sale site's admin page, where Richard taps Add or Archive on each new one.

## Rules

1. Use only Richard's own Chrome: select the browser whose deviceId is
   **7703f196-88ea-4f3b-bf25-d70069465193**, whatever name it shows (names change; this is Richard's
   standing choice, so don't ask). Then check that
   https://www.facebook.com/me lands on facebook.com/**DaubantFFXI**. If no browser has that deviceId, try each
   connected browser and keep the first one where facebook.com/me lands on DaubantFFXI. If a browser lands
   on Debbie's profile (debbie.f.anderson.1), close that tab at once and move on. Never use Debbie's Chrome
   and never go into her account. If none shows DaubantFFXI, stop and say so.
2. Read only. Never message, comment, like, save, follow or change anything on Facebook.
3. Work in ONE tab and close it when done. Don't leave pages loaded.
4. Finish with one short report with the time (America/Chicago): how many ads on her page,
   how many new, how many sold or removed, or what stopped you. Send it as a push notification too.
5. Facebook photo links can't be passed back through the chat (the browser blocks them), so the
   data travels inside the tab: kept in `window.name` between Facebook pages, then handed to the
   admin page in the address (step 5). Don't try to print photo links.

## Steps

1. **Admin page.** Open https://mustangmovingsale.github.io/admin.html?tab=fb and wait 4 s. If the
   password box shows, stop: Richard must sign in once on that Chrome with the 🔑 (you never type
   passwords). Otherwise run `JSON.stringify({ url: Fb.url(), known: Fb.known() })` and note both.
2. **Her seller page.** Open `url` in the same tab. It opens as a pop-up over Marketplace; read only
   inside that pop-up (the page behind it is other people's listings). Run:
   ```js
   await new Promise(r=>setTimeout(r,3500)); const P=/^(\$|US\$|Free)/i;
   const dlg=[...document.querySelectorAll('[role=dialog]')].find(d=>/active listings/.test(d.innerText));
   const sc=[...dlg.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+50&&getComputedStyle(e).overflowY!='visible')[0]||dlg;
   const cnt=()=>new Set([...dlg.querySelectorAll('a[href*="/marketplace/item/"]')].map(a=>(a.href.match(/item\/(\d+)/)||[])[1])).size;
   let last=-1,same=0,r=0; while(same<3&&r<60){ sc.scrollTop=sc.scrollHeight; await new Promise(x=>setTimeout(x,1500)); const c=cnt(); if(c===last)same++; else {same=0;last=c;} r++; }
   const out={}; dlg.querySelectorAll('a[href*="/marketplace/item/"]').forEach(a=>{ const m=a.href.match(/marketplace\/item\/(\d+)/); if(!m||out[m[1]])return;
     const L=a.innerText.split('\n').map(s=>s.trim()).filter(Boolean); let pi=L.findIndex(s=>P.test(s)), ti=pi; while(ti>=0&&ti<L.length&&P.test(L[ti]))ti++;
     const img=a.querySelector('img'); out[m[1]]={id:m[1],price:pi>=0?L[pi]:'',title:(ti>=0?L[ti]:L[0])||(img&&img.alt)||'',photo:img?img.src:''}; });
   window.name=JSON.stringify({x:EXTRACTOR, seen:Object.values(out), d:{}});
   Object.keys(out).join(',')
   ```
   where `EXTRACTOR` is the string in step 3. It returns every listing number on her page. If the
   pop-up didn't load (no "active listings", an error, a login wall) or shows zero listings, stop and
   report it; never send an empty or partial list.
3. **New ads only.** For each listing number NOT in `known`, open
   `https://www.facebook.com/marketplace/item/NUMBER/` in the same tab, then run
   `await eval(JSON.parse(window.name).x)`. Batch several (open + run) per call. `EXTRACTOR`:
   ```js
   "(async()=>{await new Promise(r=>setTimeout(r,3000)); const S=JSON.parse(window.name); const main=document.querySelector('[role=main]')||document.body; [...main.querySelectorAll('[role=button]')].filter(b=>/^See more$/i.test(b.innerText.trim())).forEach(b=>b.click()); await new Promise(r=>setTimeout(r,700)); const t=main.innerText, id=location.pathname.match(/item\\/(\\d+)/)[1]; let a=t.indexOf('\\nDetails\\n'), seg=a>=0?t.slice(a+9):''; const e=seg.indexOf('Location is approximate'); seg=e>=0?seg.slice(0,e):seg; let L=seg.split('\\n'); L.pop(); while(L.length>2 && L[0].length<25 && L[1].length<40 && !/[.!]/.test(L[0])) L.splice(0,2); const desc=L.join('\\n').replace(/\\n?See less$/i,'').trim(); const imgs=[...main.querySelectorAll('img')].filter(i=>/scontent|fbcdn/.test(i.src)).sort((x,y)=>y.naturalWidth*y.naturalHeight-x.naturalWidth*x.naturalHeight); const h=main.innerText.split('\\n').map(s=>s.trim()).filter(Boolean); S.d[id]={title:h[0],desc,photo:imgs[0]?imgs[0].src:''}; window.name=JSON.stringify(S); return id.slice(-4)+':'+desc.length+':'+(imgs[0]?1:0)+' total '+Object.keys(S.d).length;})()"
   ```
   Each call returns `last4:descriptionLength:hasPhoto total N`. If nothing is new, skip to step 4.
3b. **Ads that are missing.** Her page lists only active ads, so a Pending ad drops off it too. Never call a missing
   ad sold: open it and read its status. Pass `missing: { NUMBER: 'Pending' | 'Live' | 'Sold' | 'Removed' }` in the
   hand-off (`look()` in fbbook.js shows how). An ad left out of `missing` is left as it is.
4. **Hand off.** Still on Facebook, run:
   ```js
   const S=JSON.parse(window.name); window.name='';
   const u='https://mustangmovingsale.github.io/admin.html?tab=fb#fbimport='+encodeURIComponent(JSON.stringify({seen:S.seen,details:S.d,complete:true}));
   setTimeout(()=>{location.href=u;},100); 'seen '+S.seen.length+', details '+Object.keys(S.d).length
   ```
5. **Wait for the save.** On the admin page that opens, poll until done (copying photos takes
   about 1 s per new ad):
   `for(let i=0;i<150&&(!window.fbImportResult||window.fbImportResult.running);i++) await new Promise(r=>setTimeout(r,1000)); JSON.stringify(window.fbImportResult)`
   It shows `{ added, gone, back, changed, listed }` or an `error`. New ads now wait under
   "New from Facebook", and Richard gets an email when there are new or sold ones.
6. Close the tab and report (rule 4).
