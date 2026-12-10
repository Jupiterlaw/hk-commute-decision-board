# 香港通勤路線決策頁（HK Commute Decision Board）

> 狀態：**Phase 3 — 已部署上線至 GitHub Pages**
> 線上網址：**https://jupiterlaw.github.io/hk-commute-decision-board/**
> 最後更新：10/12/2026（Asia/Hong_Kong）
> 擁有者：Jupiter Law

手機優先（Mobile-first）的「出門前 3 秒路線決策儀表板」：在同一頁面並排/整合查看 **香港運輸署 N05 實時走廊時間**、**Google Maps 建議路線** 及 **高德地圖建議路線**。

---

## 核心場景

- **起點**：新界林村南華莆遊樂場（WGS-84: `22.4751704, 114.1517277`）
- **終點**：新界火炭黃竹洋街 15 號 華聯工業中心 A 座（WGS-84: `22.3979468, 114.1893257`）
- **支援方向**：去程（往火炭，含 N05）＋ 回程（返林村，僅 Google／高德）
- **關鍵決策點**：由林村南下經過大埔廣福邨分流點（**N05**）後，決定行 **吐露港公路（`TLH`）** 還是 **大埔公路（`TPR`）** 往沙田／火炭。

---

## 專案結構（Astro + TypeScript）

| 檔案 | 用途 |
|---|---|
| `src/pages/index.astro` | 主頁排版與 Astro 元件組裝 |
| `src/components/*.astro` | `TopBar`、`DecisionCards`、`MapTabs`、`BottomNav`、`SettingsModal` |
| `src/lib/` | `places.ts`（座標與字典）、`coord.ts`（WGS-84→GCJ-02/Polyline）、`commute.ts`（三方邏輯） |
| `src/styles/global.css` | 手機單手優先設計樣式 |
| `public/` | `manifest.webmanifest`、`icon.svg`、`.nojekyll`（iPhone PWA 配置） |
| `.github/workflows/deploy.yml` | GitHub Actions 自動建置並部署至 GitHub Pages |
| [`AGENTS.md`](./AGENTS.md) | **AI Agent 交接規範**：硬約束、測試與部署指引 |
| [`docs/WORKFLOW.md`](./docs/WORKFLOW.md) | **端到端工作流**：Phase 0 → Phase 3 狀態追蹤 |
| [`docs/SPEC.md`](./docs/SPEC.md) | **產品與技術規格**：起終點座標、UI 設計、座標轉換及降級策略 |
| [`docs/DATA_SOURCES.md`](./docs/DATA_SOURCES.md) | **數據源實測紀錄**：政府 XML、Google Routes API、高德政策實測 |

---

## 本地開發 & 金鑰安全機制

- 本專案**不保存任何 API Key**，所有 Key 均透過頁面右上角 ⚙️ 設定寫入瀏覽器 `localStorage`。
- 亦支援透過私密書籤 URL Hash 匯入（載入後會自動從網址欄清除）：`#gkey=YOUR_GOOGLE_KEY`
- 本地開發：`npm install && npm run dev`
- 靜態建置：`npm run build`（輸出至 `dist/`）
