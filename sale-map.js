/* THE SALE MAP (Dec 22, 2026): the one place for the sale's rooms and settings.
   The site loads this file directly. The Google script on Debbie's account reads the same file (every 30 minutes, and right
   away from the admin page) and keeps its last good copy, so changes here need no script update.
   PUBLIC FILE: settings only. Never put passwords, buyer details or an address here.
   Everything between the first { and the last } must be plain JSON.
   rooms: [code, name]   floors: [key, name, [room codes]]   subs (rooms inside rooms): [key, name, parent floor]
   slices: the plain stretch of each room picture that repeats when a room is widened (% from, % to)
   settings: offerHours, pendingHours, newDays, justSoldDays, maxSections
   fields: extra details saved for an item, [key, label, "public" or "admin"]
   stores: named places the site may save its own data, [key, "public" or "admin"]
   Rooms are added or renamed here, never removed (items keep their room). stamp.sh updates "v" when this file changes. */
var SALE_MAP = {
  "v": "2026.12.24-2209",
  "rooms": [["LR","Living room"],["K","Kitchen"],["D","Dining"],["M","Primary bedroom"],["B2","Exercise room"],["O","Office"],["GS","Guest suite"],["E","Entry"],["H","Halls and closets"],["BA","Bathrooms"],["L","Laundry"],["G","Garage"],["S","Shop"],["P","Screened porch"],["Y","Backyard"]],
  "floors": [["LR","Living room",["LR"]],["KD","Kitchen & dining",["K","D"]],["M","Primary bedroom",["M"]],["GS","Guest suite",["GS"]],["B2","Exercise room",["B2"]],["O","Office",["O"]],["G","Garage",["G"]],["S","Shop",["S"]]],
  "subs": [["PS","Pewter Shop","LR"],["SG","Stained Glass Room","M"],["SC","Sports Collectibles Room","B2"]],
  "slices": {"PS":[47,55],"SG":[37.04,63.36],"SC":[38.781,60.5492],"LR":[44,54.5],"KD":[47.6,56],"M":[50.6,58.6],"GS":[50.4,59.6],"B2":[43.5365,57.4682],"O":[50.8,61.8],"G":[44,66],"S":[44,66]},
  "settings": {"offerHours":24,"pendingHours":24,"newDays":7,"justSoldDays":14,"maxSections":12},
  "fields": [["vint","Vintage","public"],["kw","Hidden search words","public"]],
  "stores": []
};
