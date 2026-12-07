import { useState, useMemo, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, Tooltip } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import html2canvas from 'html2canvas';
import { type MatchedPharmacistDto } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Crosshair, Filter, Trophy, Download, Navigation, Map as MapIcon, List, Zap, Ruler, Info, XCircle, MapPin, Star } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { useGeolocation } from "@/hooks/use-geolocation";
import { Tooltip as UiTooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MapErrorBoundary } from './MapErrorBoundary';

// Safe coordinate check helper
const isValidCoord = (lat?: number, lng?: number) => 
  typeof lat === 'number' && typeof lng === 'number' && !isNaN(lat) && !isNaN(lng);

// Fix for default Leaflet icon not showing up in Vite
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const createIcon = (color: string) => L.icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  tooltipAnchor: [16, -28]
});

const Icons = {
  Pharmacy: createIcon('blue'), // blue marker for pharmacy
  BestMatch: createIcon('gold'), // gold marker for best match
  Available: createIcon('green'),
  Busy: createIcon('violet'),
};

interface PharmacistsMapProps {
  center: [number, number];
  pharmacists: MatchedPharmacistDto[];
  pharmacyName: string;
  isMarketplace?: boolean;
  singleApplicantMode?: boolean;
  candidateCountOverride?: number;
}

// Sub-component to handle map bounds and centering
const MapController = ({ 
  center, 
  pharmacists, 
  isResetting, 
  flyToPos 
}: { 
  center: [number, number], 
  pharmacists: MatchedPharmacistDto[], 
  isResetting: boolean,
  flyToPos: [number, number] | null
}) => {
  const map = useMap();

  useEffect(() => {
    if (flyToPos) {
      map.flyTo(flyToPos, 14, { duration: 1.5 });
      return;
    }

    if (pharmacists.length === 0) {
      map.flyTo(center, 13, { duration: 1 });
      return;
    }

    const bounds = L.latLngBounds([center]);
    pharmacists.forEach(p => {
      if (isValidCoord(p.latitude, p.longitude)) {
        bounds.extend([p.latitude!, p.longitude!]);
      }
    });

    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
  }, [center, pharmacists, map, flyToPos]);

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 400); // 400ms to ensure the animate-in duration (300ms) has completed
    return () => clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (isResetting) {
      map.flyTo(center, 13, { duration: 1.2 });
    }
  }, [isResetting, center, map]);

  return null;
};

const FILTER_KEY = 'owner_map_filter';
const VIEW_KEY = 'owner_map_visible';

