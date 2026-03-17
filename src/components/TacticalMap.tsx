import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Alert } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { Language, translations } from '../translations';
import { Share2 } from 'lucide-react';

// Fix for default marker icons in Leaflet
const DefaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

const getCategoryStyle = (type: string) => {
  switch (type) {
    case 'military': return { icon: '🔫', color: '#ef4444' }; // Red
    case 'airstrike': return { icon: '🚀', color: '#ef4444' }; // Red
    case 'artillery': return { icon: '🎯', color: '#ef4444' }; // Red
    case 'explosion': return { icon: '💥', color: '#f97316' }; // Orange
    case 'troop_movement': return { icon: '🪖', color: '#6b7280' }; // Gray
    case 'government': return { icon: '📢', color: '#3b82f6' }; // Blue
    case 'protests': return { icon: '🚩', color: '#eab308' }; // Yellow
    case 'security': return { icon: '🚓', color: '#3b82f6' }; // Blue
    case 'infrastructure': return { icon: '🚧', color: '#eab308' }; // Yellow
    case 'natural': return { icon: '🔥', color: '#f97316' }; // Orange
    case 'naval': return { icon: '🚢', color: '#0ea5e9' }; // Sky Blue
    case 'cyber': return { icon: '💻', color: '#a855f7' }; // Purple
    case 'nuclear': return { icon: '☢️', color: '#fbbf24' }; // Amber
    case 'evacuation': return { icon: '🏃', color: '#10b981' }; // Emerald
    default: return { icon: 'ℹ️', color: '#6b7280' }; // Gray
  }
};

const COUNTRY_COLORS: Record<string, string> = {
  'Iran': '#00843D', // Green
  'Iraq': '#DA121A', // Red
  'Israel': '#0038B8', // Blue
  'USA': '#002868', // Dark Blue
  'Russia': '#FFFFFF', // White/Blue/Red (using white for visibility)
  'Ukraine': '#FFD700', // Yellow
  'Turkey': '#E30A17', // Red
  'Saudi Arabia': '#006C35', // Green
  'Syria': '#CE1126', // Red
  'Lebanon': '#ED1C24', // Red
  'Jordan': '#000000', // Black
  'Egypt': '#C09300', // Gold
  'Yemen': '#000000', // Black
  'UAE': '#00732F', // Green
  'Qatar': '#8D1B3D', // Maroon
  'Kuwait': '#007A33', // Green
  'Oman': '#D21034', // Red
  'Bahrain': '#E11C1C', // Red
  'Azerbaijan': '#0092BC', // Blue
  'Armenia': '#FF4F00', // Orange
  'Afghanistan': '#000000', // Black
  'Pakistan': '#00401A', // Green
  'China': '#EE1C25', // Red
  'Taiwan': '#FE0000', // Red
};

const getCountryColor = (country: string) => {
  return COUNTRY_COLORS[country] || '#10b981'; // Default emerald
};

interface MapProps {
  alerts: Alert[];
  selectedAlertId?: string;
  lang: Language;
  isGlobalView?: boolean;
  selectedRegion?: string;
  showHUD?: boolean;
  focusCountry?: string;
}

const COUNTRY_CENTERS: Record<string, { center: [number, number], zoom: number }> = {
  'Iran': { center: [32.4279, 53.6880], zoom: 5 },
  'Iraq': { center: [33.3152, 44.3661], zoom: 6 },
  'Israel': { center: [31.0461, 34.8516], zoom: 7 },
  'USA': { center: [37.0902, -95.7129], zoom: 4 },
  'Russia': { center: [61.5240, 105.3188], zoom: 3 },
  'Ukraine': { center: [48.3794, 31.1656], zoom: 6 },
  'Turkey': { center: [38.9637, 35.2433], zoom: 6 },
  'Saudi Arabia': { center: [23.8859, 45.0792], zoom: 5 },
  'Syria': { center: [34.8021, 38.9968], zoom: 7 },
  'Lebanon': { center: [33.8547, 35.8623], zoom: 9 },
  'Yemen': { center: [15.5527, 48.5164], zoom: 6 },
  'Taiwan': { center: [23.6978, 120.9605], zoom: 7 },
};

const REGION_CENTERS: Record<string, { center: [number, number], zoom: number }> = {
  global: { center: [20, 0], zoom: 2 },
  middle_east: { center: [32.4279, 53.6880], zoom: 4 },
  europe: { center: [50, 15], zoom: 4 },
  asia: { center: [25, 110], zoom: 4 },
  africa: { center: [0, 20], zoom: 4 },
  americas: { center: [20, -80], zoom: 3 }
};

