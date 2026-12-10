# 端到端工作流（Workflow）

本文件定義「香港通勤路線決策頁」從構思到上線使用的完整執行流程，方便跨時段、跨 AI Agent 接力推進。

---

## 總覽圖

```text
[Phase 0: 需求梳理與數據驗證]  ✅ 已完成 (10/12/2026)
        │
        ▼
[Phase 1: 拍板未決項目 & 準備 Key]  ⏳ 待 Jupiter 確認
        │
        ▼
[Phase 2: MVP 開發與實機驗證]  ⬜ 未開始
        │
        ▼
[Phase 3: 部署上網 & iPhone 主畫面]  ⬜ 未開始
```

---

## Phase 0：需求梳理與數據驗證（✅ 已完成）

| 步驟 | 內容 | 結果 | 負責人 |
|---|---|---|---|
| 0.1 | 釐清核心場景與使用裝置 | 固定路線＋手機優先＋不需要隧道費比較 | Jupiter / WorkBuddy |
| 0.2 | 解析起終點短連結 | 起點：林村南華莆遊樂場；終點：火炭華聯工業中心 A 座 | WorkBuddy |
| 0.3 | 實測政府運輸署數據集 | 確認第 2 代 XML API 免 Key、有 CORS、每 2 分鐘更新 | WorkBuddy |
| 0.4 | 核對 N05 與路線匹配度 | `N05` 位於大埔公路東行近廣福邨；`TLH`（吐露港）／`TPR`（大埔公路）完全對應火炭去程 | WorkBuddy |
| 0.5 | 整理工作流至 GitHub & Notion | 建立本 Repo、技術文件及 Notion 同步紀錄 | WorkBuddy |

---

## Phase 1：拍板未決項目 & 準備 API Key（⏳ 等待中）

> 進入條件：Jupiter 決定正式啟動開發。

| 步驟 | 動作 | 驗收標準 | 負責人 |
|---|---|---|---|
| 1.1 | 確認行車方向（只做去程 vs 雙向切換） | 在 `docs/SPEC.md` 標記定案 | Jupiter |
| 1.2 | 確認目的地是否永久鎖死，或預留多地盤切換 | 在 `docs/SPEC.md` 標記定案 | Jupiter |
| 1.3 | 提供／配置 Google Maps API Key（建議開 Referrer 限制） | 可成功呼叫 Directions/Routes + Maps JS | Jupiter |
| 1.4 | 確認高德方案：提供高德 Web/JS Key **或** 拍板採「App 跳轉降級方案」 | 高德狀態明確 | Jupiter |
| 1.5 | 透過 Geocoding API 取得起終點精確經緯度（WGS-84 & GCJ-02） | 座標寫入設定檔（非敏感資料） | AI Agent |

---

## Phase 2：MVP 開發與手機測試（⬜ 未開始）

> 進入條件：Phase 1 全部項目拍板。

| 步驟 | 任務 | 重點檢查 |
|---|---|---|
| 2.1 | 建立專案骨架（建議純前端 + Cloudflare Worker 代理如有需要） | 確認 `.env` 不入庫 |
| 2.2 | 實作 **政府 N05 模組** | 抓取 `Journeytimev2.xml`，解析 `N05` 之 `TLH`、`TPR`、顏色狀態及 `CAPTURE_DATE`；處理 `JOURNEY_TYPE = 2`（擠塞／封路圖示情況） |
| 2.3 | 實作 **Google Maps 模組** | 取得最佳路線＋替代路線之預計時間（含實時塞車 `duration_in_traffic`）與地圖繪製 |
| 2.4 | 實作 **高德模組**（完整版或降級版） | 完整版：JS API 路線與時間；降級版：Deep Link 喚起高德 App |
| 2.5 | 實作 **手機單手 UI（3 層結構）** | iPhone Safari 390px 寬度測試無橫向捲動、字體清晰、一按即跳轉導航 |
| 2.6 | 實測驗證 | 於真實早晚繁忙時間核對網頁顯示與 Google Maps / 高德 App 誤差 |

---

## Phase 3：部署與日常使用（⬜ 未開始）

| 步驟 | 任務 | 驗收標準 |
|---|---|---|
| 3.1 | 部署至 HTTPS 靜態託管（GitHub Pages / Cloudflare Pages / Vercel） | 取得固定永久網址，且 API Key 已做網域白名單限制 |
| 3.2 | 設定 iPhone Safari「加入主畫面」圖示（Apple Touch Icon + Manifest） | 桌面一按全螢幕開啟，似原生 App |
| 3.3 | 更新 `README.md` 與 Notion「🤝 共同記憶」狀態為已上線 | 所有 AI Agent 同步得知最新狀態 |
