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

---

## 2. Google Maps（2025 年 3 月定價新制實測）

- **免費額度（按 SKU 每月獨立計算，已取消舊制 $200 贈金）**：
  - `Dynamic Maps`（Maps JavaScript API）：每月 **10,000** 次免費
  - `Routes: Compute Routes Pro`（使用 `TRAFFIC_AWARE` 實時塞車）：每月 **5,000** 次免費
  - *(注意：若使用 `TRAFFIC_AWARE_OPTIMAL` 或 `TRAFFIC_ON_POLYLINE` 會落入 Enterprise 級，每月僅 1,000 次免費，故本專案鎖定使用 `TRAFFIC_AWARE`。)*
- **CORS 實測**：`https://routes.googleapis.com/directions/v2:computeRoutes` 預檢通過，支援 `X-Goog-Api-Key` 與 `X-Goog-FieldMask` 前端直連。

---

## 3. 高德地圖

- **CORS 實測**：`https://restapi.amap.com/v3/direction/driving` 回傳 `Access-Control-Allow-Origin: *`，支援前端直連。
- **座標要求**：所有經緯度須預先由 WGS-84 轉為 **GCJ-02**（實作於 `app.js` `wgs84ToGcj02`）。
- **無 Key 跳轉 Deep Link**：
  `https://uri.amap.com/navigation?from=<lng>,<lat>,<name>&to=<lng>,<lat>,<name>&mode=car&policy=0&src=hk-commute&coordinate=gaode&callnative=1`
