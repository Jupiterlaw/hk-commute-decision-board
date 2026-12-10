# 數據源實測紀錄（Data Sources）

> 所有接口 CORS 及回傳結構均於 **10/12/2026** 實測驗證。

---

## 1. 香港運輸署：行車時間顯示器（第二代）

- **實時 XML 端點**：`https://resource.data.one.gov.hk/td/jss/Journeytimev2.xml`
- **數據字典 PDF**：`https://static.data.gov.hk/td/journey-time-indicators-v2/dataspec/dataspec_jtis_tc.pdf`
- **更新頻率**：每 2 分鐘｜**認證**：免 Key｜**CORS**：`access-control-allow-origin: *`
- **N05 官方位置**：大埔公路東行近廣福邨（HK1980 Grid `836052.412E, 834087.473N`）
- **N05 目的地**：
  - `TLH`：沙田經吐露港公路
  - `TPR`：沙田經大埔公路
- `JOURNEY_DATA` 是 N05 檢測點至沙田的走廊時間，**不是林村至火炭全程 ETA**。決策摘要只用它比較兩條走廊；全程預計時間只在 Google Routes 有完整路線資料時顯示。

---

## 2. Google Maps（2025 年 3 月定價新制實測）

- **免費額度（按 SKU 每月獨立計算，已取消舊制 $200 贈金）**：
  - `Dynamic Maps`（Maps JavaScript API）：每月 **10,000** 次免費
  - `Routes: Compute Routes Pro`（使用 `TRAFFIC_AWARE` 實時塞車）：每月 **5,000** 次免費
  - *(注意：若使用 `TRAFFIC_AWARE_OPTIMAL` 或 `TRAFFIC_ON_POLYLINE` 會落入 Enterprise 級，每月僅 1,000 次免費，故本專案鎖定使用 `TRAFFIC_AWARE`。)*
- **CORS 實測**：`https://routes.googleapis.com/directions/v2:computeRoutes` 預檢通過，支援 `X-Goog-Api-Key` 與 `X-Goog-FieldMask` 前端直連。

---

## 3. 高德地圖

- **2026-10-30 新政實測踩坑（重要）**：
  - 高德公告（`yunyingcelue20261008`）自 2026/10/30 起將**中國香港、中國澳門、中國台灣**納入獨立境外計費體系（OMNIPATH PTE. LTD.），需購境外流量包或預充（起充 ¥12,000）。
  - 實測結果：個人免費開發者 Key 調用香港路線規劃回傳 **`USER_ABROAD_DAILY_QUERY_OVER_LIMIT`**（無免費境外額度）。
  - **實務方案**：香港場景改走 **Plan B 降級模式** —— 網頁內不依賴高德 Web API，改以標準 `wgs84ToGcj02` 轉換座標後透過免費 **URI API 一鍵跳轉高德 App** 查看實時路線及導航。
- **CORS 實測**：`https://restapi.amap.com/v3/direction/driving` 回傳 `Access-Control-Allow-Origin: *`，支援前端直連（如有付費境外配額仍可即時啟用）。
- **座標要求**：所有經緯度須預先由 WGS-84 轉為 **GCJ-02**（實作於 `app.js` `wgs84ToGcj02`）。
- **免費一鍵跳轉 Deep Link（URI API）**：
  `https://uri.amap.com/navigation?from=<lng>,<lat>,<name>&to=<lng>,<lat>,<name>&mode=car&policy=0&src=hk-commute&coordinate=gaode&callnative=1`
