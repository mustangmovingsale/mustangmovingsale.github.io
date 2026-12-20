#!/bin/sh
# Run before every deploy: stamps the site version (Central time) into index.html and sw.js.
V=$(TZ=America/Chicago date +%Y.%m.%d-%H%M)
sed -i "s/<meta name=\"site-version\" content=\"[^\"]*\">/<meta name=\"site-version\" content=\"$V\">/" index.html
sed -i "s/^var VER = '[^']*'/var VER = '$V'/" sw.js
echo "$V"
