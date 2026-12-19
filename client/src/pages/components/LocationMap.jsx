import React, { useState, useEffect, useRef } from 'react';
import { SHOP } from '../../services/api';

export function LocationMap({ lat, lng, setLatLng, onPinMoved }) {
  const mapRef = useRef(null); const markerRef = useRef(null); const leafletRef = useRef(null);
  const wrapRef = useRef(null);
  const [active, setActive] = useState(false);
  const activeRef = useRef(false);
  const callbacksRef = useRef({ setLatLng, onPinMoved });
  callbacksRef.current = { setLatLng, onPinMoved };

  // Locked by default so a finger starting on the map scrolls the PAGE,
  // not the map. Tap the map to unlock (move pin / zoom), Done or tap
  // outside locks it again.
  function applyLock(map, marker, on) {
    const method = on ? 'enable' : 'disable';
    if (map.dragging) map.dragging[method]();
    if (map.scrollWheelZoom) map.scrollWheelZoom[method]();
    if (map.touchZoom) map.touchZoom[method]();
    if (map.doubleClickZoom) map.doubleClickZoom[method]();
    if (map.boxZoom) map.boxZoom[method]();
    if (map.keyboard) map.keyboard[method]();
    if (marker && marker.dragging) marker.dragging[method]();
  }
  function setMapActive(on) {
    activeRef.current = on; setActive(on);
    const map = mapRef.current?._map;
    if (map) applyLock(map, markerRef.current, on);
  }

  useEffect(() => {
    let cancelled = false;
    import('leaflet').then((L) => {
      if (cancelled || !mapRef.current || leafletRef.current) return;
      leafletRef.current = L;
      const map = L.map(mapRef.current, {
        dragging: false, scrollWheelZoom: false, touchZoom: false,
        doubleClickZoom: false, boxZoom: false, keyboard: false, zoomControl: false
      }).setView([lat || SHOP.lat, lng || SHOP.lng], 15);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map);
      const marker = L.marker([lat || SHOP.lat, lng || SHOP.lng], { draggable: false }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        callbacksRef.current.setLatLng(p.lat, p.lng);
        if (callbacksRef.current.onPinMoved) callbacksRef.current.onPinMoved(p.lat, p.lng);
      });
      map.on('click', (e) => {
        if (!activeRef.current) return; // first tap only unlocks, pin stays
        marker.setLatLng(e.latlng);
        callbacksRef.current.setLatLng(e.latlng.lat, e.latlng.lng);
        if (callbacksRef.current.onPinMoved) callbacksRef.current.onPinMoved(e.latlng.lat, e.latlng.lng);
      });
      markerRef.current = marker; mapRef.current._map = map;
      applyLock(map, marker, activeRef.current);
    }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (markerRef.current && lat && lng) {
      markerRef.current.setLatLng([lat, lng]);
      if (mapRef.current?._map) mapRef.current._map.setView([lat, lng], 16);
    }
  }, [lat, lng]);
  useEffect(() => {
    if (!active) return undefined;
    const onOutside = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setMapActive(false); };
    document.addEventListener('pointerdown', onOutside);
    return () => document.removeEventListener('pointerdown', onOutside);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  return (
    <div ref={wrapRef} className={`map-wrap${active ? ' map-active' : ' map-locked'}`}>
      <div ref={mapRef} className="map-box" aria-label="Delivery location map. Tap the map to move the pin to your building." />
      {!active && (
        <button type="button" className="map-lock-overlay" onClick={() => setMapActive(true)} aria-label="Tap map to move pin">
          <span className="map-hint">📍 Tap map to move pin</span>
        </button>
      )}
      {active && (
        <>
          <span className="map-hint map-hint-active">Map active — drag pin or tap place</span>
          <button type="button" className="map-done-btn" onClick={() => setMapActive(false)}>Done</button>
        </>
      )}
    </div>
  );
}
