const inputEl = document.getElementById("input");
const analyzeBtn = document.getElementById("analyzeBtn");
const resultsEl = document.getElementById("results");
const emptyMsgEl = document.getElementById("emptyMsg");
const loadErrorEl = document.getElementById("loadError");

const honmeiEl = document.getElementById("honmei");
const taikouEl = document.getElementById("taikou");
const anaEl = document.getElementById("ana");

const WORLD_URL = chrome.runtime.getURL("GAPOLI_WORLD.json");
let worldViews = [];
let loadError = null;

function normalizeStringList(list) {
if (!Array.isArray(list)) {
return [];
}

return list
.filter((item) => typeof item === "string" && item.trim())
.map((item) => item.trim());
}

function normalizeWorldViews(rawList) {
if (!Array.isArray(rawList)) {
return [];
}

const seenIds = new Set();
const normalized = [];

for (const item of rawList) {
if (!item || typeof item !== "object") {
continue;
}

```
const id = String(item.id || "").trim();
const name = String(item.name || "").trim();

if (!id || !name || seenIds.has(id)) {
  continue;
}

seenIds.add(id);

normalized.push({
  id,
  name,
  description: String(item.description || "").trim(),
  keywords: normalizeStringList(item.keywords),
  machineCandidates: normalizeStringList(item.machineCandidates),
});
```

}

return normalized;
}

async function loadGapoliWorld() {
try {
const response = await fetch(WORLD_URL);

```
if (!response.ok) {
throw new Error("HTTP Error");
}

const data = await response.json();
const views = normalizeWorldViews(data.worldViews);

if (views.length === 0) {
  throw new Error("有効な worldViews が見つかりません");
}

worldViews = views;
loadError = null;

return true;
```

} catch (error) {
loadError = `GAPOLI_WORLD.json の読み込みに失敗しました: ${error.message}`;
worldViews = [];

```
console.error(loadError, error);

return false;
```

}
}

function showLoadError() {
if (!loadErrorEl) {
return;
}

if (loadError) {
loadErrorEl.hidden = false;
loadErrorEl.textContent = loadError;
} else {
loadErrorEl.hidden = true;
loadErrorEl.textContent = "";
}
}

function scoreWorldViews(text, views) {
return views
.map((view) => {
const matchedKeywords = [];
let score = 0;

```
  for (const keyword of view.keywords) {
    const position = text.indexOf(keyword);

    if (position !== -1) {
      matchedKeywords.push(keyword);

      score += 1 + (position / text.length);
    }
  }

  return {
    view,
    score,
    matchedKeywords,
  };
})
.filter(({ score }) => score > 0)
.sort((a, b) => b.score - a.score);
}

function assignByRank(scored) {
const honmei = [];
const taikou = [];
const ana = [];

if (scored.length === 0) {
return { honmei, taikou, ana };
}

const topScore = scored[0].score;
let index = 0;

while (index < scored.length && scored[index].score === topScore) {
honmei.push(scored[index]);
index += 1;
}

if (index < scored.length) {
const secondScore = scored[index].score;

```
while (index < scored.length && scored[index].score === secondScore) {
  taikou.push(scored[index]);
  index += 1;
}
```

}

if (index < scored.length) {
ana.push(scored[index]);
}

return { honmei, taikou, ana };
}

function appendBulletList(lines, heading, items) {
if (items.length === 0) {
return;
}

lines.push(heading);

for (const item of items) {
lines.push(`・${item}`);
}
}

function formatWorldViewBlock(view, score, matchedKeywords) {
const lines = [`${view.name}（${score.toFixed(2)}点）`];

appendBulletList(lines, "一致キーワード", matchedKeywords);
appendBulletList(lines, "候補機種", view.machineCandidates);

return lines.join("\n");
}

function formatSlotDisplay(entries) {
if (entries.length === 0) {
return "（該当なし）";
}

return entries
.map(({ view, score, matchedKeywords }) =>
formatWorldViewBlock(view, score, matchedKeywords)
)
.join("\n\n");
}

function analyzeText(text, views) {
const normalized = text.replace(/\r\n/g, "\n").trim();

const scored = scoreWorldViews(normalized, views);

const { honmei, taikou, ana } = assignByRank(scored);

return {
honmei: formatSlotDisplay(honmei),
taikou: formatSlotDisplay(taikou),
ana: formatSlotDisplay(ana),
};
}

function showResults(result) {
honmeiEl.textContent = result.honmei;
taikouEl.textContent = result.taikou;
anaEl.textContent = result.ana;

resultsEl.classList.add("visible");
}

analyzeBtn.addEventListener("click", async () => {
emptyMsgEl.hidden = true;
emptyMsgEl.textContent = "";

resultsEl.classList.remove("visible");

const loaded = await loadGapoliWorld();

showLoadError();

if (!loaded) {
return;
}

const text = inputEl.value.trim();

if (!text) {
emptyMsgEl.hidden = false;
emptyMsgEl.textContent = "店長の一言を入力してください。";
return;
}

const result = analyzeText(text, worldViews);

showResults(result);
});

loadGapoliWorld().then(showLoadError);
