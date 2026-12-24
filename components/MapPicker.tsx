import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { GeoLocation } from '../types';

/** Sentinel-2 does not image the poles, and the crop box degenerates there. */
const MAX_LATITUDE = 80;

const pinIcon = L.divIcon({ className: 'map-pin', iconSize: [18, 18], iconAnchor: [9, 9] });

interface MapPickerProps {
  selected: GeoLocation | null;
  onLocationSelect: (lat: number, lng: number) => void;
}

export const MapPicker: React.FC<MapPickerProps> = ({ selected, onLocationSelect }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  // The map is created once, so its click handler reads the latest callback from here.
  const onSelectRef = useRef(onLocationSelect);
  onSelectRef.current = onLocationSelect;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const map = L.map(container, { minZoom: 1 }).setView([15, 0], 1);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      noWrap: true,
      maxZoom: 19,
      bounds: [[-90, -180], [90, 180]],
    }).addTo(map);
    map.on('click', ({ latlng }) => {
      const lat = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latlng.lat));
      onSelectRef.current(lat, latlng.wrap().lng);
    });
    mapRef.current = map;

    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);
    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    const position: L.LatLngTuple = [selected.lat, selected.lng];
    if (markerRef.current) markerRef.current.setLatLng(position);
    else markerRef.current = L.marker(position, { icon: pinIcon, keyboard: false, interactive: false }).addTo(map);
    if (!map.getBounds().contains(position)) map.panTo(position);
  }, [selected]);

  return <div ref={containerRef} aria-label="World map" className="relative z-0 h-[55vh] max-h-[520px] min-h-[300px] w-full" />;
};

/** Typed alternative to clicking the map, for keyboard and screen reader users. */
export const CoordinateForm: React.FC<Omit<MapPickerProps, 'selected'>> = ({ onLocationSelect }) => {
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
