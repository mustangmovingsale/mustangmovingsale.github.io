# Shop Our House

Richard & Debbie's moving sale site (mustangmovingsale.github.io).
The page runs on GitHub Pages; its data lives in a Google Sheet through a Google Apps Script on Debbie's account.

## The sale map
`sale-map.js` holds the rooms and settings. The site loads it, and the Google script reads the same file every 30 minutes
(or right away from the admin page, Totals tab), keeping its last good copy. Change rooms and settings there, not in the script.
It is public: settings only. `logic.js` is still the copy pasted into Logic.gs, needed only for brand-new behavior.
