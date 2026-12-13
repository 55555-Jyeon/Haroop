import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { buildMapLayers, type MapMarker } from '../../lib/mapLayers';
import { HALF_RATIO } from '../../lib/sheet';
import { usePlaceStore } from '../../store/usePlaceStore';
import type { Itinerary, Place } from '../../types';
import styles from './style.module.scss';

interface MapViewProps {
  places: Place[];
  lodging: Place | null;
  itinerary: Itinerary | null;
  /** 강조해서 볼 날. null이면 전체 */
  focusDay: number | null;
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
      : [marker.day !== null ? `Day ${marker.day} · ${marker.order}번째` : null, marker.category]
          .filter(Boolean)
          .join(' · ');
  root.append(name, meta);
  return root;
}

function createIcon(marker: MapMarker, dimmed: boolean): L.DivIcon {
  const isLodging = marker.kind === 'lodging';
  const el = document.createElement('span');
  el.className = clsx(styles.marker, { [styles.lodgingMarker]: isLodging, [styles.dimmed]: dimmed });
  el.style.setProperty('--marker-color', marker.color);
  el.textContent = marker.kind === 'airport' ? '✈' : isLodging ? '숙' : marker.order !== null ? String(marker.order) : '';
  const size = isLodging ? 30 : 26;
  return L.divIcon({
    className: styles.markerWrap,
    html: el,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

export function MapView({ places, lodging, itinerary, focusDay }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);
  // 숨겨졌다가(모바일 탭) 다시 보일 때마다 늘려서 지도를 다시 맞춘다
  const [shownCount, setShownCount] = useState(0);
  const travelMode = usePlaceStore((s) => s.travelMode);

  const routePaths = travelMode === 'transit' ? undefined : itinerary?.routePaths?.[travelMode];
  const layers = useMemo(
    () => buildMapLayers(places, itinerary, routePaths, lodging),
    [places, itinerary, routePaths, lodging],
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
      const isDimmed = (day: number | null, kind: MapMarker['kind'] = 'place') =>
        kind === 'place' && focusDay !== null && day !== focusDay;

      layers.lines.forEach((line) => {
        const path = L.polyline(line.points, {
          weight: line.followsRoad ? 5 : 3,
          opacity: isDimmed(line.day) ? 0.15 : 0.85,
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
        const dimmed = isDimmed(marker.day, marker.kind);
        L.marker([marker.lat, marker.lng], {
          icon: createIcon(marker, dimmed),
          title: marker.name,
          zIndexOffset: dimmed ? -1000 : marker.kind === 'lodging' ? 1000 : 0,
        })
          .bindPopup(createPopup(marker))
          .addTo(group);
      });

      const focused =
        focusDay === null
          ? layers.markers
          : layers.markers.filter((m) => m.day === focusDay || m.kind === 'lodging');
      const points = focused.map((m) => L.latLng(m.lat, m.lng));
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
        {!itinerary
          ? '일정을 추천받으면 일자별 색과 방문 순서로 표시돼요.'
          : hasRoadLines
            ? `숫자는 그날 방문 순서, 실선은 ${travelMode === 'driving' ? '차량' : '도보'} 도로 경로예요.${travelMode === 'walking' && hasAirport ? ' 공항 구간은 차량 경로예요.' : ''}`
            : '숫자는 그날 방문 순서, 점선은 순서대로 이은 직선이에요.'}
      </p>
    </>
  );
}
