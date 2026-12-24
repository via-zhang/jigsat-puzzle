import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { Theme } from '../services/placeAccent';
import { GeoLocation } from '../types';

/** Sentinel-2 does not image the poles, and the crop box degenerates there. */
const MAX_LATITUDE = 80;

/** Esri Gray Canvas: a plain base map plus a separate layer of borders and names. The host is allowed in vite.config.ts. */
const TILE_URL = 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_{style}_{layer}/MapServer/tile/{z}/{y}/{x}';
const TILE_STYLES: Record<Theme, string> = { dark: 'Dark_Gray', light: 'Light_Gray' };
const ATTRIBUTION = 'Esri, HERE, Garmin, &copy; OpenStreetMap contributors, and the GIS user community';

const TILE_SIZE = 256;
const WORLD: L.LatLngBoundsLiteral = [[-85, -180], [85, 180]];

const pinIcon = L.divIcon({ className: 'map-pin', iconSize: [16, 16], iconAnchor: [8, 8] });

/** Lowest whole zoom level at which the world covers the container, so no blank edges show. */
const getCoverZoom = ({ clientWidth, clientHeight }: HTMLElement): number =>
  Math.max(1, Math.ceil(Math.log2(Math.max(clientWidth, clientHeight) / TILE_SIZE)));

const createTiles = (theme: Theme) =>
  L.layerGroup(['Base', 'Reference'].map((layer) =>
    L.tileLayer(TILE_URL, { style: TILE_STYLES[theme], layer, attribution: ATTRIBUTION, noWrap: true } as L.TileLayerOptions)
  ));

interface MapPickerProps {
  theme: Theme;
  selected: GeoLocation | null;
  onLocationSelect: (lat: number, lng: number) => void;
}

export const MapPicker: React.FC<MapPickerProps> = ({ theme, selected, onLocationSelect }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  // The map is created once, so its click handler reads the latest callback from here.
  const onSelectRef = useRef(onLocationSelect);
  onSelectRef.current = onLocationSelect;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const coverZoom = getCoverZoom(container);
    const map = L.map(container, {
      minZoom: coverZoom,
      maxZoom: 12,
      maxBounds: WORLD,
      maxBoundsViscosity: 1,
      zoomControl: false,
    }).setView([25, 0], coverZoom);
    map.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'topright' }).addTo(map);
    map.on('click', ({ latlng }) => {
      const lat = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latlng.lat));
      onSelectRef.current(lat, latlng.wrap().lng);
    });
    mapRef.current = map;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      map.setMinZoom(getCoverZoom(container));
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    const tiles = createTiles(theme).addTo(mapRef.current);
    return () => { tiles.remove(); };
  }, [theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    const position: L.LatLngTuple = [selected.lat, selected.lng];
    const pin = L.marker(position, { icon: pinIcon, keyboard: false, interactive: false }).addTo(map);
    if (!map.getBounds().contains(position)) map.panTo(position);
    return () => { pin.remove(); };
  }, [selected]);

  return <div ref={containerRef} aria-label="World map" className="relative z-0 h-[55vh] max-h-[520px] min-h-[300px] w-full" />;
};

/** Typed alternative to clicking the map, for keyboard and screen reader users. */
export const CoordinateForm: React.FC<Pick<MapPickerProps, 'onLocationSelect'>> = ({ onLocationSelect }) => {
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLocationSelect(Number(lat), Number(lng));
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-2">
      <label className="text-sm text-muted">
        Latitude
        <input className="field figures mt-1" type="number" step="any" min={-MAX_LATITUDE} max={MAX_LATITUDE} required value={lat} onChange={(e) => setLat(e.target.value)} />
      </label>
      <label className="text-sm text-muted">
        Longitude
        <input className="field figures mt-1" type="number" step="any" min={-179} max={179} required value={lng} onChange={(e) => setLng(e.target.value)} />
      </label>
      <button type="submit" className="btn col-span-2">Go to coordinates</button>
    </form>
  );
};
