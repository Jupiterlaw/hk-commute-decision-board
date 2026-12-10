import { decodePolyline, wgs84ToGcj02, type LatLng } from './coord';
import {
  COLOUR_MAP,
  DEST_LABEL,
  GOV_XML_URL,
  INCIDENT_MAP,
  PLACES,
  STORAGE_KEY,
  type PlacePoint,
} from './places';

interface SavedKeys {
  googleKey: string;
  amapWebKey: string;
  amapJsKey: string;
  amapJsSecret: string;
}

interface ParsedRoute {
  idx: number;
  summary: string;
  minutes: number;
  delayMin: number;
  km: string;
  path: LatLng[];
}

interface GovRecord {
  destId: string;
  captureDate: string;
  type: string;
  data: string;
  colourId: string;
  desc: string;
}

declare global {
  interface Window {
    google?: any;
    AMap?: any;
    __onGoogleMapsReady?: () => void;
    _AMapSecurityConfig?: { securityJsCode: string };
  }
}

const state = {
  direction: 'outbound' as 'outbound' | 'inbound',
  activeMapTab: 'google' as 'google' | 'amap',
  keys: loadKeys(),
  googleMap: null as any,
  googleTrafficLayer: null as any,
  googlePolylines: [] as any[],
  googleMarkers: [] as any[],
  googleRoutes: [] as ParsedRoute[],
  selectedGoogleIdx: 0,
  govRecords: [] as GovRecord[],
  govStatus: 'loading' as 'loading' | 'ok' | 'error' | 'none',
  googleScriptLoadedForKey: null as string | null,
  amapMap: null as any,
  amapTrafficLayer: null as any,
  amapPolylines: [] as any[],
  amapMarkers: [] as any[],
  amapScriptLoadedForKey: null as string | null,
};

function loadKeys(): SavedKeys {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : { googleKey: '', amapWebKey: '', amapJsKey: '', amapJsSecret: '' };
  } catch {
    return { googleKey: '', amapWebKey: '', amapJsKey: '', amapJsSecret: '' };
  }
}

