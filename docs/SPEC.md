# 產品與技術規格書（SPEC）

> 版本：v1.0（MVP 實作對應版）
> 日期：10/12/2026

---

## 1. 路線定義（已鎖定座標）

### 起點
- **名稱**：新界林村南華莆遊樂場
- **原始短連結**：`https://maps.app.goo.gl/ax8cVxrcqqDM62xBA?g_st=ic`
- **Google Place ID (`ftid`)**：`0x340409d112feba37:0xbff0569f671b74b1`
- **WGS-84 座標（OSM Nominatim 實測）**：`22.4751704, 114.1517277`

### 終點
- **名稱**：新界火炭黃竹洋街 15 號 華聯工業中心 A 座
- **原始短連結**：`https://maps.app.goo.gl/nze4JqJKz78HGBCn7?g_st=ic`
- **Google Place ID (`ftid`)**：`0x340407cb1de1fde7:0xa79a9aacf3e5a5dd`
- **WGS-84 座標（OSM Nominatim 實測）**：`22.3979468, 114.1893257`

### 政府走廊對照（N05）
- **顯示器**：`N05` — 大埔公路東行近廣福邨
- **僅適用於去程（林村 → 火炭）**：
  - `TLH`：沙田經吐露港公路
  - `TPR`：沙田經大埔公路
- **回程（火炭 → 林村）**：UI 自動顯示提示，不誤導顯示去程 N05 時間。

---

## 2. 功能實作架構

- **純靜態零後端**：所有請求直接從手機瀏覽器發出（三方 API 皆已驗證支援 CORS）。
- **金鑰安全**：所有 Key 儲存在裝置本地 `localStorage`（`hk_commute_keys_v1`），支援透過 `#gkey=...` URL Hash 一次性匯入（匯入後自動清除網址列 hash）。
- **Google 雙路徑容錯**：優先呼叫新版 `Routes API v2`（`routingPreference: TRAFFIC_AWARE`）；若 Key 僅啟用舊版 Directions API，自動 fallback 至 Maps JS `DirectionsService`。
- **高德雙模式**：有 Web Key 則抓取實時駕車路線；有 JS Key 則渲染高德 JS 2.0 地圖＋路況層；無 Key 則顯示引導並保留底部 GCJ-02 一鍵跳轉高德 App。

---

## 3. 手機 UI 佈局（3 層結構）

1. **Topbar**：路線標題、去程／回程切換、重新整理及 Key 設定。
2. **Layer 1（決策卡）**：先顯示建議走廊、數據來源、時間差及路況；N05 時間清楚標示為「至沙田路段／非全程」，只有 Google 完整路線資料會顯示全程預測及 ETA。其後保留政府 N05、Google、高德資料卡作比較／備援。
3. **Layer 2（地圖 Tab）**：`Google 地圖`（WGS-84 + TrafficLayer）與 `高德地圖`（GCJ-02 + TrafficLayer）獨立切換。
4. **Layer 3（底部固定導航列）**：Google 一鍵導航為主按鈕，高德 App 跳轉為次要按鈕。
