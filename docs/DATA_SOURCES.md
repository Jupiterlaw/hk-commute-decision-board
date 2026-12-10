# 數據源實測紀錄（Data Sources）

> 所有香港政府 API 數據均於 **10/12/2026 23:04 GMT+8** 實測驗證，非推論。

---

## 1. 香港運輸署：行車時間顯示器（第二代）

- **數據集頁面**：`https://data.gov.hk/tc-data/dataset/hk-td-sm_8-journey-time-indicators-v2`
- **實時 XML 端點**：`https://resource.data.one.gov.hk/td/jss/Journeytimev2.xml`
- **數據字典 PDF（官方第二代）**：`https://static.data.gov.hk/td/journey-time-indicators-v2/dataspec/dataspec_jtis_tc.pdf`
- **更新頻率**：每 2 分鐘
- **認證要求**：**免 API Key、免註冊**
- **CORS 實測結果**：**支援前端瀏覽器直接讀取**
  - 實測 Response Header：`HTTP/1.1 200 OK`、`Content-Type: text/xml`、`access-control-allow-origin: *`
  - 結論：無需後端代理即可從純靜態網頁 `fetch()` 解析。

### N05 位置定義（摘自第二代數據字典）
- `LOCATION_ID`: `N05`
- **官方中文描述**：大埔公路東行近廣福邨的行車時間顯示器
- **官方座標（HK1980 Grid）**：`836052.412E, 834087.473N`

### N05 目的地代碼（`DESTINATION_ID`）
實測 XML 中 `N05` 共有 2 筆紀錄：
- `TLH`：**沙田經吐露港公路**
- `TPR`：**沙田經大埔公路**

### 實測 XML 樣本（10/12/2026 23:03 數據）

```xml
<jtis_journey_time>
    <LOCATION_ID>N05</LOCATION_ID>
    <DESTINATION_ID>TLH</DESTINATION_ID>
    <CAPTURE_DATE>2026-12-10T23:03:00</CAPTURE_DATE>
    <JOURNEY_TYPE>1</JOURNEY_TYPE>
    <JOURNEY_DATA>6</JOURNEY_DATA>
    <COLOUR_ID>3</COLOUR_ID>
    <JOURNEY_DESC/>
</jtis_journey_time>
<jtis_journey_time>
    <LOCATION_ID>N05</LOCATION_ID>
    <DESTINATION_ID>TPR</DESTINATION_ID>
    <CAPTURE_DATE>2026-12-10T23:03:00</CAPTURE_DATE>
    <JOURNEY_TYPE>1</JOURNEY_TYPE>
    <JOURNEY_DATA>9</JOURNEY_DATA>
    <COLOUR_ID>3</COLOUR_ID>
    <JOURNEY_DESC/>
</jtis_journey_time>
```

### 欄位解析邏輯（實作必跟）

| 欄位 | 值 | 含義 | 前端顯示邏輯 |
|---|---|---|---|
| `JOURNEY_TYPE` | `1` | 行車時間資料 | 顯示 `JOURNEY_DATA` 分鐘 |
| `JOURNEY_TYPE` | `2` | 圖像／異常狀態資料 | 不顯示分鐘數，改按 `JOURNEY_DATA` 顯示狀態警告 |
| `JOURNEY_DATA`（當 Type=2） | `1` / `2` / `3` / `4` | `1` 交通擠塞 / `2` 隧道擠塞 / `3` 隧道封閉 / `4` 無顯示；`-1` 不適用 | 顯示對應警告標籤 |
| `COLOUR_ID` | `1` / `2` / `3` / `-1` | `1` 紅色（擠塞） / `2` 黃色（繁忙） / `3` 綠色（暢順） / `-1` 不適用 | 套用紅／黃／綠徽章顏色 |
| `CAPTURE_DATE` | ISO 日期時間 | 數據計算時間 | 顯示更新時間，若超過 10 分鐘未變則提示數據可能延遲 |

---

## 2. Google Maps（待接入）

- **建議使用 API**：
  - `Maps JavaScript API`（渲染互動地圖、實時路況圖層 `TrafficLayer`）
  - `Directions API` 或 `Routes API`（計算 `departure_time=now` 實時行車時間＋替代路線 `alternatives=true`）
- **計費與配額**：需綁定 Google Cloud 結算帳戶，每月有免費額度（自用單人每日查幾次基本在免費額度內）。
- **安全設定**：建議於 Google Cloud Console 設定 **HTTP Referrer 白名單** 鎖定部署網址，防止 Key 被他人盜用。

---

## 3. 高德地圖（待確認 Key）

- **可用服務**：
  - 高德 Web 服務 API — 駕車路徑規劃（`v3/direction/driving` 或 `v5/direction/driving`）
  - 高德 JS API 2.0（網頁內嵌地圖＋路況圖層）
- **已知門檻**：高德開放平台需實名認證（通常需中國內地手機號／身份證）。
- **無 Key 替代 Deep Link（Web URI）**：
  - `https://uri.amap.com/navigation?from=<lng>,<lat>,<name>&to=<lng>,<lat>,<name>&mode=car&policy=0&src=hk-commute&coordinate=gaode&callnative=1`
  - 注意：`from` / `to` 須傳入 **GCJ-02** 座標（或設 `coordinate=wgs84` 由高德側轉換，但實測建議自行轉好 GCJ-02 最穩妥）。