function saveKeys(keys: SavedKeys): void {
  state.keys = keys;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

function importKeysFromHashIfPresent(): void {
  if (!window.location.hash || window.location.hash.length < 2) return;
  const params = new URLSearchParams(window.location.hash.slice(1));
  const mapping: Record<string, keyof SavedKeys> = {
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

function getEndpoints(): { from: PlacePoint; to: PlacePoint } {
  return state.direction === 'outbound'
    ? { from: PLACES.origin, to: PLACES.destination }
    : { from: PLACES.destination, to: PLACES.origin };
}

function fmtTime(date = new Date()): string {
  return date.toLocaleTimeString('zh-HK', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function parseSecondsStr(str: unknown): number | null {
  if (!str) return null;
  const m = String(str).match(/^(\d+)s$/);
  return m ? parseInt(m[1], 10) : null;
}

function escapeHtml(s: unknown): string {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c] || c));
}

function renderDecisionSummary(): void {
  const hero = document.getElementById('decision-summary') as HTMLElement | null;
  const sourceEl = document.getElementById('decision-source');
  const updatedEl = document.getElementById('decision-updated');
  const routeEl = document.getElementById('decision-route');
  const conditionEl = document.getElementById('decision-condition');
  const minutesEl = document.getElementById('decision-minutes');
  const durationEl = document.getElementById('decision-duration');
  const durationNoteEl = document.getElementById('decision-duration-note');
  const arrivalEl = document.getElementById('decision-arrival');
  const deltaEl = document.getElementById('decision-delta');
  const incidentEl = document.getElementById('decision-incident') as HTMLElement | null;
  const emptyEl = document.getElementById('decision-empty') as HTMLElement | null;
  const emptyMessageEl = document.getElementById('decision-empty-message');
  if (!hero || !sourceEl || !updatedEl || !routeEl || !conditionEl || !minutesEl || !durationEl || !durationNoteEl || !arrivalEl || !deltaEl) return;

  const numericGov = state.govRecords
    .filter((record) => record.type === '1' && /^\d+$/.test(record.data))
    .map((record) => ({
      ...record,
      minutes: parseInt(record.data, 10),
    }))
    .sort((a, b) => a.minutes - b.minutes);
  const winner = state.govStatus === 'ok' ? numericGov[0] : undefined;
  const nextGov = numericGov[1];
  const incidentRecords = state.govRecords.filter((record) => record.type === '2');
  const setDelta = (text: string, variant: 'good' | 'neutral' | 'warn' | 'bad' = 'neutral') => {
    deltaEl.textContent = text;
    deltaEl.className = `decision-delta is-${variant}`;
  };
  const setArrival = (minutes: number) => {
    const eta = fmtTime(new Date(Date.now() + minutes * 60_000));
    arrivalEl.innerHTML = `預計 <strong>${eta}</strong> 到達`;
  };
  const setIncident = (text: string) => {
    if (!incidentEl) return;
    incidentEl.textContent = text;
    incidentEl.hidden = !text;
  };

  hero.classList.remove('is-loading', 'is-error');
  setIncident('');
  if (emptyEl) emptyEl.hidden = true;

  if (winner) {
    const routeName = DEST_LABEL[winner.destId] || winner.destId;
    const traffic = COLOUR_MAP[winner.colourId] || { label: '路況未知', cls: 'status-gray' };
    sourceEl.textContent = '建議走廊 · 政府 N05';
    updatedEl.textContent = `更新 ${winner.captureDate ? winner.captureDate.slice(11, 16) : fmtTime()}`;
    routeEl.textContent = routeName;
    conditionEl.textContent = `${traffic.label} · N05 至沙田`;
    conditionEl.className = `decision-condition ${traffic.cls}`;
    minutesEl.textContent = String(winner.minutes);
    durationNoteEl.textContent = 'N05 路段';
    durationEl.setAttribute('aria-label', `N05 至沙田路段時間 ${winner.minutes} 分鐘，非全程時間`);
    arrivalEl.textContent = 'N05 至沙田路段 · 非全程時間';
    if (nextGov && nextGov.minutes > winner.minutes) {
      setDelta(`快 ${nextGov.minutes - winner.minutes} 分鐘`, 'good');
    } else {
      setDelta(numericGov.length > 1 ? '兩條路時間相若' : '政府即時數據', 'neutral');
    }
    const incidentText = incidentRecords
      .map((record) => {
        const label = DEST_LABEL[record.destId] || record.destId;
        const message = INCIDENT_MAP[record.data] || record.desc || '特別交通提示';
        return `${label}：${message}`;
      })
      .join('；');
    setIncident(incidentText);
    return;
  }

  const googleRoute = state.googleRoutes[state.selectedGoogleIdx] || state.googleRoutes[0];
  if (googleRoute) {
    sourceEl.textContent = state.direction === 'inbound' ? '回程預測 · Google' : 'Google 路況預測';
    updatedEl.textContent = `更新 ${fmtTime()}`;
    routeEl.textContent = googleRoute.summary || 'Google 建議路線';
    conditionEl.textContent = googleRoute.delayMin > 2 ? `較平時慢 ${googleRoute.delayMin} 分鐘` : 'Google 即時路況預測';
    conditionEl.className = `decision-condition ${googleRoute.delayMin > 2 ? 'status-yellow' : 'status-green'}`;
    minutesEl.textContent = String(googleRoute.minutes);
    durationNoteEl.textContent = '全程預測';
    durationEl.setAttribute('aria-label', `預計全程行車時間 ${googleRoute.minutes} 分鐘`);
    setArrival(googleRoute.minutes);
    setDelta(googleRoute.delayMin > 2 ? `慢 ${googleRoute.delayMin} 分鐘` : '路況接近正常', googleRoute.delayMin > 2 ? 'warn' : 'good');
    if (state.govStatus === 'error') hero.classList.add('is-error');
    return;
  }

  const noDataMessage = state.govStatus === 'error'
    ? '政府路況暫時無法讀取；可設定 Google Key 作預測備援。'
    : state.direction === 'inbound'
      ? '回程沒有政府 N05 感應器；設定 Google Key 取得預測。'
      : '路線時間暫時未可用；設定 Google Key 作預測備援。';
  sourceEl.textContent = state.govStatus === 'error' ? '即時資料暫不可用' : '等待路況數據';
  updatedEl.textContent = state.govStatus === 'error' ? '來源未連線' : '未設定地圖 Key';
  routeEl.textContent = '未取得可用路線';
  conditionEl.textContent = state.govStatus === 'error' ? '可以稍後重試' : '政府及地圖資料狀態';
  conditionEl.className = 'decision-condition status-gray';
  minutesEl.textContent = '--';
  durationNoteEl.textContent = '暫無全程預測';
  durationEl.setAttribute('aria-label', '暫無全程行車時間預測');
  arrivalEl.textContent = '設定 Google Key 後顯示預計到達時間';
  setDelta('等待連接', 'neutral');
  if (emptyEl) emptyEl.hidden = false;
  if (emptyMessageEl) emptyMessageEl.textContent = noDataMessage;
  if (state.govStatus === 'error') hero.classList.add('is-error');
}

function updateDeepLinks(): void {
  const { from, to } = getEndpoints();
  const googleUrl = `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lng}&destination=${to.lat},${to.lng}&travelmode=driving`;
  const gcjFrom = wgs84ToGcj02(from.lat, from.lng);
  const gcjTo = wgs84ToGcj02(to.lat, to.lng);
  const amapUrl =
    `https://uri.amap.com/navigation?from=${gcjFrom.lng.toFixed(6)},${gcjFrom.lat.toFixed(6)},${encodeURIComponent(from.name)}` +
    `&to=${gcjTo.lng.toFixed(6)},${gcjTo.lat.toFixed(6)},${encodeURIComponent(to.name)}` +
    `&mode=car&policy=0&src=hk-commute&coordinate=gaode&callnative=1`;

  (document.getElementById('btn-nav-google') as HTMLAnchorElement).href = googleUrl;
  (document.getElementById('btn-nav-amap') as HTMLAnchorElement).href = amapUrl;
  (document.getElementById('btn-amap-mid') as HTMLAnchorElement).href = amapUrl;
  document.getElementById('route-title')!.textContent = `${from.shortName} → ${to.shortName}`;
}

async function fetchGovN05(): Promise<void> {
  const govBody = document.getElementById('gov-body')!;
  const govTimeEl = document.getElementById('gov-capture-time')!;

  if (state.direction === 'inbound') {
    state.govRecords = [];
    state.govStatus = 'none';
    govTimeEl.textContent = '無對應';
    govBody.innerHTML = `<div class="gov-notice">回程（火炭 → 林村）沒有政府 N05 感應器；以下以 Google 預測或高德 App 為參考。</div>`;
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
      state.govRecords = [];
      state.govStatus = 'none';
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
    state.govRecords = records;
    state.govStatus = 'ok';

    const firstDate = records[0].captureDate;
    govTimeEl.textContent = firstDate ? `更新 ${firstDate.slice(11, 16)}` : '';

    const numericTimes = records
      .filter((r) => r.type === '1' && /^\d+$/.test(r.data))
      .map((r) => ({ destId: r.destId, min: parseInt(r.data, 10) }));

    let fastestId: string | null = null;
    let diffMin = 0;
    if (numericTimes.length === 2 && numericTimes[0].min !== numericTimes[1].min) {
      numericTimes.sort((a, b) => a.min - b.min);
      fastestId = numericTimes[0].destId;
      diffMin = numericTimes[1].min - numericTimes[0].min;
    }

    govBody.innerHTML = records
      .map((r) => {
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
      })
      .join('');
  } catch (err: any) {
    state.govRecords = [];
    state.govStatus = 'error';
    govTimeEl.textContent = '失敗';
    govBody.innerHTML = `<div class="gov-notice">讀取政府數據失敗：${escapeHtml(err?.message || err)}</div>`;
  }
}

function loadGoogleMapsScript(apiKey: string): Promise<void> {
  if (state.googleScriptLoadedForKey === apiKey && window.google?.maps) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    document.getElementById('gmaps-sdk')?.remove();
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

async function fetchGoogleRoutesViaRest(apiKey: string, from: PlacePoint, to: PlacePoint): Promise<ParsedRoute[]> {
  const resp = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask':
        'routes.duration,routes.staticDuration,routes.distanceMeters,routes.description,routes.routeLabels,routes.polyline.encodedPolyline',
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

  return (data.routes || []).map((r: any, i: number) => {
    const durSec = parseSecondsStr(r.duration) || 0;
    const staticSec = parseSecondsStr(r.staticDuration) || durSec;
    return {
      idx: i,
      summary: r.description || (i === 0 ? '建議路線' : `替代路線 ${i}`),
      minutes: Math.round(durSec / 60),
      delayMin: Math.round((durSec - staticSec) / 60),
      km: ((r.distanceMeters || 0) / 1000).toFixed(1),
      path: r.polyline?.encodedPolyline ? decodePolyline(r.polyline.encodedPolyline) : [],
    };
  });
}

function fetchGoogleRoutesViaJsDirections(from: PlacePoint, to: PlacePoint): Promise<ParsedRoute[]> {
  return new Promise((resolve, reject) => {
    const gmaps = window.google.maps;
    const svc = new gmaps.DirectionsService();
    svc.route(
      {
        origin: { lat: from.lat, lng: from.lng },
        destination: { lat: to.lat, lng: to.lng },
        travelMode: gmaps.TravelMode.DRIVING,
        provideRouteAlternatives: true,
        drivingOptions: {
          departureTime: new Date(),
          trafficModel: gmaps.TrafficModel.BEST_GUESS,
        },
      },
      (res: any, status: string) => {
        if (status !== 'OK' || !res?.routes?.length) {
          return reject(new Error(`DirectionsService: ${status}`));
        }
        const routes: ParsedRoute[] = res.routes.map((r: any, i: number) => {
          const leg = r.legs[0];
          const durSec = leg.duration_in_traffic?.value || leg.duration?.value || 0;
          const staticSec = leg.duration?.value || durSec;
          return {
            idx: i,
            summary: r.summary || (i === 0 ? '建議路線' : `替代路線 ${i}`),
            minutes: Math.round(durSec / 60),
            delayMin: Math.round((durSec - staticSec) / 60),
            km: ((leg.distance?.value || 0) / 1000).toFixed(1),
            path: r.overview_path.map((p: any) => ({ lat: p.lat(), lng: p.lng() })),
          };
        });
        resolve(routes);
      }
    );
  });
}

function renderGoogleRoutes(): void {
  const body = document.getElementById('google-body')!;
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

  body.querySelectorAll<HTMLElement>('[data-google-route-idx]').forEach((el) => {
    el.addEventListener('click', () => {
      state.selectedGoogleIdx = parseInt(el.dataset.googleRouteIdx || '0', 10);
      renderGoogleRoutes();
      renderDecisionSummary();
      drawGoogleMapRoutes();
    });
  });
}

function drawGoogleMapRoutes(): void {
  if (!state.googleMap || !window.google?.maps) return;
  const gmaps = window.google.maps;
  const { from, to } = getEndpoints();

  state.googlePolylines.forEach((p) => p.setMap(null));
  state.googlePolylines = [];
  state.googleMarkers.forEach((m) => m.setMap(null));
  state.googleMarkers = [];

  const bounds = new gmaps.LatLngBounds();

  state.googleRoutes.forEach((r, idx) => {
    if (!r.path.length || idx === state.selectedGoogleIdx) return;
    const line = new gmaps.Polyline({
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
    const mainLine = new gmaps.Polyline({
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
    new gmaps.Marker({ position: { lat: from.lat, lng: from.lng }, map: state.googleMap, label: '起' }),
    new gmaps.Marker({ position: { lat: to.lat, lng: to.lng }, map: state.googleMap, label: '終' })
  );

  state.googleMap.fitBounds(bounds, 36);
}

async function refreshGoogle(): Promise<void> {
  const badge = document.getElementById('google-status-badge')!;
  const body = document.getElementById('google-body')!;
  const placeholder = document.getElementById('google-map-placeholder') as HTMLElement;
  const key = state.keys.googleKey?.trim();
  state.googleRoutes = [];
  state.selectedGoogleIdx = 0;

  if (!key) {
    badge.textContent = '未設 Key';
    placeholder.hidden = false;
    body.innerHTML = `<div class="empty-state"><p>尚未設定 Google Maps API Key。</p><button type="button" class="btn-inline" data-open-settings>填入 Key 即時顯示</button></div>`;
    bindSettingsTriggers(body);
    return;
  }

  badge.textContent = '更新中…';
  const { from, to } = getEndpoints();

  try {
    await loadGoogleMapsScript(key);
    placeholder.hidden = true;
    if (!state.googleMap) {
      state.googleMap = new window.google.maps.Map(document.getElementById('google-map-canvas'), {
        center: { lat: (from.lat + to.lat) / 2, lng: (from.lng + to.lng) / 2 },
        zoom: 12,
        disableDefaultUI: true,
        zoomControl: true,
        gestureHandling: 'greedy',
      });
      state.googleTrafficLayer = new window.google.maps.TrafficLayer();
      state.googleTrafficLayer.setMap(state.googleMap);
    }
  } catch {
    placeholder.hidden = false;
  }

  try {
    let routes: ParsedRoute[];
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
  } catch (err: any) {
    badge.textContent = '異常';
    body.innerHTML = `<div class="empty-state"><p>Google API 錯誤：${escapeHtml(err?.message || err)}</p><button type="button" class="btn-inline" data-open-settings>檢查 Key</button></div>`;
    bindSettingsTriggers(body);
  }
}

function loadAmapScript(jsKey: string, jsSecret: string): Promise<void> {
  if (state.amapScriptLoadedForKey === jsKey && window.AMap) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (jsSecret) {
      window._AMapSecurityConfig = { securityJsCode: jsSecret };
    }
    document.getElementById('amap-sdk')?.remove();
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

function extractAmapPath(steps: any[]): [number, number][] {
  const pts: [number, number][] = [];
  for (const st of steps || []) {
    if (!st.polyline) continue;
    for (const pair of String(st.polyline).split(';')) {
      const [lngStr, latStr] = pair.split(',');
      const lng = parseFloat(lngStr);
      const lat = parseFloat(latStr);
      if (!Number.isNaN(lng) && !Number.isNaN(lat)) pts.push([lng, lat]);
    }
  }
  return pts;
}

async function refreshAmap(): Promise<void> {
  const badge = document.getElementById('amap-status-badge')!;
  const body = document.getElementById('amap-body')!;
  const placeholder = document.getElementById('amap-map-placeholder') as HTMLElement;
  const webKey = state.keys.amapWebKey?.trim();
  const jsKey = state.keys.amapJsKey?.trim();
  const jsSecret = state.keys.amapJsSecret?.trim();
  const { from, to } = getEndpoints();
  const gcjFrom = wgs84ToGcj02(from.lat, from.lng);
  const gcjTo = wgs84ToGcj02(to.lat, to.lng);

  let amapPathsForMap: any[] = [];

  if (!webKey) {
    badge.textContent = '跳轉模式';
    const amapAppUrl = (document.getElementById('btn-nav-amap') as HTMLAnchorElement).href;
    body.innerHTML = `<div class="empty-state"><p>使用高德 App 跳轉模式（免境外配額）。</p><a class="btn-inline" style="text-decoration:none" href="${escapeHtml(amapAppUrl)}" target="_blank" rel="noopener">打開高德 App</a></div>`;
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
        .map((p: any, i: number) => {
          const min = Math.round(parseInt(p.duration, 10) / 60);
          const km = (parseInt(p.distance, 10) / 1000).toFixed(1);
          const lights = p.traffic_lights ? ` · ${p.traffic_lights} 個燈位` : '';
          const roadNames = Array.from(
            new Set((p.steps || []).map((s: any) => s.road).filter(Boolean))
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
    } catch (err: any) {
      const msg = String(err?.message || err);
      if (msg.includes('USER_ABROAD_DAILY_QUERY_OVER_LIMIT')) {
        badge.textContent = '香港配額受限';
        const amapAppUrl = (document.getElementById('btn-nav-amap') as HTMLAnchorElement).href;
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
      state.amapMap = new window.AMap.Map('amap-map-canvas', {
        center: [gcjFrom.lng, gcjFrom.lat],
        zoom: 12,
      });
      state.amapTrafficLayer = new window.AMap.TileLayer.Traffic({ zIndex: 10 });
      state.amapMap.add(state.amapTrafficLayer);
    }
    state.amapPolylines.forEach((p) => state.amapMap.remove(p));
    state.amapPolylines = [];
    state.amapMarkers.forEach((m) => state.amapMap.remove(m));
    state.amapMarkers = [];

    amapPathsForMap.slice(0, 2).forEach((p, idx) => {
      const pts = extractAmapPath(p.steps);
      if (!pts.length) return;
      const line = new window.AMap.Polyline({
        path: pts,
        strokeColor: idx === 0 ? '#1677ff' : '#8e8e93',
        strokeWeight: idx === 0 ? 6 : 4,
        strokeOpacity: idx === 0 ? 0.92 : 0.65,
        zIndex: idx === 0 ? 50 : 20,
      });
      state.amapMap.add(line);
      state.amapPolylines.push(line);
    });

    const m1 = new window.AMap.Marker({ position: [gcjFrom.lng, gcjFrom.lat], title: from.name });
    const m2 = new window.AMap.Marker({ position: [gcjTo.lng, gcjTo.lat], title: to.name });
    state.amapMap.add([m1, m2]);
    state.amapMarkers.push(m1, m2);
    state.amapMap.setFitView(null, false, [40, 40, 40, 40]);
  } catch {
    placeholder.hidden = false;
  }
}

async function refreshAll(): Promise<void> {
  const dot = document.getElementById('global-status-dot')!;
  dot.className = 'badge-live loading';
  updateDeepLinks();

  await Promise.allSettled([fetchGovN05(), refreshGoogle(), refreshAmap()]);
  renderDecisionSummary();

  dot.className = 'badge-live';
  document.getElementById('last-updated')!.textContent = `已刷新 ${fmtTime()}`;
}

function openSettings(): void {
  (document.getElementById('input-google-key') as HTMLInputElement).value = state.keys.googleKey || '';
  (document.getElementById('input-amap-web-key') as HTMLInputElement).value = state.keys.amapWebKey || '';
  (document.getElementById('input-amap-js-key') as HTMLInputElement).value = state.keys.amapJsKey || '';
  (document.getElementById('input-amap-js-secret') as HTMLInputElement).value = state.keys.amapJsSecret || '';
  (document.getElementById('settings-modal') as HTMLElement).hidden = false;
}

function closeSettings(): void {
  (document.getElementById('settings-modal') as HTMLElement).hidden = true;
}

function bindSettingsTriggers(root: ParentNode = document): void {
  root.querySelectorAll('[data-open-settings]').forEach((btn) => {
    btn.addEventListener('click', openSettings);
  });
}

export function initCommuteBoard(): void {
  importKeysFromHashIfPresent();
  bindSettingsTriggers();

  document.getElementById('btn-refresh')?.addEventListener('click', refreshAll);
  document.getElementById('btn-settings')?.addEventListener('click', openSettings);
  document.getElementById('btn-close-settings')?.addEventListener('click', closeSettings);
  document.getElementById('settings-modal')?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement)?.id === 'settings-modal') closeSettings();
  });

  document.getElementById('settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    saveKeys({
      googleKey: (document.getElementById('input-google-key') as HTMLInputElement).value.trim(),
      amapWebKey: (document.getElementById('input-amap-web-key') as HTMLInputElement).value.trim(),
      amapJsKey: (document.getElementById('input-amap-js-key') as HTMLInputElement).value.trim(),
      amapJsSecret: (document.getElementById('input-amap-js-secret') as HTMLInputElement).value.trim(),
    });
    closeSettings();
    refreshAll();
  });

  document.getElementById('btn-clear-keys')?.addEventListener('click', () => {
    saveKeys({ googleKey: '', amapWebKey: '', amapJsKey: '', amapJsSecret: '' });
    state.googleRoutes = [];
    closeSettings();
    refreshAll();
  });

  document.querySelectorAll<HTMLButtonElement>('.dir-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = btn.dataset.dir as 'outbound' | 'inbound';
      if (!dir || dir === state.direction) return;
      state.direction = dir;
      document.querySelectorAll('.dir-pill').forEach((b) => b.classList.toggle('active', b === btn));
      refreshAll();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('.map-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.mapTab as 'google' | 'amap';
      if (!target) return;
      state.activeMapTab = target;
      document.querySelectorAll('.map-tab').forEach((t) => t.classList.toggle('active', t === tab));
      document.getElementById('map-pane-google')?.classList.toggle('active', target === 'google');
      document.getElementById('map-pane-amap')?.classList.toggle('active', target === 'amap');
      if (target === 'google' && state.googleMap && window.google?.maps) {
        window.google.maps.event.trigger(state.googleMap, 'resize');
        drawGoogleMapRoutes();
      }
      if (target === 'amap' && state.amapMap) {
        state.amapMap.resize();
      }
    });
  });

  refreshAll();
}
