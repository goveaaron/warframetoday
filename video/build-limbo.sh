# engine (top half of scene.js) + this video's own part
cd "$(dirname "$0")"; { sed '/^\/\/ ---- timeline/,$d' scene.js | sed "s/'data.json'/'limbo.json'/;s/'atlas.png'/'blank.png'/;s/'hero.png'/'blank.png'/"; cat limbo-part.js; } > limbo.js; sed 's/scene.js/limbo.js/' index.html > limbo.html
