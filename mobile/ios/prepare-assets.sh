#!/bin/bash
# Run before XcodeGen. Use the same reviewed portrait as the production chat.
set -euo pipefail
cd "$(dirname "$0")"
archive=../../LIA_AI_V2_0_CLOUD_RC1_PUBLIC.zip
test "$(shasum -a 256 "$archive" | cut -d ' ' -f1)" = d716c60bc488242561a37bf729f8e02fd24889085b270d5912a1bbe823411463
asset=App/Portrait.xcassets
mkdir -p "$asset/AppIcon.appiconset"
unzip -p "$archive" public/static/img/lia-lovable-poster.jpg > Widget/portrait.jpg
sips --cropToHeightWidth 720 720 --cropOffset 0 0 -s format png Widget/portrait.jpg --out "$asset/AppIcon.appiconset/lia.png"
sips --resampleHeightWidth 1024 1024 "$asset/AppIcon.appiconset/lia.png"
echo '{"info":{"author":"xcode","version":1}}' > "$asset/Contents.json"
echo '{"images":[{"filename":"lia.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}' > "$asset/AppIcon.appiconset/Contents.json"

sips --resampleHeightWidthMax 200 -s format jpeg "$asset/AppIcon.appiconset/lia.png" --out Panel/lia-panel.jpg
