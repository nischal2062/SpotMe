import React, { useEffect, useRef, useState } from 'react';
import { CAMPUS_CENTER, LANDMARKS, MeetupSpot, Point, project, TILE_SIZE } from './campusGeography';
import type { MeetupMapSurfaceProps } from './MeetupMapSurface';
import './meetupMap.web.css';

const TILE_URL = process.env.EXPO_PUBLIC_CAMPUS_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const MIN_ZOOM = 14;
const MAX_ZOOM = 19;
const campusCenterAtZero = project(CAMPUS_CENTER, 0);
const landmarkPoints = Object.values(LANDMARKS).map(location => project(location, 0));
const landmarkWidth = 2 * Math.max(...landmarkPoints.map(point => Math.abs(point.x - campusCenterAtZero.x)));
const landmarkHeight = 2 * Math.max(...landmarkPoints.map(point => Math.abs(point.y - campusCenterAtZero.y)));

export default function MeetupMapSurface({ height, width, focus, markers }: MeetupMapSurfaceProps) {
  const [zoomChoice, setZoom] = useState<number>();
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [centerSpot, setCenterSpot] = useState<MeetupSpot | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; from: Point } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const fitZoom = Math.max(MIN_ZOOM, Math.min(17,
    Math.log2(Math.max(width - 90, 1) / landmarkWidth),
    Math.log2(Math.max(height - 105, 1) / landmarkHeight)));
  const zoom = zoomChoice ?? fitZoom;
  const sourceZoom = Math.floor(zoom);
  const scale = 2 ** (zoom - sourceZoom);
  const tileSize = TILE_SIZE * scale;
  const center = project(centerSpot ? LANDMARKS[centerSpot] : CAMPUS_CENTER, zoom);
  const left = center.x + offset.x - width / 2;
  const top = center.y + offset.y - height / 2;
  useEffect(() => {
    if (!focus) return;
    setCenterSpot(focus.spot);
    setOffset({ x: 0, y: 0 });
  }, [focus]);

  function pan(next: Point) {
    const cap = tileSize * 2;
    setOffset({ x: Math.max(-cap, Math.min(cap, next.x)), y: Math.max(-cap, Math.min(cap, next.y)) });
  }
  function changeZoom(delta: number) {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom + delta));
    const ratio = 2 ** (next - zoom);
    setOffset({ x: offset.x * ratio, y: offset.y * ratio });
    setZoom(next);
  }
  function stopDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }
  const tiles: { x: number; y: number }[] = [];
  if (width > 0) {
    for (let y = Math.floor(top / tileSize); y <= Math.floor((top + height - 1) / tileSize); y++) {
      for (let x = Math.floor(left / tileSize); x <= Math.floor((left + width - 1) / tileSize); x++) tiles.push({ x, y });
    }
  }

  return <div className={`meetup-map${dragging ? ' meetup-map--dragging' : ''}`} style={{ height }} tabIndex={0}
    aria-label="Hattiesburg meetup map. Drag or use the arrow keys to pan. Use the zoom buttons to change scale."
    role="region"
    onPointerDown={event => {
      suppressClick.current = false;
      if (!event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest('button, a, [role="button"]')) return;
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: offset };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      const start = drag.current;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      if (!suppressClick.current && Math.hypot(dx, dy) < 4) return;
      suppressClick.current = true;
      setDragging(true);
      pan({ x: start.from.x - dx, y: start.from.y - dy });
    }}
    onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}
    onClickCapture={event => {
      if (suppressClick.current && event.detail) { event.preventDefault(); event.stopPropagation(); }
      suppressClick.current = false;
    }}
    onKeyDown={event => {
      if (event.target !== event.currentTarget) return;
      const directions: Record<string, Point> = {
        ArrowUp: { x: 0, y: -70 }, ArrowDown: { x: 0, y: 70 },
        ArrowLeft: { x: -70, y: 0 }, ArrowRight: { x: 70, y: 0 },
      };
      const step = directions[event.key];
      if (step) { event.preventDefault(); pan({ x: offset.x + step.x, y: offset.y + step.y }); }
    }}>
    {tiles.map(({ x, y }) => <img aria-hidden="true" alt="" draggable={false} className="meetup-map-tile" key={`${sourceZoom}/${x}/${y}`}
      src={TILE_URL.replace('{z}', String(sourceZoom)).replace('{x}', String(x)).replace('{y}', String(y))}
      style={{ left: x * tileSize - left, top: y * tileSize - top, width: tileSize + .5, height: tileSize + .5 }} />)}
    {width > 0 && markers(spot => {
      const point = project(LANDMARKS[spot], zoom);
      return { x: point.x - left, y: point.y - top };
    })}
    <div className="meetup-map-tools">
      <button type="button" aria-label="Zoom in" disabled={zoom >= MAX_ZOOM} onClick={() => changeZoom(1)}>+</button>
      <button type="button" aria-label="Zoom out" disabled={zoom <= MIN_ZOOM} onClick={() => changeZoom(-1)}>−</button>
      <button type="button" aria-label="Reset map view" onClick={() => { setZoom(undefined); setCenterSpot(null); setOffset({ x: 0, y: 0 }); }}>⌖</button>
    </div>
    <a className="meetup-map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
      © OpenStreetMap contributors
    </a>
  </div>;
}
