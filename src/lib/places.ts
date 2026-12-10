export interface PlacePoint {
  name: string;
  shortName: string;
  lat: number;
  lng: number;
}

export const PLACES: { origin: PlacePoint; destination: PlacePoint } = {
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

export const GOV_XML_URL = 'https://resource.data.one.gov.hk/td/jss/Journeytimev2.xml';
export const STORAGE_KEY = 'hk_commute_keys_v1';

export const DEST_LABEL: Record<string, string> = {
  TLH: '吐露港公路',
  TPR: '大埔公路',
};

export const COLOUR_MAP: Record<string, { label: string; cls: string }> = {
  '1': { label: '擠塞', cls: 'status-red' },
  '2': { label: '繁忙', cls: 'status-yellow' },
  '3': { label: '暢順', cls: 'status-green' },
};

export const INCIDENT_MAP: Record<string, string> = {
  '1': '交通擠塞',
  '2': '隧道交通擠塞',
  '3': '隧道封閉',
  '4': '暫無顯示',
};
