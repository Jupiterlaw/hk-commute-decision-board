# 香港通勤路線決策頁（HK Commute Decision Board）

> 狀態：**Phase 0 — 需求梳理與架構設計已完成（未動工寫程式）**
> 最後更新：10/12/2026（Asia/Hong_Kong）
> 擁有者：Jupiter Law

手機優先（Mobile-first）的「出門前 3 秒路線決策儀表板」：在同一頁面並排/整合查看 **Google Maps 建議路線**、**高德地圖建議路線** 及 **香港運輸署行車時間顯示器 N05** 實時數據，解決出門時揀線的決策痛點。

---

## 核心場景

- **起點**：新界林村南華莆遊樂場（[Google Maps](https://maps.app.goo.gl/ax8cVxrcqqDM62xBA?g_st=ic)）
- **終點**：新界火炭黃竹洋街 15 號 華聯工業中心 A 座（[Google Maps](https://maps.app.goo.gl/nze4JqJKz78HGBCn7?g_st=ic)）
- **關鍵決策點**：由林村南下經過大埔廣福邨分流點（**N05**）後，決定行 **吐露港公路（`TLH`）** 還是 **大埔公路（`TPR`）** 往沙田／火炭。

---

## 三方數據分工

| 來源 | 角色 | 數據狀況 | 備註 |
|---|---|---|---|
| **香港運輸署 JTI（N05）** | 主幹道分流點權威實時時間（`TLH` vs `TPR`） | **已實測打通** | 免 Key、支援瀏覽器 CORS 直連、每 2 分鐘更新 |
| **Google Maps** | 全程最準路線、實時預計時間及替代路線 | 待接入 | 需 Google Cloud Maps JS + Directions API Key |
| **高德地圖** | 第二路線意見（內地路網及避堵演算法） | 待確認 Key | 若無實名 API Key，降級為一鍵跳轉高德 App |

---

## 文件導覽（給開發者與 AI Agent）

| 檔案 | 用途 |
|---|---|
| [`AGENTS.md`](./AGENTS.md) | **AI Agent 交接必讀**：硬約束、當前阻塞、下一步開工條件 |
| [`docs/WORKFLOW.md`](./docs/WORKFLOW.md) | **端到端工作流**：Phase 0 → Phase 3 各階段任務與檢查點 |
| [`docs/SPEC.md`](./docs/SPEC.md) | **產品與技術規格**：起終點、UI 三層佈局、座標系與降級策略 |
| [`docs/DATA_SOURCES.md`](./docs/DATA_SOURCES.md) | **數據源實測紀錄**：政府 XML API Schema、N05 代碼字典、CORS 驗證 |

---

## 關聯資源

- 相關舊工具（WGS-84 轉 GCJ-02 參考）：[Jupiterlaw/google-to-amap-converter](https://github.com/Jupiterlaw/google-to-amap-converter)
- 協作記憶：Notion `🤝 共同記憶` 及專案規格頁（見 Notion 私人資料區）
