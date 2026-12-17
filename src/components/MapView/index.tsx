import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { DayStatusType } from '../../lib/dayCheck';
import { buildMapLayers, onlyDay, type MapMarker } from '../../lib/mapLayers';
import { HALF_RATIO } from '../../lib/sheet';
import { usePlaceStore } from '../../store/usePlaceStore';
import { dayName } from '../../lib/dayLabel';
import type { Itinerary, Place } from '../../types';
import styles from './style.module.scss';

interface MapViewProps {
  places: Place[];
  lodging: Place | null;
  itinerary: Itinerary | null;
  /** 이날의 동선만 보여 준다. null이면 전체 */
  focusDay: number | null;
  /** 문제가 있는 날 */
  statuses: Partial<Record<number, DayStatusType>>;
}

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const SINGLE_PLACE_ZOOM = 15;
const MAX_FIT_ZOOM = 16;
/** 넓은 화면의 일정 판 너비 (_tokens.scss의 $panel-width) */
const PANEL_PX = 440;
const MOBILE_QUERY = '(max-width: 768px)';

/** 일정 판(좁은 화면은 아래 시트)에 마커가 가리지 않게 남기는 여백 */
function fitPadding(map: L.Map): L.FitBoundsOptions {
  if (window.matchMedia(MOBILE_QUERY).matches) {
    return {
      paddingTopLeft: [32, 48],
      paddingBottomRight: [32, Math.round(map.getSize().y * HALF_RATIO) + 16],
      maxZoom: MAX_FIT_ZOOM,
    };
  }
  return { paddingTopLeft: [PANEL_PX + 64, 48], paddingBottomRight: [64, 48], maxZoom: MAX_FIT_ZOOM };
}

/** 장소 이름은 외부(OSM) 데이터라 HTML 문자열로 넣지 않고 DOM으로 만든다 */
function createPopup(marker: MapMarker): HTMLElement {
  const root = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = marker.name;
  const meta = document.createElement('div');
  meta.textContent =
    marker.kind === 'airport'
      ? '공항'
      : marker.kind === 'lodging'
      ? '숙소'
      : [marker.day !== null ? `${dayName(marker.day)} · ${marker.order}번째` : null, marker.category]
          .filter(Boolean)
          .join(' · ');
  root.append(name, meta);
  return root;
}

function createIcon(marker: MapMarker): L.DivIcon {
  const isLodging = marker.kind === 'lodging';
  const el = document.createElement('span');
  el.className = clsx(styles.marker, { [styles.lodgingMarker]: isLodging });
  el.style.setProperty('--marker-color', marker.color);
  const numbered = marker.order !== null;
  el.textContent = marker.kind === 'airport' ? '✈' : isLodging ? '숙' : numbered ? `${marker.day}-${marker.order}` : '';
  const size = isLodging ? 30 : 26;
  const width = numbered ? 36 : size;
  return L.divIcon({
    className: styles.markerWrap,
    html: el,
    iconSize: [width, size],
    iconAnchor: [width / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

export function MapView({ places, lodging, itinerary, focusDay, statuses }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);
  // 숨겨졌다가(모바일 탭) 다시 보일 때마다 늘려서 지도를 다시 맞춘다
  const [shownCount, setShownCount] = useState(0);
  const travelMode = usePlaceStore((s) => s.travelMode);

  const routePaths = travelMode === 'transit' ? undefined : itinerary?.routePaths?.[travelMode];
  const layers = useMemo(
    () => buildMapLayers(places, itinerary, routePaths, lodging, statuses),
    [places, itinerary, routePaths, lodging, statuses],
  );
  const hasRoadLines = layers.lines.some((line) => line.followsRoad);
  const hasAirport = layers.markers.some((marker) => marker.kind === 'airport');
  useEffect(function createMap() {
    if (!containerRef.current) return;
    // 화면 전체가 지도라 휠로 확대해도 페이지 스크롤을 뺏지 않는다. 버튼과 저작권 표시는 시트에 가리지 않게 위에 둔다
    const map = L.map(containerRef.current, { zoomControl: false, attributionControl: false });
    L.control.attribution({ position: 'topright' }).addTo(map);
    L.control.zoom({ position: 'topright' }).addTo(map);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION, className: styles.tiles }).addTo(map);
    groupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    let visible = containerRef.current.clientWidth > 0;
    const observer = new ResizeObserver(([entry]) => {
      const nowVisible = entry.contentRect.width > 0;
      if (nowVisible) map.invalidateSize();
      if (nowVisible && !visible) setShownCount((n) => n + 1);
      visible = nowVisible;
    });
    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      groupRef.current = null;
    };
  }, []);

  useEffect(
    function drawLayers() {
      const map = mapRef.current;
      const group = groupRef.current;
      if (!map || !group) return;

      group.clearLayers();
      const shown = onlyDay(layers, focusDay);

      // 다른 날은 지우지 않고 흐리게 남겨 전체 흐름이 보이게 한다
      const focusedDays = new Set(shown.lines.map((line) => line.day));
      const focusedIds = new Set(shown.markers.map((marker) => marker.id));

      layers.lines.forEach((line) => {
        const path = L.polyline(line.points, {
          weight: line.followsRoad ? 5 : 3,
          opacity: focusedDays.has(line.day) ? 0.85 : 0.25,
          // 도로 경로가 아닌 직선은 점선으로 구분
          dashArray: line.followsRoad ? undefined : '6 8',
        });
        // 색이 CSS 변수라 style로 준다(테마를 바꾸면 따라 바뀐다). 선 요소는 지도에 올라간 뒤에 생긴다
        path.on('add', () => {
          const element = path.getElement() as SVGElement | undefined;
          if (element) element.style.stroke = line.color;
        });
        path.addTo(group);
      });

      layers.markers.forEach((marker) => {
        const focused = focusedIds.has(marker.id);
        L.marker([marker.lat, marker.lng], {
          icon: createIcon(marker),
          title: marker.name,
          zIndexOffset: marker.kind === 'lodging' ? 1000 : focused ? 500 : 0,
          opacity: focused ? 1 : 0.35,
        })
          .bindPopup(createPopup(marker))
          .addTo(group);
      });

      const points = shown.markers.map((m) => L.latLng(m.lat, m.lng));
      if (points.length === 0) return;
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { ...fitPadding(map), ...(points.length === 1 && { maxZoom: SINGLE_PLACE_ZOOM }) });
    },
    [layers, focusDay, shownCount],
  );

  return (
    <>
      <div ref={containerRef} className={styles.map} />
      <p className={styles.note}>
        {focusDay !== null && `${dayName(focusDay)} 동선을 진하게 보여 줘요. `}
        {!itinerary
          ? '일정을 추천받으면 일차와 방문 순서로 표시돼요.'
          : hasRoadLines
            ? `숫자는 일차-방문 순서, 실선은 ${travelMode === 'driving' ? '차량' : '도보'} 도로 경로예요.${travelMode === 'walking' && hasAirport ? ' 공항 구간은 차량 경로예요.' : ''}`
            : '숫자는 일차-방문 순서, 점선은 순서대로 이은 직선이에요.'}
      </p>
    </>
  );
}
