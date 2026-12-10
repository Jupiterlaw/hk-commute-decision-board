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

- **目前階段**：`Phase 0（藍圖整理）已完成` → 等待 Jupiter 拍板 **Phase 1 未決事項**。
- **重要指示**：Jupiter 明確要求「**唔好開工住，整理好方向先**」。在 Jupiter 明確說「開工 / Start / Build」及確認未決事項前，**不要擅自建立前端程式碼或部署**。

---

## 3. 硬約束（不可違反）

1. **禁止將任何秘鑰入庫**：Google API Key、高德 API Key、Token 等嚴禁硬編碼或 commit 進 Git（使用環境變數 `.env.local` 或執行期安全代理／本地設定）。
2. **嚴禁強制疊圖（WGS-84 vs GCJ-02）**：Google 地圖與高德地圖座標系不同（香港地區存在偏移），UI 上採 **Tab 分頁切換**，各自使用原生座標繪製路線，**不要**把高德 polyline 直接畫在 Google 地圖上（除非明確做精準糾偏並標註為近似）。
3. **手機單手優先**：主要使用裝置為 **iPhone Safari**（目標加至主畫面當 PWA/Web App 使用），版面必須為**單欄直排**，嚴禁電腦版左右並排地圖硬塞進手機寬度。
4. **不要編造高德實時數據**：若最終沒有高德 Web/JS API Key，誠實走降級方案（高德 App 一鍵跳轉按鈕），不可用 Google 或 OSRM 數據冒充高德。
5. **保持事實同步**：任何結構性決定、新取得之座標或 API 狀態變更，完工後需同步更新 `docs/` 及 Notion「🤝 共同記憶」（標註日期與 `[Agent名]`）。

---

## 4. 開工前必須向 Jupiter 確認的 4 件事（Phase 1 Checkpoints）

接手開工前，檢查以下項目是否已在 Notion 或對話中定案；若未定，先問清楚：

1. **Google Maps API Key**：是否已有／已啟用 `Maps JavaScript API` + `Directions API`（或 Routes API）？
2. **高德 API Key**：能否通過內地實名認證取得 Web/JS Key？若不能，確認採用「高德 App 一鍵跳轉（Scheme / URI）」降級方案。
3. **行車方向**：只做**去程**（林村 → 火炭，對應 N05 東行），還是需要**雙向**（回程火炭 → 林村，無政府 N05 對應，回程只顯示 Google + 高德）？
4. **擴展性**：第一版純鎖死「林村 → 火炭」，還是需要預留常用目的地選單（例如其他工程地盤）？

---

## 5. 推薦實作切入點（進入 Phase 2 時）

- **最輕量架構**：純前端單頁應用（Vite + Vanilla JS/TS 或 React，或無建置單頁 HTML），部署至 Cloudflare Pages / GitHub Pages / Vercel。
- **若要保護 Google / 高德 API Key**：Google Maps JS Key 可綁定 HTTP Referrer（網域白名單），或加一層極輕量 Cloudflare Worker 代理 Directions / 高德 Web API 請求。
- **先讀**：[`docs/SPEC.md`](./docs/SPEC.md) 與 [`docs/DATA_SOURCES.md`](./docs/DATA_SOURCES.md) 再寫第一行代碼。