// Interactive map showing pharmacist locations and AI-match compatibility
export const PharmacistsMap = ({ center, pharmacists, pharmacyName, isMarketplace = true, singleApplicantMode = false, candidateCountOverride }: PharmacistsMapProps) => {
  const { t } = useTranslation();
  const mapRef = useRef<HTMLDivElement>(null);
  const [mapVisible, setMapVisible] = useState(() => {
    const saved = localStorage.getItem(VIEW_KEY);
    return saved !== null ? saved === 'true' : true;
  });
  
  const [filterType, setFilterType] = useState<'all' | 'top5' | 'available'>(() => {
    return (localStorage.getItem(FILTER_KEY) as any) || 'all';
  });
  
  const [isResetting, setIsResetting] = useState(false);
  const [flyToPos, setFlyToPos] = useState<[number, number] | null>(null);

  useEffect(() => {
    localStorage.setItem(VIEW_KEY, String(mapVisible));
  }, [mapVisible]);

  // Debounced filter application
  const [debouncedFilter, setDebouncedFilter] = useState(filterType);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedFilter(filterType);
      localStorage.setItem(FILTER_KEY, filterType);
    }, 250);
    return () => clearTimeout(handler);
  }, [filterType]);

  const filteredPharmacists = useMemo(() => {
    let list = [...pharmacists];
    if (debouncedFilter === 'top5') list = list.slice(0, 5);
    if (debouncedFilter === 'available') list = list.filter(p => p.isAvailable);
    return list;
  }, [pharmacists, debouncedFilter]);

  const stats = useMemo(() => {
    if (pharmacists.length === 0) return { avgDist: "0.0", bestScore: 0 };
    const validMapped = pharmacists.filter(p => p.distanceKm < 999);
    const avg = validMapped.length > 0 
      ? validMapped.reduce((acc, p) => acc + (p.distanceKm || 0), 0) / validMapped.length
      : 0;
    const best = pharmacists.length > 0 ? Math.max(...pharmacists.map(p => p.matchScore || 0)) : 0;
    return { avgDist: avg.toFixed(1), bestScore: best };
  }, [pharmacists]);

  const bestMatch = pharmacists[0];

  const handleCenter = () => {
    setFlyToPos(null);
    setIsResetting(true);
    setTimeout(() => setIsResetting(false), 500);
  };

  const { getPosition } = useGeolocation();

  const handleLocateMe = async () => {
    try {
      const coords = await getPosition();
      setFlyToPos([coords.latitude, coords.longitude]);
      toast({ title: t('map.located_title'), description: t('map.located_desc') });
      setTimeout(() => setFlyToPos(null), 2000);
    } catch (err) {
      // Error handled in hook
    }
  };

  // Export current map view as a PNG image for reports
  const handleDownloadSnapshot = async () => {
    if (!mapRef.current) return;
    try {
      const canvas = await html2canvas(mapRef.current, { 
        useCORS: true, 
        allowTaint: true,
        ignoreElements: (el) => el.classList.contains("no-export")
      });
      const link = document.createElement('a');
      link.download = `pharmacists-map-${pharmacyName}.png`;
      link.href = canvas.toDataURL();
      link.click();
      toast({ title: t('common.success'), description: t('map.snapshot_success') });
    } catch (e) {
      toast({ title: t('common.error'), description: t('map.snapshot_error'), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
      {/* KPI Header */}
      <TooltipProvider>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 no-export">
          <UiTooltip>
            <TooltipTrigger asChild>
              <Card className="bg-primary/5 border-primary/20 cursor-help">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-full text-primary"><Trophy size={18} /></div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
                      {isMarketplace ? t('map.best_match_marketplace') : t('map.best_match_applicants')}
                    </p>
                    {singleApplicantMode ? (
                      <p className="text-[10px] font-black leading-tight text-primary mt-1">
                        {t('dashboard.ai.only_one_applicant')}
                      </p>
                    ) : (
                      <p className="text-xl font-black">{stats.bestScore}%</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TooltipTrigger>
            <TooltipContent>{t('map.best_match_tooltip')}</TooltipContent>
          </UiTooltip>

          <UiTooltip>
            <TooltipTrigger asChild>
              <Card className="bg-green-50/50 border-green-200/50 dark:bg-green-900/10 cursor-help">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="p-2 bg-green-100 rounded-full text-green-700"><Ruler size={18} /></div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">{t('map.avg_distance')}</p>
                    <p className="text-xl font-black">{stats.avgDist} {t('dashboard.distance')}</p>
                  </div>
                </CardContent>
              </Card>
            </TooltipTrigger>
            <TooltipContent>{t('map.avg_dist_tooltip')}</TooltipContent>
          </UiTooltip>

          <UiTooltip>
            <TooltipTrigger asChild>
              <Card className="bg-blue-50/50 border-blue-200/50 dark:bg-blue-900/10 cursor-help">
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-full text-blue-700"><Zap size={18} /></div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">{t('map.candidates')}</p>
                    <p className="text-xl font-black">{candidateCountOverride !== undefined ? candidateCountOverride : pharmacists.length}</p>
                  </div>
                </CardContent>
              </Card>
            </TooltipTrigger>
            <TooltipContent>{t('map.candidates_tooltip')}</TooltipContent>
          </UiTooltip>

          <Card className="bg-muted/50 border-border">
            <CardContent className="p-2 flex flex-col justify-center">
              <Button 
                variant="ghost" 
                size="sm" 
                className="w-full text-xs h-8" 
                onClick={() => setMapVisible(!mapVisible)}
              >
                {mapVisible ? <List className="mr-2 h-4 w-4" /> : <MapIcon className="mr-2 h-4 w-4" />}
                {mapVisible ? t('map.switch_to_list') : t('map.enable_map')}
              </Button>
            </CardContent>
          </Card>
        </div>
      </TooltipProvider>

      {mapVisible && (
        <div className="space-y-4 animate-in zoom-in-95 duration-300">
          <div className="flex flex-wrap items-center justify-between gap-4 bg-muted/40 p-3 rounded-xl border border-border no-export">
            <div className="flex items-center gap-2">
              <Filter size={16} className="text-muted-foreground" />
              <div className="flex bg-background rounded-lg p-1 border border-border shadow-sm">
                <Button 
                  variant={filterType === 'all' ? 'secondary' : 'ghost'} 
                  size="sm" 
                   className="h-7 text-xs rounded-md"
                  onClick={() => setFilterType('all')}
                >
                  {t('map.all')}
                </Button>
                <Button 
                  variant={filterType === 'top5' ? 'secondary' : 'ghost'} 
                  size="sm" 
                   className="h-7 text-xs rounded-md"
                  onClick={() => setFilterType('top5')}
                >
                  {t('map.top_5')}
                </Button>
                <Button 
                  variant={filterType === 'available' ? 'secondary' : 'ghost'} 
                  size="sm" 
                   className="h-7 text-xs rounded-md"
                  onClick={() => setFilterType('available')}
                >
                  {t('map.available')}
                </Button>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="h-9 px-3" onClick={handleLocateMe} title={t('map.center_on_me')}>
                <Navigation size={15} />
              </Button>
              <Button variant="outline" size="sm" className="h-9 px-3" onClick={handleDownloadSnapshot} title={t('map.download_png')}>
                <Download size={15} />
              </Button>
               <Button variant="secondary" size="sm" className="h-9 font-bold" onClick={handleCenter}>
                <Crosshair size={16} className="mr-2" /> {t('map.recenter')}
              </Button>
            </div>
          </div>

          <div ref={mapRef} className="h-[550px] w-full rounded-3xl overflow-hidden border border-border shadow-2xl relative z-0 bg-muted/10 ring-4 ring-primary/5">
            {pharmacists.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-muted/20 backdrop-blur-[2px] z-10 p-6 text-center">
                <div className="bg-background p-8 rounded-full shadow-lg mb-4 ring-8 ring-muted/30">
                   <XCircle className="h-12 w-12 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-bold mb-2">{t('map.no_candidates')}</h3>
                <p className="text-muted-foreground max-w-xs">
                  {t('map.no_candidates_desc')}
                </p>
              </div>
            ) : null}

            <MapErrorBoundary>
              <MapContainer 
                center={center} 
                zoom={12} 
                scrollWheelZoom={true} 
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                
                <MapController 
                  center={center} 
                  pharmacists={filteredPharmacists} 
                  isResetting={isResetting} 
                  flyToPos={flyToPos}
                />

                {/* Pharmacy Location */}
                <Marker position={center} icon={Icons.Pharmacy}>
                   <Popup>
                    <div className="font-bold text-red-600">{pharmacyName}</div>
                    <div className="text-xs text-muted-foreground">{t('map.main_location')}</div>
                  </Popup>
                  <Tooltip direction="top" offset={[0, -10]} opacity={0.9} permanent>
                    <span className="font-bold text-[10px] text-red-600">{t('map.hq')}</span>
                  </Tooltip>
                </Marker>

                {/* Draw a connecting line to the best match pharmacist */}
                {isValidCoord(bestMatch?.latitude, bestMatch?.longitude) && (
                  <Polyline 
                    positions={[center, [bestMatch!.latitude!, bestMatch!.longitude!]]} 
                    pathOptions={{ color: '#EAB308', weight: 3, dashArray: '10, 10', opacity: 0.7 }} 
                  />
                )}

                {/* Pharmacist Clusters */}
                <MarkerClusterGroup chunkedLoading>
                  {filteredPharmacists.map((p) => (
                    isValidCoord(p.latitude, p.longitude) && (
                      <Marker 
                        key={p.pharmacistId} 
                        position={[p.latitude!, p.longitude!]} 
                        icon={p.pharmacistId === bestMatch?.pharmacistId ? Icons.BestMatch : (p.isAvailable ? Icons.Available : Icons.Busy)}
                      >
                        <Tooltip direction="top" offset={[12, -20]}>
                          <div className="text-xs">
                            <span className="font-bold">{p.fullName}</span>
                            <span className="ml-1 opacity-70">({(p.distanceKm || 0).toFixed(1)} km)</span>
                          </div>
                        </Tooltip>
                        <Popup>
                          <div className="p-1 min-w-[200px]">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="font-bold text-primary text-base">{p.fullName}</span>
                              {p.matchScore > 80 && <Trophy size={16} className="text-yellow-500" />}
                            </div>
                            
                            <div className="flex items-center gap-2 mb-3">
                              <Badge variant={p.isAvailable ? "default" : "secondary"} className="text-[10px] h-4">
                                {p.isAvailable ? t('map.available') : t('map.busy')}
                              </Badge>
                              <span className="text-xs text-muted-foreground">{(p.distanceKm || 0).toFixed(1)} {t('dashboard.distance')} {t('map.away')}</span>
                            </div>
                            
                            {/* Match Score Breakdown */}
                            <div className="space-y-2 mb-3">
                              <div className="bg-primary/5 p-2 rounded-lg border border-primary/10">
                                 <div className="flex justify-between items-center mb-2">
                                  <span className="text-muted-foreground text-xs">{t('dashboard.match_score')}</span>
                                  <span className="font-black text-primary text-sm">{p.matchScore}%</span>
                                </div>
                                <div className="w-full bg-muted h-1.5 rounded-full overflow-hidden mb-2">
                                  <div className="bg-primary h-full transition-all" style={{ width: `${p.matchScore}%` }} />
                                </div>
                                
                                {/* Formula Display */}
                                <div className="text-[9px] text-muted-foreground mb-2 font-mono">
                                  {t('dashboard.algorithm_desc')}
                                </div>
                                
                                {/* Sub-scores */}
                                <div className="grid grid-cols-2 gap-1 text-[9px]">
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">{t('dashboard.distance')}:</span>
                                    <span className="font-medium">{p.locationScore}%</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">{t('dashboard.rating_score')}:</span>
                                    <span className="font-medium">{p.ratingScore}%</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">{t('dashboard.availability')}:</span>
                                    <span className="font-medium">{p.availabilityScore}%</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">{t('dashboard.license')}:</span>
                                    <span className="font-medium">{p.licenseScore}%</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                            
                            {/* Additional Info */}
                             <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border">
                              <div className="flex flex-col">
                                <span className="text-[9px] text-muted-foreground uppercase font-bold">{t('dashboard.rating_score')}</span>
                                <span className="font-bold">{(p.averageRating || 0).toFixed(1)} ⭐</span>
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[9px] text-muted-foreground uppercase font-bold">{t('map.years_exp')}</span>
                                <span className="font-bold">{p.experienceYears} {t('profile.experience_years')}</span>
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[9px] text-muted-foreground uppercase font-bold">{t('dashboard.license')}</span>
                                <span className="font-bold text-[8px]">{p.licenseStatus}</span>
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[9px] text-muted-foreground uppercase font-bold">{t('nav.courses')}</span>
                                <span className="font-bold">{p.courseCount}</span>
                              </div>
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    )
                  ))}
                </MarkerClusterGroup>
              </MapContainer>
            </MapErrorBoundary>
          </div>
        </div>
      )}
    </div>
  );
};
