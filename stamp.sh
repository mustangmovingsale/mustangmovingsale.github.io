#!/bin/sh
# Run before every deploy: stamps the site version (Central time) into index.html and sw.js.
V=$(TZ=America/Chicago date +%Y.%m.%d-%H%M)
sed -i "s/<meta name=\"site-version\" content=\"[^\"]*\">/<meta name=\"site-version\" content=\"$V\">/" index.html
sed -i "s/^var VER = '[^']*'/var VER = '$V'/" sw.js
# The sale map gets a new version only when it changed; the page address tag goes with it.
if ! git diff --quiet HEAD -- sale-map.js; then sed -i "s/^  \"v\": \"[^\"]*\"/  \"v\": \"$V\"/" sale-map.js; sed -i "s/sale-map.js?v=[^\"]*/sale-map.js?v=$V/" index.html admin.html house.html fb.html; fi
echo "$V"
