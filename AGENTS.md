# AGENTS.md — AI Agent 交接與執行規範

任何接手本 Repo 的 AI Agent（WorkBuddy、Hermes、Mokusei、Manus、Claude Code 等）**開工前必須先讀本檔**，並同步查閱 Notion「🤝 共同記憶」。

---

## 1. 語言與輸出規則

- **回覆語言**：一律使用**繁體中文**（香港習慣用語）。
- **日期格式**：`DD/MM` 或 `DD/MM/YYYY`。
- **事實原則**：必須區分「**實測已驗證**」與「**推論／估算**」；未經實測不得寫成已確認。
- **表達風格**：結論先行、證據跟後、不說空話。

---

## 2. 當前狀態（截至 10/12/2026）

- **目前階段**：`Phase 3（Astro + GitHub Actions 自動部署至 GitHub Pages）` — 永久網址：`https://jupiterlaw.github.io/hk-commute-decision-board/`（Repo 為 Public）。
- **技術棧**：Astro v5（`output: 'static'`）+ TypeScript（無額外 UI 執行期依賴），建置指令 `npm run build`。
- **已實作結構**：`src/pages/index.astro`、`src/components/*`、`src/lib/{places,coord,commute}.ts`、`src/styles/global.css`、`public/*`、`.github/workflows/deploy.yml`。
- **實測結論**：
  - 政府 `Journeytimev2.xml`、Google `routes.googleapis.com`、高德 `restapi.amap.com` **三者皆支援瀏覽器 CORS**，故整個專案採純靜態零後端架構。
  - Google Maps 計價採 2025 年 3 月新制，程式特意使用 `routingPreference: "TRAFFIC_AWARE"`（Pro SKU 每月 5,000 次免費），避免誤觸 Enterprise 級 `TRAFFIC_AWARE_OPTIMAL`（每月僅 1,000 次免費）。

---

## 3. 硬約束（不可違反）

1. **禁止將任何秘鑰入庫**：Google API Key、高德 API Key、Token 等嚴禁硬編碼或 commit 進 Git（頁面透過 `localStorage` 及設定面板管理）。
2. **嚴禁強制疊圖（WGS-84 vs GCJ-02）**：Google 地圖與高德地圖各自位於獨立 Tab，不疊加顯示。
3. **手機單手優先**：版面為單欄直排，底部固定一鍵導航按鈕。
4. **不要編造高德實時數據**：無高德 Key 時明確進入跳轉降級模式。
5. **保持事實同步**：任何修改或部署 URL 確定後，需更新 `docs/` 及 Notion「🤝 共同記憶」（標註日期與 `[Agent名]`）。

---

## 4. 進入 Phase 3（部署上線）步驟

1. 確認本 Repo 是否改為公開以啟用免費 GitHub Pages（或綁定私有 Repo 到 Cloudflare Pages／Vercel）。
2. 取得正式 HTTPS 網址後，在 Google Cloud Console 為 API Key 加上 **HTTP Referrer 白名單**限制。
3. 用 iPhone Safari 開啟並「加入主畫面」。
