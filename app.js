(() => {
  'use strict';

  // Verified WGS-84 coordinates (OpenStreetMap Nominatim building/park centers)
  const PLACES = {
    origin: {
      name: '林村南華莆遊樂場',
      shortName: '林村南華莆',
      lat: 22.4751704,
      lng: 114.1517277,
    },
    destination: {
      name: '火炭華聯工業中心A座',
      shortName: '火炭華聯',
      lat: 22.3979468,
      lng: 114.1893257,
    },
  };

  const GOV_XML_URL = 'https://resource.data.one.gov.hk/td/jss/Journeytimev2.xml';
  const STORAGE_KEY = 'hk_commute_keys_v1';

  const DEST_LABEL = {
    TLH: '吐露港公路',
    TPR: '大埔公路',
  };

  const COLOUR_MAP = {
    '1': { label: '擠塞', cls: 'status-red' },
    '2': { label: '繁忙', cls: 'status-yellow' },
    '3': { label: '暢順', cls: 'status-green' },
  };

  const INCIDENT_MAP = {
    '1': '交通擠塞',
    '2': '隧道交通擠塞',
    '3': '隧道封閉',
    '4': '暫無顯示',
  };

  const state = {
    direction: 'outbound', // 'outbound' | 'inbound'
    activeMapTab: 'google', // 'google' | 'amap'
    keys: loadKeys(),
    googleMap: null,
    googleTrafficLayer: null,
    googlePolylines: [],
    googleMarkers: [],
    googleRoutes: [],
    selectedGoogleIdx: 0,
    googleScriptLoadedForKey: null,
    amapMap: null,
    amapTrafficLayer: null,
    amapPolylines: [],
    amapMarkers: [],
    amapScriptLoadedForKey: null,
  };

  // --- WGS-84 to GCJ-02 (standard Chinese offset formula, applies to HK in Amap) ---
  function outOfChina(lat, lng) {
    return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
  }

  function transformLat(x, y) {
    let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
    ret += ((20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin((y / 3.0) * Math.PI)) * 2.0) / 3.0;
    ret += ((160.0 * Math.sin((y / 12.0) * Math.PI) + 320 * Math.sin((y * Math.PI) / 30.0)) * 2.0) / 3.0;
    return ret;
  }

  function transformLng(x, y) {
    let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    ret += ((20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0) / 3.0;
    ret += ((20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin((x / 3.0) * Math.PI)) * 2.0) / 3.0;
    ret += ((150.0 * Math.sin((x / 12.0) * Math.PI) + 300.0 * Math.sin((x / 30.0) * Math.PI)) * 2.0) / 3.0;
    return ret;
  }

  function wgs84ToGcj02(lat, lng) {
    if (outOfChina(lat, lng)) return { lat, lng };
    const a = 6378245.0;
    const ee = 0.00669342162296594323;
    let dLat = transformLat(lng - 105.0, lat - 35.0);
    let dLng = transformLng(lng - 105.0, lat - 35.0);
    const radLat = (lat / 180.0) * Math.PI;
    let magic = Math.sin(radLat);
    magic = 1 - ee * magic * magic;
    const sqrtMagic = Math.sqrt(magic);
    dLat = (dLat * 180.0) / (((a * (1 - ee)) / (magic * sqrtMagic)) * Math.PI);
    dLng = (dLng * 180.0) / ((a / sqrtMagic) * Math.cos(radLat) * Math.PI);
    return { lat: lat + dLat, lng: lng + dLng };
  }

  // --- Polyline Decoder (Google Encoded Polyline) ---
  function decodePolyline(encoded) {
    const path = [];
    let index = 0;
    let lat = 0;
    let lng = 0;
    while (index < encoded.length) {
      let b;
      let shift = 0;
      let result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlat = (result & 1) ? ~(result >> 1) : (result >> 1);
      lat += dlat;

      shift = 0;
      result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlng = (result & 1) ? ~(result >> 1) : (result >> 1);
      lng += dlng;

      path.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }
    return path;
  }

  // --- Keys Storage & Hash Import ---
  function loadKeys() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : { googleKey: '', amapWebKey: '', amapJsKey: '', amapJsSecret: '' };
    } catch {
      return { googleKey: '', amapWebKey: '', amapJsKey: '', amapJsSecret: '' };
    }
  }

  function saveKeys(keys) {
    state.keys = keys;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  }

  function importKeysFromHashIfPresent() {
    if (!window.location.hash || window.location.hash.length < 2) return;
    const params = new URLSearchParams(window.location.hash.slice(1));
    const mapping = {
      gkey: 'googleKey',
      akey: 'amapWebKey',
      ajs: 'amapJsKey',
      asec: 'amapJsSecret',
    };
    let changed = false;
    const updated = { ...state.keys };
    for (const [param, field] of Object.entries(mapping)) {
      const val = params.get(param);
      if (val !== null) {
        updated[field] = val.trim();
        changed = true;
      }
    }
    if (changed) {
      saveKeys(updated);
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  // --- Helpers ---
  function getEndpoints() {
    return state.direction === 'outbound'
      ? { from: PLACES.origin, to: PLACES.destination }
      : { from: PLACES.destination, to: PLACES.origin };
  }

  function fmtTime(date = new Date()) {
    return date.toLocaleTimeString('zh-HK', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  function parseSecondsStr(str) {
    if (!str) return null;
    const m = String(str).match(/^(\d+)s$/);
    return m ? parseInt(m[1], 10) : null;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function updateDeepLinks() {
    const { from, to } = getEndpoints();
    const googleUrl = `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=driving`;
    const gcjFrom = wgs84ToGcj02(from.lat, from.lng);
    const gcjTo = wgs84ToGcj02(to.lat, to.lng);
    const amapUrl =
      `https://uri.amap.com/navigation?from=${gcjFrom.lng.toFixed(6)},${gcjFrom.lat.toFixed(6)},${encodeURIComponent(from.name)}` +
      `&to=${gcjTo.lng.toFixed(6)},${gcjTo.lat.toFixed(6)},${encodeURIComponent(to.name)}` +
      `&mode=car&policy=0&src=hk-commute&coordinate=gaode&callnative=1`;

    document.getElementById('btn-nav-google').href = googleUrl;
    document.getElementById('btn-nav-amap').href = amapUrl;
    document.getElementById('btn-amap-mid').href = amapUrl;
    document.getElementById('route-title').textContent = `${from.shortName} → ${to.shortName}`;
  }

  // --- 1. HK Gov N05 Module ---
  async function fetchGovN05() {
    const govBody = document.getElementById('gov-body');
    const govTimeEl = document.getElementById('gov-capture-time');

    if (state.direction === 'inbound') {
      govTimeEl.textContent = '無對應';
      govBody.innerHTML = `<div class="gov-notice">回程（火炭 → 林村）無政府 N05 顯示器（N05 僅設於大埔公路東行往沙田方向）。請參考下方 Google / 高德路線。</div>`;
      return;
    }

    try {
      const resp = await fetch(`${GOV_XML_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const xmlText = await resp.text();
      const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
      const items = Array.from(doc.querySelectorAll('jtis_journey_time')).filter(
        (node) => node.querySelector('LOCATION_ID')?.textContent?.trim() === 'N05'
      );

      if (!items.length) {
        govTimeEl.textContent = '無數據';
        govBody.innerHTML = `<div class="gov-notice">目前 XML 未見 N05 紀錄。</div>`;
        return;
      }

      const records = items.map((node) => ({
        destId: node.querySelector('DESTINATION_ID')?.textContent?.trim() || '',
        captureDate: node.querySelector('CAPTURE_DATE')?.textContent?.trim() || '',
        type: node.querySelector('JOURNEY_TYPE')?.textContent?.trim() || '',
        data: node.querySelector('JOURNEY_DATA')?.textContent?.trim() || '',
        colourId: node.querySelector('COLOUR_ID')?.textContent?.trim() || '',
        desc: node.querySelector('JOURNEY_DESC')?.textContent?.trim() || '',
      }));

      const firstDate = records[0].captureDate;
      govTimeEl.textContent = firstDate ? `更新 ${firstDate.slice(11, 16)}` : '';

      // Determine faster numeric route
      const numericTimes = records
        .filter((r) => r.type === '1' && /^\d+$/.test(r.data))
        .map((r) => ({ destId: r.destId, min: parseInt(r.data, 10) }));

      let fastestId = null;
      let diffMin = 0;
      if (numericTimes.length === 2 && numericTimes[0].min !== numericTimes[1].min) {
        numericTimes.sort((a, b) => a.min - b.min);
        fastestId = numericTimes[0].destId;
        diffMin = numericTimes[1].min - numericTimes[0].min;
      }

      govBody.innerHTML = records.map((r) => {
        const label = DEST_LABEL[r.destId] || r.destId;
        const colour = COLOUR_MAP[r.colourId] || { label: '未知', cls: 'status-gray' };
        const isWinner = fastestId === r.destId;

        if (r.type === '2') {
          const msg = INCIDENT_MAP[r.data] || r.desc || '特別交通提示';
          return `
            <div class="gov-tile">
              <div class="gov-corridor"><span>${escapeHtml(label)}</span><span class="gov-code">${escapeHtml(r.destId)}</span></div>
              <div class="gov-value-row">
                <span class="status-pill status-red">${escapeHtml(msg)}</span>
              </div>
            </div>`;
        }

        const minVal = r.data === '-1' ? '--' : r.data;
        return `
          <div class="gov-tile ${isWinner ? 'winner' : ''}">
            <div class="gov-corridor"><span>${escapeHtml(label)}</span><span class="gov-code">${escapeHtml(r.destId)}</span></div>
            <div class="gov-value-row">
              <span class="gov-minutes">${escapeHtml(minVal)}<span class="gov-unit">分</span></span>
              <span class="status-pill ${colour.cls}">${colour.label}</span>
            </div>
            ${isWinner ? `<div class="gov-diff">快 ${diffMin} 分鐘</div>` : ''}
          </div>`;
      }).join('');
    } catch (err) {
      govTimeEl.textContent = '失敗';
      govBody.innerHTML = `<div class="gov-notice">讀取政府數據失敗：${escapeHtml(err.message)}</div>`;
    }
  }

  // --- 2. Google Maps Module (Routes API v2 + Maps JS SDK) ---
  function loadGoogleMapsScript(apiKey) {
    if (state.googleScriptLoadedForKey === apiKey && window.google?.maps) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const existing = document.getElementById('gmaps-sdk');
      if (existing) existing.remove();
      window.__onGoogleMapsReady = () => {
        state.googleScriptLoadedForKey = apiKey;
        resolve();
      };
      const s = document.createElement('script');
      s.id = 'gmaps-sdk';
      s.async = true;
      s.defer = true;
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&language=zh-HK&region=HK&callback=__onGoogleMapsReady`;
      s.onerror = () => reject(new Error('無法載入 Google Maps JS SDK'));
      document.head.appendChild(s);
    });
  }

  async function fetchGoogleRoutesViaRest(apiKey, from, to) {
    const resp = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.description,routes.routeLabels,routes.polyline.encodedPolyline',
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: from.lat, longitude: from.lng } } },
        destination: { location: { latLng: { latitude: to.lat, longitude: to.lng } } },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
        computeAlternativeRoutes: true,
        languageCode: 'zh-HK',
        units: 'METRIC',
      }),
    });

    const data = await resp.json();
    if (!resp.ok || data.error) {
      throw new Error(data.error?.message || `HTTP ${resp.status}`);
    }

    return (data.routes || []).map((r, i) => {
      const durSec = parseSecondsStr(r.duration) || 0;
      const staticSec = parseSecondsStr(r.staticDuration) || durSec;
      const delayMin = Math.round((durSec - staticSec) / 60);
      return {
        idx: i,
        summary: r.description || (i === 0 ? '建議路線' : `替代路線 ${i}`),
        minutes: Math.round(durSec / 60),
        delayMin,
        km: (r.distanceMeters / 1000).toFixed(1),
        path: r.polyline?.encodedPolyline ? decodePolyline(r.polyline.encodedPolyline) : [],
      };
    });
  }

  function fetchGoogleRoutesViaJsDirections(from, to) {
    return new Promise((resolve, reject) => {
      const svc = new google.maps.DirectionsService();
      svc.route(
        {
          origin: { lat: from.lat, lng: from.lng },
          destination: { lat: to.lat, lng: to.lng },
          travelMode: google.maps.TravelMode.DRIVING,
          provideRouteAlternatives: true,
          drivingOptions: {
            departureTime: new Date(),
            trafficModel: google.maps.TrafficModel.BEST_GUESS,
          },
        },
        (res, status) => {
          if (status !== 'OK' || !res?.routes?.length) {
            return reject(new Error(`DirectionsService: ${status}`));
          }
          const routes = res.routes.map((r, i) => {
            const leg = r.legs[0];
            const durSec = leg.duration_in_traffic?.value || leg.duration?.value || 0;
            const staticSec = leg.duration?.value || durSec;
            return {
              idx: i,
              summary: r.summary || (i === 0 ? '建議路線' : `替代路線 ${i}`),
              minutes: Math.round(durSec / 60),
              delayMin: Math.round((durSec - staticSec) / 60),
              km: ((leg.distance?.value || 0) / 1000).toFixed(1),
              path: r.overview_path.map((p) => ({ lat: p.lat(), lng: p.lng() })),
            };
          });
          resolve(routes);
        }
      );
    });
  }

  function renderGoogleRoutes() {
    const body = document.getElementById('google-body');
    if (!state.googleRoutes.length) {
      body.innerHTML = `<div class="empty-state"><p>未取得 Google 路線資料。</p></div>`;
      return;
    }

    body.innerHTML = `<div class="route-list">${state.googleRoutes
      .slice(0, 3)
      .map((r, i) => {
        const activeCls = i === state.selectedGoogleIdx ? 'active' : '';
        const delayHtml =
          r.delayMin > 2
            ? `<div class="route-delay delay-warn">較平時慢 ${r.delayMin} 分</div>`
            : `<div class="route-delay delay-ok">路況正常</div>`;
        return `
          <div class="route-item ${activeCls}" data-google-route-idx="${i}">
            <div class="route-item-left">
              <div class="route-name">${i === 0 ? '推薦：' : '替代：'}${escapeHtml(r.summary)}</div>
              <div class="route-meta">${r.km} km</div>
            </div>
            <div class="route-item-right">
              <div class="route-duration">${r.minutes} 分</div>
              ${delayHtml}
            </div>
          </div>`;
      })
      .join('')}</div>`;

    body.querySelectorAll('[data-google-route-idx]').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedGoogleIdx = parseInt(el.dataset.googleRouteIdx, 10);
        renderGoogleRoutes();
        drawGoogleMapRoutes();
      });
    });
  }

  function drawGoogleMapRoutes() {
    if (!state.googleMap || !window.google?.maps) return;
    const { from, to } = getEndpoints();

    state.googlePolylines.forEach((p) => p.setMap(null));
    state.googlePolylines = [];
    state.googleMarkers.forEach((m) => m.setMap(null));
    state.googleMarkers = [];

    const bounds = new google.maps.LatLngBounds();

    // Draw non-selected routes first, then selected route on top
    state.googleRoutes.forEach((r, idx) => {
      if (!r.path.length || idx === state.selectedGoogleIdx) return;
      const line = new google.maps.Polyline({
        path: r.path,
        strokeColor: '#8e8e93',
        strokeOpacity: 0.65,
        strokeWeight: 5,
        zIndex: 1,
        map: state.googleMap,
      });
      state.googlePolylines.push(line);
      r.path.forEach((pt) => bounds.extend(pt));
    });

    const selected = state.googleRoutes[state.selectedGoogleIdx];
    if (selected?.path.length) {
      const mainLine = new google.maps.Polyline({
        path: selected.path,
        strokeColor: '#0066cc',
        strokeOpacity: 0.92,
        strokeWeight: 6,
        zIndex: 5,
        map: state.googleMap,
      });
      state.googlePolylines.push(mainLine);
      selected.path.forEach((pt) => bounds.extend(pt));
    } else {
      bounds.extend({ lat: from.lat, lng: from.lng });
      bounds.extend({ lat: to.lat, lng: to.lng });
    }

    state.googleMarkers.push(
      new google.maps.Marker({ position: { lat: from.lat, lng: from.lng }, map: state.googleMap, label: '起' }),
      new google.maps.Marker({ position: { lat: to.lat, lng: to.lng }, map: state.googleMap, label: '終' })
    );

    state.googleMap.fitBounds(bounds, 36);
  }

  async function refreshGoogle() {
    const badge = document.getElementById('google-status-badge');
    const body = document.getElementById('google-body');
    const placeholder = document.getElementById('google-map-placeholder');
    const key = state.keys.googleKey?.trim();

    if (!key) {
      badge.textContent = '未設 Key';
      placeholder.hidden = false;
      body.innerHTML = `<div class="empty-state"><p>尚未設定 Google Maps API Key。</p><button type="button" class="btn-inline" data-open-settings>填入 Key 即時顯示</button></div>`;
      bindSettingsTriggers(body);
      return;
    }

    badge.textContent = '更新中…';
    const { from, to } = getEndpoints();

    // Load JS SDK for map rendering (optional fallback if Routes REST fails)
    try {
      await loadGoogleMapsScript(key);
      placeholder.hidden = true;
      if (!state.googleMap) {
        state.googleMap = new google.maps.Map(document.getElementById('google-map-canvas'), {
          center: { lat: (from.lat + to.lat) / 2, lng: (from.lng + to.lng) / 2 },
          zoom: 12,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: 'greedy',
        });
        state.googleTrafficLayer = new google.maps.TrafficLayer();
        state.googleTrafficLayer.setMap(state.googleMap);
      }
    } catch (sdkErr) {
      placeholder.hidden = false;
    }

    try {
      let routes;
      try {
        routes = await fetchGoogleRoutesViaRest(key, from, to);
      } catch (restErr) {
        if (window.google?.maps) {
          routes = await fetchGoogleRoutesViaJsDirections(from, to);
        } else {
          throw restErr;
        }
      }
      state.googleRoutes = routes;
      state.selectedGoogleIdx = 0;
      badge.textContent = `${routes.length} 條路線`;
      renderGoogleRoutes();
      drawGoogleMapRoutes();
    } catch (err) {
      badge.textContent = '異常';
      body.innerHTML = `<div class="empty-state"><p>Google API 錯誤：${escapeHtml(err.message)}</p><button type="button" class="btn-inline" data-open-settings>檢查 Key</button></div>`;
      bindSettingsTriggers(body);
    }
  }

  // --- 3. Amap Module (REST v3 + Optional JS API 2.0) ---
  function loadAmapScript(jsKey, jsSecret) {
    if (state.amapScriptLoadedForKey === jsKey && window.AMap) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      if (jsSecret) {
        window._AMapSecurityConfig = { securityJsCode: jsSecret };
      }
      const existing = document.getElementById('amap-sdk');
      if (existing) existing.remove();
      const s = document.createElement('script');
      s.id = 'amap-sdk';
      s.async = true;
      s.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(jsKey)}`;
      s.onload = () => {
        state.amapScriptLoadedForKey = jsKey;
        resolve();
      };
      s.onerror = () => reject(new Error('無法載入高德地圖 JS SDK'));
      document.head.appendChild(s);
    });
  }

  function extractAmapPath(steps) {
    const pts = [];
    for (const st of steps || []) {
      if (!st.polyline) continue;
      for (const pair of st.polyline.split(';')) {
        const [lngStr, latStr] = pair.split(',');
        const lng = parseFloat(lngStr);
        const lat = parseFloat(latStr);
        if (!Number.isNaN(lng) && !Number.isNaN(lat)) pts.push([lng, lat]);
      }
    }
    return pts;
  }

  async function refreshAmap() {
    const badge = document.getElementById('amap-status-badge');
    const body = document.getElementById('amap-body');
    const placeholder = document.getElementById('amap-map-placeholder');
    const webKey = state.keys.amapWebKey?.trim();
    const jsKey = state.keys.amapJsKey?.trim();
    const jsSecret = state.keys.amapJsSecret?.trim();
    const { from, to } = getEndpoints();
    const gcjFrom = wgs84ToGcj02(from.lat, from.lng);
    const gcjTo = wgs84ToGcj02(to.lat, to.lng);

    let amapPathsForMap = [];

    if (!webKey) {
      badge.textContent = '跳轉模式';
      body.innerHTML = `<div class="empty-state"><p>未設定高德 Web Key，可直接用底部按鈕跳轉高德 App。</p><button type="button" class="btn-inline" data-open-settings>設定 Key</button></div>`;
      bindSettingsTriggers(body);
    } else {
      badge.textContent = '更新中…';
      try {
        const url =
          `https://restapi.amap.com/v3/direction/driving?key=${encodeURIComponent(webKey)}` +
          `&origin=${gcjFrom.lng.toFixed(6)},${gcjFrom.lat.toFixed(6)}` +
          `&destination=${gcjTo.lng.toFixed(6)},${gcjTo.lat.toFixed(6)}` +
          `&strategy=10&extensions=all`;
        const resp = await fetch(url);
        const data = await resp.json();
        if (data.status !== '1' || !data.route?.paths?.length) {
          throw new Error(data.info || `高德錯誤 ${data.infocode || ''}`);
        }
        amapPathsForMap = data.route.paths;
        badge.textContent = `${amapPathsForMap.length} 條路線`;
        body.innerHTML = `<div class="route-list">${amapPathsForMap
          .slice(0, 3)
          .map((p, i) => {
            const min = Math.round(parseInt(p.duration, 10) / 60);
            const km = (parseInt(p.distance, 10) / 1000).toFixed(1);
            const lights = p.traffic_lights ? ` · ${p.traffic_lights} 個燈位` : '';
            const roadNames = Array.from(
              new Set((p.steps || []).map((s) => s.road).filter(Boolean))
            )
              .slice(0, 3)
              .join(' → ');
            return `
              <div class="route-item ${i === 0 ? 'active' : ''}">
                <div class="route-item-left">
                  <div class="route-name">${i === 0 ? '高德推薦：' : '備選：'}${escapeHtml(p.strategy || roadNames || `方案 ${i + 1}`)}</div>
                  <div class="route-meta">${km} km${lights}</div>
                </div>
                <div class="route-item-right">
                  <div class="route-duration">${min} 分</div>
                </div>
              </div>`;
          })
          .join('')}</div>`;
      } catch (err) {
        const msg = String(err.message || '');
        if (msg.includes('USER_ABROAD_DAILY_QUERY_OVER_LIMIT')) {
          badge.textContent = '香港配額受限';
          const amapAppUrl = document.getElementById('btn-nav-amap').href;
          body.innerHTML = `<div class="empty-state"><p>高德 2026/10 起將香港劃為境外計費（個人免費帳號無香港路徑 API 額度）。</p><a class="btn-inline" style="text-decoration:none" href="${escapeHtml(amapAppUrl)}" target="_blank" rel="noopener">打開高德 App</a></div>`;
        } else {
          badge.textContent = '異常';
          body.innerHTML = `<div class="empty-state"><p>高德 API 錯誤：${escapeHtml(msg)}</p><button type="button" class="btn-inline" data-open-settings>檢查 Key</button></div>`;
          bindSettingsTriggers(body);
        }
      }
    }

    if (!jsKey) {
      placeholder.hidden = false;
      return;
    }

    try {
      await loadAmapScript(jsKey, jsSecret);
      placeholder.hidden = true;
      if (!state.amapMap) {
        state.amapMap = new AMap.Map('amap-map-canvas', {
          center: [gcjFrom.lng, gcjFrom.lat],
          zoom: 12,
        });
        state.amapTrafficLayer = new AMap.TileLayer.Traffic({ zIndex: 10 });
        state.amapMap.add(state.amapTrafficLayer);
      }
      state.amapPolylines.forEach((p) => state.amapMap.remove(p));
      state.amapPolylines = [];
      state.amapMarkers.forEach((m) => state.amapMap.remove(m));
      state.amapMarkers = [];

      amapPathsForMap.slice(0, 2).forEach((p, idx) => {
        const pts = extractAmapPath(p.steps);
        if (!pts.length) return;
        const line = new AMap.Polyline({
          path: pts,
          strokeColor: idx === 0 ? '#1677ff' : '#8e8e93',
          strokeWeight: idx === 0 ? 6 : 4,
          strokeOpacity: idx === 0 ? 0.92 : 0.65,
          zIndex: idx === 0 ? 50 : 20,
        });
        state.amapMap.add(line);
        state.amapPolylines.push(line);
      });

      const m1 = new AMap.Marker({ position: [gcjFrom.lng, gcjFrom.lat], title: from.name });
      const m2 = new AMap.Marker({ position: [gcjTo.lng, gcjTo.lat], title: to.name });
      state.amapMap.add([m1, m2]);
      state.amapMarkers.push(m1, m2);
      state.amapMap.setFitView(null, false, [40, 40, 40, 40]);
    } catch {
      placeholder.hidden = false;
    }
  }

  // --- Refresh All ---
  async function refreshAll() {
    const dot = document.getElementById('global-status-dot');
    dot.className = 'badge-live loading';
    updateDeepLinks();

    await Promise.allSettled([fetchGovN05(), refreshGoogle(), refreshAmap()]);

    dot.className = 'badge-live';
    document.getElementById('last-updated').textContent = `已刷新 ${fmtTime()}`;
  }

  // --- UI Events ---
  function openSettings() {
    document.getElementById('input-google-key').value = state.keys.googleKey || '';
    document.getElementById('input-amap-web-key').value = state.keys.amapWebKey || '';
    document.getElementById('input-amap-js-key').value = state.keys.amapJsKey || '';
    document.getElementById('input-amap-js-secret').value = state.keys.amapJsSecret || '';
    document.getElementById('settings-modal').hidden = false;
  }

  function closeSettings() {
    document.getElementById('settings-modal').hidden = true;
  }

  function bindSettingsTriggers(root = document) {
    root.querySelectorAll('[data-open-settings]').forEach((btn) => {
      btn.addEventListener('click', openSettings);
    });
  }

  function initUI() {
    importKeysFromHashIfPresent();
    bindSettingsTriggers();

    document.getElementById('btn-refresh').addEventListener('click', refreshAll);
    document.getElementById('btn-settings').addEventListener('click', openSettings);
    document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
    document.getElementById('settings-modal').addEventListener('click', (e) => {
      if (e.target.id === 'settings-modal') closeSettings();
    });

    document.getElementById('settings-form').addEventListener('submit', (e) => {
      e.preventDefault();
      saveKeys({
        googleKey: document.getElementById('input-google-key').value.trim(),
        amapWebKey: document.getElementById('input-amap-web-key').value.trim(),
        amapJsKey: document.getElementById('input-amap-js-key').value.trim(),
        amapJsSecret: document.getElementById('input-amap-js-secret').value.trim(),
      });
      closeSettings();
      refreshAll();
    });

    document.getElementById('btn-clear-keys').addEventListener('click', () => {
      saveKeys({ googleKey: '', amapWebKey: '', amapJsKey: '', amapJsSecret: '' });
      state.googleRoutes = [];
      closeSettings();
      refreshAll();
    });

    document.querySelectorAll('.dir-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.dir === state.direction) return;
        state.direction = btn.dataset.dir;
        document.querySelectorAll('.dir-pill').forEach((b) => b.classList.toggle('active', b === btn));
        refreshAll();
      });
    });

    document.querySelectorAll('.map-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.mapTab;
        state.activeMapTab = target;
        document.querySelectorAll('.map-tab').forEach((t) => t.classList.toggle('active', t === tab));
        document.getElementById('map-pane-google').classList.toggle('active', target === 'google');
        document.getElementById('map-pane-amap').classList.toggle('active', target === 'amap');
        if (target === 'google' && state.googleMap) {
          google.maps.event.trigger(state.googleMap, 'resize');
          drawGoogleMapRoutes();
        }
        if (target === 'amap' && state.amapMap) {
          state.amapMap.resize();
        }
      });
    });

    refreshAll();
  }

  document.addEventListener('DOMContentLoaded', initUI);
})();