function MapUpdater({ center, zoom }: { center: [number, number], zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export const TacticalMap: React.FC<MapProps> = ({ alerts, selectedAlertId, lang, isGlobalView, selectedRegion = 'middle_east', showHUD = true, focusCountry }) => {
  const t = translations[lang];
  const [center, setCenter] = useState<[number, number]>(REGION_CENTERS[selectedRegion]?.center || [32.4279, 53.6880]);
  const [currentZoom, setCurrentZoom] = useState(REGION_CENTERS[selectedRegion]?.zoom || (isGlobalView ? 4 : 6));

  useEffect(() => {
    if (focusCountry && COUNTRY_CENTERS[focusCountry]) {
      setCenter(COUNTRY_CENTERS[focusCountry].center);
      setCurrentZoom(COUNTRY_CENTERS[focusCountry].zoom);
    } else if (selectedRegion && REGION_CENTERS[selectedRegion]) {
      setCenter(REGION_CENTERS[selectedRegion].center);
      setCurrentZoom(REGION_CENTERS[selectedRegion].zoom);
    }
  }, [selectedRegion, focusCountry]);

  useEffect(() => {
    if (selectedAlertId) {
      const alert = alerts.find(a => a.id === selectedAlertId);
      if (alert && alert.locations.length > 0) {
        setCenter([alert.locations[0].lat, alert.locations[0].lng]);
        setCurrentZoom(6);
      }
    }
  }, [selectedAlertId, alerts]);

  return (
    <div className="relative w-full h-full bg-[#0a0a0a] overflow-hidden border border-emerald-500/30 rounded-lg shadow-[0_0_20px_rgba(16,185,129,0.1)]">
      {/* Tactical Grid Overlay */}
      <div className="absolute inset-0 pointer-events-none z-[1000] opacity-10" 
           style={{ backgroundImage: 'radial-gradient(#10b981 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      
      <MapContainer 
        center={center} 
        zoom={currentZoom} 
        style={{ height: '100%', width: '100%', background: '#050505' }}
        zoomControl={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        />
        
        <MapUpdater center={center} zoom={currentZoom} />

        {alerts.map((alert) => (
          <React.Fragment key={alert.id}>
            {/* Trajectory visualization if origin and target exist */}
            {alert.origin && alert.target && (
              <Polyline 
                positions={[[alert.origin.lat, alert.origin.lng], [alert.target.lat, alert.target.lng]]}
                pathOptions={{ color: '#ef4444', weight: 2, dashArray: '5, 10', opacity: 0.6 }}
              />
            )}

            {/* Advancement visualization */}
            {alert.advancement && alert.advancement.path && (
              <Polyline 
                positions={alert.advancement.path}
                pathOptions={{ 
                  color: alert.advancement.color || getCountryColor(alert.advancement.country), 
                  weight: 4, 
                  opacity: 0.8,
                  lineCap: 'round',
                  lineJoin: 'round'
                }}
              >
                <Popup>
                  <div className="font-mono text-xs">
                    <span className="font-bold">{alert.advancement.country}</span> {t.advancement}
                  </div>
                </Popup>
              </Polyline>
            )}

            {alert.locations.map((loc, idx) => {
              const style = getCategoryStyle(alert.type);
              return (
                <Marker 
                  key={`${alert.id}-${idx}`} 
                  position={[loc.lat, loc.lng]}
                  icon={L.divIcon({
                    className: 'custom-div-icon',
                    html: `<div class="relative flex items-center justify-center">
                      <div class="absolute -inset-4" style="background-color: ${style.color}33; border-radius: 9999px; animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
                      <div class="w-6 h-6 flex items-center justify-center rounded-full border-2 border-white shadow-lg" style="background-color: ${style.color}; font-size: 12px;">
                        ${style.icon}
                      </div>
                    </div>`,
                    iconSize: [24, 24],
                    iconAnchor: [12, 12]
                  })}
                >
                  <Popup className="tactical-popup">
                    <div className={`p-2 bg-[#0a0a0a] text-emerald-400 font-mono text-xs border border-emerald-500/50 rounded ${lang === 'fa' ? 'rtl' : 'ltr'}`} dir={lang === 'fa' ? 'rtl' : 'ltr'}>
                      <div className="font-bold uppercase mb-1 border-b border-emerald-500/30 pb-1 flex justify-between items-center">
                        <span>{t.categories[alert.type] || alert.type}</span>
                        <button 
                          onClick={async (e) => {
                            e.stopPropagation();
                            const catName = t.categories[alert.type] || alert.type;
                            const reportText = `${lang === 'fa' ? catName : catName.toUpperCase()}: ${lang === 'fa' && alert.summaryFa ? alert.summaryFa : alert.text}\n📍 ${alert.locations.map(l => l.name).join(', ')}\n🔗 ${window.location.origin}/alert/${alert.id}\n${t.socialHashtags}`;
                            if (navigator.share) {
                              try {
                                await navigator.share({ title: 'SENTINEL_TACTICAL', text: reportText, url: `${window.location.origin}/alert/${alert.id}` });
                              } catch (err: any) {
                                if (err.name !== 'AbortError') {
                                  console.error("Share failed:", err);
                                }
                              }
                            } else {
                              navigator.clipboard.writeText(reportText);
                            }
                          }}
                          className="p-1 hover:bg-emerald-500/20 rounded transition-colors"
                          title={t.share}
                        >
                          <Share2 className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="mb-1">{lang === 'fa' && alert.summaryFa ? alert.summaryFa : alert.text}</div>
                      <div className="opacity-70 text-[10px]">{alert.timestamp ? new Date(alert.timestamp.seconds * 1000).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US') : t.justNow}</div>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </React.Fragment>
        ))}
      </MapContainer>

      {/* Radar Sweep Animation */}
      <div className="absolute inset-0 pointer-events-none z-[1001]">
        <motion.div 
          className="absolute top-1/2 left-1/2 w-[200%] h-[200%] -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-emerald-500/5 via-transparent to-transparent origin-center"
          animate={{ rotate: 360 }}
          transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
          style={{ clipPath: 'conic-gradient(from 0deg, rgba(16,185,129,0.2) 0deg, transparent 60deg)' }}
        />
      </div>

      {/* Compass/HUD Elements */}
      <AnimatePresence>
        {showHUD && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`absolute top-4 z-[1002] font-mono text-[10px] text-emerald-500/70 space-y-1 pointer-events-none ${lang === 'fa' ? 'right-4 text-right' : 'left-4 text-left'}`}
          >
            <div>{t.lat}: {center[0].toFixed(4)}</div>
            <div>{t.lng}: {center[1].toFixed(4)}</div>
            <div>{t.scanning}: {t.active}</div>
            <div className={`flex items-center gap-2 ${lang === 'fa' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              {t.liveIntel}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
