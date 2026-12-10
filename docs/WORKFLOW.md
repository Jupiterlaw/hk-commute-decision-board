# 端到端工作流（Workflow）

---

## 總覽圖

```text
[Phase 0: 需求梳理與數據驗證]  ✅ 已完成 (10/12/2026)
        │
        ▼
[Phase 1: 設計定案與座標鎖定]  ✅ 已完成 (10/12/2026)
        │
        ▼
[Phase 2: MVP 靜態應用開發]   ✅ 已完成 (10/12/2026)
        │
        ▼
[Phase 3: 上線部署 & 實車測試] ✅ 已部署 GitHub Pages（待手機實測 & 鎖 Referrer）
```

---

## Phase 0：需求梳理與數據驗證（✅ 已完成）

- 釐清固定起終點、手機單手優先、不比較隧道費。
- 實測運輸署第 2 代 `Journeytimev2.xml` 支援 CORS，確認 `N05` 之 `TLH`（吐露港公路）／`TPR`（大埔公路）完全吻合。

## Phase 1：設計定案與座標鎖定（✅ 已完成）

- 透過 OpenStreetMap Nominatim 鎖定建築中心點 WGS-84 座標：
  - 起點（林村南華莆遊樂場）：`22.4751704, 114.1517277`
  - 終點（火炭華聯工業中心）：`22.3979468, 114.1893257`
- 實測確認 Google `Routes API v2` 與高德 `v3/direction/driving` 均支援瀏覽器 CORS，決定採純靜態無後端方案，Key 存於瀏覽器 `localStorage`。
- 同時支援「去程 / 回程」切換（回程自動提示無 N05）。

## Phase 2：Astro + TypeScript 靜態應用開發（✅ 已完成）

- 已重構為 Astro + TypeScript 元件化架構（`src/pages/index.astro`、`src/components/*`、`src/lib/*`、`public/*`），並加入 `.github/workflows/deploy.yml` 自動建置。
- 完成 3 層單欄 UI：首屏決策摘要、政府 N05 走廊比較卡、Google 路線卡（Routes API + DirectionsService 自動降級）、高德路線卡（含香港境外配額提示及一鍵跳轉高德 App）、分頁獨立地圖、底部一鍵導航。N05 時間只作「至沙田路段」走廊比較，非林村至火炭全程 ETA；全程 ETA 僅用 Google 完整路線資料。
- 內置 WGS-84 → GCJ-02 座標轉換，保證高德座標及一鍵導航準確性。

## Phase 3：上線部署 & 實車測試（進行中）

| 步驟 | 動作 | 狀態 | 負責人 |
|---|---|---|---|
| 3.1 | 轉 Public 並啟用 GitHub Pages（`https://jupiterlaw.github.io/hk-commute-decision-board/`） | ✅ 已完成 | WorkBuddy |
| 3.2 | 於 Google Cloud Console 為 Key 加上 Referrer 白名單（`https://jupiterlaw.github.io/*`） | ⏳ 待設定 | Jupiter |
| 3.3 | 在 iPhone Safari 填入 Google / 高德 Key 並加入主畫面實測 | ⏳ 待實測 | Jupiter |
| 3.4 | 決策板 UI 更新及手機版驗證（N05 路段時間與全程 ETA 分開標示） | ✅ 已部署（11/12/2026，`e9fe1cc`） | WorkBuddy |
