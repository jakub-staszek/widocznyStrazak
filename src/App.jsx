import { useState, useRef, useEffect, useCallback  } from 'react'
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

function App() {
  const [alertVisible, setAlertVisible] = useState(false);
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markers = useRef(new Map()).current;
  const beaconMarkers = useRef(new Map()).current;
  const ws = useRef(null);
  let GPS_ORIGIN = { lat: 0, lon: 0 };
  let scale_lat = useRef(0);
  let scale_lon = useRef(0);
  const [selectedFloor, setSelectedFloor] = useState(0);
  const [alerts, setAlerts] = useState([]);
  const [status, setStatus] = useState({});
  const [firefighters, setFirefighters] = useState([]);
  const [beacons, setBeacons] = useState([]);
  const [nibs, setNibs] = useState([]);
  const [activeTab, setActiveTab] = useState('firefighters');
  const [buildingConfig, setBuildingConfig] = useState(null);

  const ALERT_TYPE_LABELS = {
    man_down: 'MAN-DOWN',
    sos_pressed: 'SOS',
    high_heart_rate: 'WYSOKIE TĘTNO',
    low_battery: 'NISKA BATERIA',
    scba_low_pressure: 'NISKIE CIŚNIENIE SCBA',
    scba_critical: 'KRYTYCZNE CIŚNIENIE SCBA',
    beacon_offline: 'BEACON OFFLINE',
    tag_offline: 'TAG OFFLINE',
    high_co: 'WYSOKIE CO',
    low_oxygen: 'NISKI O2',
    explosive_gas: 'GAZ WYBUCHOWY',
    high_temperature: 'WYSOKA TEMPERATURA',
  };
  const getStatusColor = (value, type) => {
    if (value === '--' || value === undefined) return 'text-muted-foreground';
    switch (type) {
        case 'hr':
            if (value > 190) return 'text-psp-critical';
            if (value > 160) return 'text-psp-warning';
            return 'text-psp-success';
        case 'battery':
            if (value < 10) return 'text-psp-critical';
            if (value < 30) return 'text-psp-warning';
            return 'text-psp-success';
        case 'motion':
            if (value === 'Stop') return 'text-psp-warning';
            return 'text-psp-success';
        case 'scba_pressure':
            if (value <= 15) return 'text-psp-critical';
            if (value <= 50) return 'text-psp-warning';
            return 'text-psp-success';
        default:
            return 'text-foreground';
    }
  };

  const getScbaBgColor = (value) => {
    const colorClass = getStatusColor(value, 'scba_pressure');
    return colorClass.replace('text-psp-', 'bg-psp-').replace('text-muted-foreground', 'bg-muted').replace('text-foreground', 'bg-muted') + '/20';
  };

  const tabs = [
    { id: 'firefighters', label: 'Strażacy', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-users w-3.5 h-3.5"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>) },
    { id: 'beacons', label: 'Beacony', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-radio w-3.5 h-3.5"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"></path><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"></path><circle cx="12" cy="12" r="2"></circle><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"></path><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"></path></svg>) },
    { id: 'nibs', label: 'NIB', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-server w-3.5 h-3.5"><rect width="20" height="8" x="2" y="2" rx="2" ry="2"></rect><rect width="20" height="8" x="2" y="14" rx="2" ry="2"></rect><line x1="6" x2="6.01" y1="6" y2="6"></line><line x1="6" x2="6.01" y1="18" y2="18"></line></svg>) },
    { id: 'alerts', label: 'Alerty', icon: (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-triangle-alert w-3.5 h-3.5"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>) },
  ];


  const renderFirefighterCard = useCallback((f) => {
      const { heart_rate_bpm: hr, battery, motion_state: motion, floor, scba_pressure: scbaP, scba_time: scbaT, no_motion_time: noMotionTime } = f.vitals || {};
      const isMotionAlert = (noMotionTime !== undefined && noMotionTime > 0);
      const isCriticalScba = (scbaP !== undefined && scbaP <= 15);
      const isCriticalBattery = (battery !== undefined && battery <= 10);
      
      let cardBgClass = '';
      if (isMotionAlert || isCriticalScba || isCriticalBattery || getStatusColor(hr, 'hr') === 'text-psp-critical') {
          cardBgClass = 'bg-psp-critical/10';
      } else if (getStatusColor(hr, 'hr') === 'text-psp-warning' || getStatusColor(battery, 'battery') === 'text-psp-warning' || getStatusColor(scbaP, 'scba_pressure') === 'text-psp-warning') {
          cardBgClass = 'bg-psp-warning/10';
      }

      return (
          <div 
              key={f.id} 
              data-testid={`firefighter-card-${f.id}`} 
              className={`p-3 border-b border-border cursor-pointer transition-all duration-200 hover-elevate ${cardBgClass}`}
          >
              <div className="flex justify-between items-start mb-2 gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${cardBgClass.replace('/10', '').replace('bg-', 'bg-').replace('bg-warning', 'bg-psp-warning').replace('bg-critical', 'bg-psp-critical') || 'bg-psp-success'}`}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-wind w-4 h-4 text-black"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"></path><path d="M9.6 4.6A2 2 0 1 1 11 8H2"></path><path d="M12.6 19.4A2 2 0 1 0 14 16H2"></path></svg>
                      </div>
                      <div className="min-w-0">
                          <div className="font-semibold text-sm text-foreground truncate">{f.name}</div>
                          <div className="text-xs text-muted-foreground truncate">{f.rank} · {f.role}</div>
                      </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                      {f.isRecording && <div className="w-2 h-2 rounded-full bg-psp-critical animate-pulse" title="Nagrywanie" data-testid={`firefighter-blackbox-${f.id}`}></div>}
                      {f.isRecco && (
                          <div title="RECCO wykryty">
                              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-radio w-3 h-3 text-psp-success"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"></path><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"></path><circle cx="12" cy="12" r="2"></circle><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"></path><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"></path></svg>
                          </div>
                      )}
                      <div className="text-xs px-2 py-1 bg-muted rounded-md">{f.team}</div>
                  </div>
              </div>
              
              <div className="grid grid-cols-4 gap-2 mb-2">
                  <div className="text-center p-2 bg-muted/50 rounded-md">
                      <div className={`text-base font-semibold flex items-center justify-center gap-1 ${getStatusColor(hr, 'hr')}`}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-heart w-3 h-3"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path></svg>
                          {hr}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">BPM</div>
                  </div>
                  
                  <div className="text-center p-2 bg-muted/50 rounded-md">
                      <div className="text-base font-semibold text-psp-info flex items-center justify-center gap-1">
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-layers w-3 h-3"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"></path><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"></path><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"></path></svg>
                          {floor}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">Piętro</div>
                  </div>
                  
                  <div className="text-center p-2 bg-muted/50 rounded-md">
                      <div className={`text-base font-semibold flex items-center justify-center gap-1 ${getStatusColor(battery, 'battery')}`}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-battery w-3 h-3"><rect width="16" height="10" x="2" y="7" rx="2" ry="2"></rect><line x1="22" x2="22" y1="11" y2="13"></line></svg>
                          {battery}{battery !== '--' ? '%' : ''}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">Bateria</div>
                  </div>
                  
                  <div className="text-center p-2 bg-muted/50 rounded-md">
                      <div className={`text-xs font-semibold flex items-center justify-center gap-1 ${getStatusColor(motion, 'motion')}`}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-activity w-3 h-3"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"></path></svg>
                          {motion}
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">Ruch</div>
                  </div>
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                  <div className={`text-center p-2 rounded-md ${getScbaBgColor(scbaP)}`}>
                      <div className={`text-base font-semibold flex items-center justify-center gap-1 ${getStatusColor(scbaP, 'scba_pressure')}`}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-wind w-3 h-3"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"></path><path d="M9.6 4.6A2 2 0 1 1 11 8H2"></path><path d="M12.6 19.4A2 2 0 1 0 14 16H2"></path></svg>
                          {scbaP} bar
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">SCBA</div>
                  </div>
                  
                  <div className={`text-center p-2 rounded-md ${getScbaBgColor(scbaP)}`}>
                      <div className={`text-base font-semibold flex items-center justify-center gap-1 ${getStatusColor(scbaP, 'scba_pressure')}`}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-clock w-3 h-3"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                          {scbaT} min
                      </div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">Czas</div>
                  </div>
              </div>
              
              {(isMotionAlert || isCriticalBattery || getStatusColor(hr, 'hr') === 'text-psp-critical') && (
                  <div className="mt-2 text-xs text-psp-critical flex items-start gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-triangle-alert w-3 h-3 flex-shrink-0 mt-0.5 animate-pulse"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path><path d="M12 9v4"></path><path d="M12 17h.01"></path></svg>
                      <div className="font-bold">KRYTYCZNE ALERTY:</div>
                      <ul className="list-disc list-inside ml-2 font-medium">
                          {isMotionAlert && <li className="text-psp-critical">Bezruch (MAN DOWN): {noMotionTime}s</li>}
                          {isCriticalBattery && <li className="text-psp-critical">Niski poziom baterii: {battery}%</li>}
                          {getStatusColor(hr, 'hr') === 'text-psp-critical' && <li className="text-psp-critical">EKSTREMALNIE Wysokie Tętno: {hr} BPM</li>}
                      </ul>
                  </div>
              )}
          </div>
      );
  }, [selectedFloor]);

  const renderBeaconCard = (b) => (
      <div key={b.id} className="p-3 border-b border-border transition-all duration-200 hover-elevate cursor-pointer">
          <div className="flex justify-between items-center">
              <div className="font-semibold text-sm">{b.name}</div>
              <div className={`text-xs px-2 py-1 rounded-md ${b.active ? 'bg-psp-success/20 text-psp-success' : 'bg-psp-critical/20 text-psp-critical'}`}>
                  {b.active ? 'Aktywny' : 'Nieaktywny'}
              </div>
          </div>
          <div className="text-xs text-muted-foreground mt-1">Lokalizacja: **{b.floor}** | ID: **{b.id}**</div>
          <div className="text-xs text-muted-foreground">Współrzędne: **({b.position?.x || 'N/A'}, {b.position?.y || 'N/A'})**</div>
      </div>
  );

  const renderNibCard = (n) => (
      <div key={n.id} className="p-3 border-b border-border transition-all duration-200 hover-elevate cursor-pointer">
          <div className="flex justify-between items-center">
              <div className="font-semibold text-sm">{n.name}</div>
              <div className={`text-xs px-2 py-1 rounded-md ${n.status === 'online' ? 'bg-psp-success/20 text-psp-success' : 'bg-psp-critical/20 text-psp-critical'}`}>
                  {n.status === 'online' ? 'Online' : 'Offline'}
              </div>
          </div>
          <div className="text-xs text-muted-foreground mt-1">ID Urządzenia: **{n.id}**</div>
          <div className="text-xs text-muted-foreground">Czas pracy: **{n.uptime || 'N/A'}**</div>
      </div>
  );
  
  const renderAlertCard = (a) => (
      <div key={a.id} className={`p-3 border-b border-border transition-all duration-200 cursor-pointer ${a.severity === 'critical' ? 'bg-psp-critical/20 hover:bg-psp-critical/30' : 'bg-psp-warning/20 hover:bg-psp-warning/30'}`}>
          <div className="flex justify-between items-start">
              <div className="flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`lucide lucide-bell-ring w-4 h-4 ${a.severity === 'critical' ? 'text-psp-critical' : 'text-psp-warning'} animate-pulse`}><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.36 12.63a1 1 0 1 0-2.02-.27"></path><path d="M12 22a2 2 0 0 0 4-4H8a2 2 0 0 0 4 4"></path></svg>
                  <div className={`font-semibold text-sm ${a.severity === 'critical' ? 'text-psp-critical' : 'text-psp-warning'}`}>{ALERT_TYPE_LABELS[a.alert_type] || 'Nieznany alert'}</div>
              </div>
              <div className="text-xs text-muted-foreground">{a.timestamp}</div>
          </div>
          <div className="text-sm mt-1">Strażak: **{a.firefighter?.name || 'N/A'}** ({a.firefighter?.id || 'N/A'})</div>
      </div>
  );

  const renderTabContent = () => {
      switch (activeTab) {
          case 'firefighters':
              return firefighters.length > 0
                  ? firefighters.map(renderFirefighterCard)
                  : <div className="p-4 text-center text-muted-foreground">Oczekiwanie na dane strażaków...</div>;
          case 'beacons':
              return beacons.length > 0
                  ? beacons.map(renderBeaconCard)
                  : <div className="p-4 text-center text-muted-foreground">Oczekiwanie na dane beaconów...</div>;
          case 'nibs':
              return nibs.length > 0
                  ? nibs.map(renderNibCard)
                  : <div className="p-4 text-center text-muted-foreground">Oczekiwanie na dane NIB...</div>;
          case 'alerts':
              return alerts.length > 0
                  ? alerts.map(renderAlertCard)
                  : <div className="p-4 text-center text-muted-foreground">Brak aktywnych alertów.</div>;
          default:
              return null;
      }
  };


  useEffect(() => {
    const circle = document.getElementById('conCircle');
    const text = document.getElementById('conText');
    if (!circle || !text) return;

    if (!circle.classList.contains(status.bg)) {
      circle.classList.remove('bg-psp-critical', 'bg-psp-warning', 'bg-psp-success');
      circle.classList.add(status.bg);
    }
    if (!text.classList.contains(status.txt)) {
      text.classList.remove('text-psp-critical', 'text-psp-warning', 'text-psp-success');
      text.classList.add(status.txt);
      text.textContent = status.content;
    }
  }, [status]);

  const changeStatus = (type) => {
    switch (type) {
      case 'connecting':
        setStatus({ bg: 'bg-psp-warning', txt: 'text-psp-warning', content: 'Łączenie' });
        break;
      case 'connected':
        setStatus({ bg: 'bg-psp-success', txt: 'text-psp-success', content: 'Połączono' });
        break;
      default:
        setBuildingConfig(null);
        setStatus({ bg: 'bg-psp-critical', txt: 'text-psp-critical', content: 'Rozłączono' });
    }
  };

  useEffect(() => changeStatus('connecting'), []);
  function pushAlert(newAlert) {
    setAlerts((prev) => {
      if (!newAlert.firefighter?.id) return prev;
      const isDuplicate = prev.some(
        (a) =>
          a.firefighter?.id === newAlert.firefighter?.id &&
          a.alert_type === newAlert.alert_type
      );
      if (isDuplicate) return prev;
      const updated = [...prev, newAlert].slice(-10);
      return updated;
    });
    setAlertVisible(true);
  }

  function popOldestAlert() {
    setAlerts((prev) => {
      const updated = prev.slice(1);
      if (updated.length === 0) setAlertVisible(false);
      return updated;
    });
  }

  const updateMarkersFloorView = (floorNum) => {
    markers.forEach((marker) => {
      if (marker.floor === floorNum) {
        marker.setZIndexOffset(999);
        marker.getElement()?.classList.remove('other-floor');
      } else {
        marker.setZIndexOffset(100);
        marker.getElement()?.classList.add('other-floor');
      }
    });
  };

  useEffect(() => updateMarkersFloorView(selectedFloor), [selectedFloor]);

  function createFirefighterMarker(firefighter, lat, lon, isOtherFloor) {
    const icon = L.divIcon({
      className: isOtherFloor ? 'firefighter-marker other-floor' : 'firefighter-marker',
      html: `<div><span>${firefighter.name.charAt(0)}</span></div>`,
      iconSize: [32, 32],
    });
    return L.marker([lat, lon], { icon, zIndexOffset: isOtherFloor ? 100 : 999 }).addTo(mapInstance.current);
  }

useEffect(() => {
  if (!mapInstance.current || !beacons) return;
  beacons.forEach((beacon) => {
    const isOtherFloor = beacon.position.floor !== selectedFloor;
    let marker = beaconMarkers.get(beacon.id);
    const iconHtml = `<div><span class="${beacon.active ? 'bactive' : 'binactive'}">B</span></div>`;
    const iconClassName = `beacon-marker${isOtherFloor ? ' other-floor' : ''}`;
    const iconZIndex = isOtherFloor ? 100 : 500;
    const tooltipContent = `<b>${beacon.name}</b><br>Status: ${beacon.active ? 'Aktywny' : 'Nieaktywny'}`;

    if (!marker) {
      const icon = L.divIcon({
        className: iconClassName,
        html: iconHtml,
        iconSize: [40, 40],
      });
      marker = L.marker([beacon.gps.lat, beacon.gps.lon], { icon, zIndexOffset: iconZIndex });
      marker.floor = beacon.position.floor;
      marker.bindTooltip(tooltipContent);
      marker.addTo(mapInstance.current);
      beaconMarkers.set(beacon.id, marker);
    } else {
      marker.setLatLng([beacon.gps.lat, beacon.gps.lon]);
      marker.floor = beacon.position.floor;
      marker.setZIndexOffset(iconZIndex);
      marker.setTooltipContent(tooltipContent);
      const newIcon = L.divIcon({
        className: iconClassName,
        html: iconHtml,
        iconSize: [40, 40],
      });
      marker.setIcon(newIcon);
    }
  });

  beaconMarkers.forEach((marker, id) => {
    if (!beacons.some(b => b.id === id)) {
      mapInstance.current.removeLayer(marker);
      beaconMarkers.delete(id);
    }
  });

}, [beacons, selectedFloor, scale_lat, scale_lon]);

  
  useEffect(() => {
    if (!mapRef.current) return;

    const map = L.map(mapRef.current).setView([GPS_ORIGIN.lat, GPS_ORIGIN.lon], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    mapInstance.current = map;

    const connectWebSocket = () => {
      ws.current = new WebSocket('wss://niesmiertelnik.replit.app/ws');

      ws.current.onopen = () => changeStatus('connected');
      ws.current.onclose = () => {
        changeStatus();
        setTimeout(connectWebSocket, 5000);
      };
      ws.current.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'building_config' && !buildingConfig) {
          setBuildingConfig(data);
          GPS_ORIGIN = data.building.gps_reference.origin;
          scale_lat.current = data.building.gps_reference.scale_lat_m_per_deg;
          scale_lon.current = data.building.gps_reference.scale_lon_m_per_deg;
          mapInstance.current.setView([GPS_ORIGIN.lat, GPS_ORIGIN.lon], 16);
        }
        else if (data.type === 'beacons_status')
          setBeacons(data.beacons);
        else if (data.type === 'tag_telemetry') {
          const { firefighter, position, vitals } = data;
          const lat = GPS_ORIGIN.lat + position.y / scale_lat.current;
          const lon = GPS_ORIGIN.lon + position.x / scale_lon.current;
          const isOtherFloor = position.floor !== selectedFloor;
          setFirefighters((prev) => {
            const existing = prev.find((f) => f.id === firefighter.id);
            if (existing) {
              return prev.map((f) =>
                f.id === firefighter.id
                  ? { ...f, vitals, position, floor: position.floor }
                  : f
              );
            } else {
              return [...prev, { ...firefighter, vitals, position, floor: position.floor }];
            }
          });
          if (!markers.has(firefighter.id)) {
            const marker = createFirefighterMarker(firefighter, lat, lon, isOtherFloor);
            marker.floor = position.floor;
            markers.set(firefighter.id, marker);
          } else {
            const marker = markers.get(firefighter.id);
            marker.setLatLng([lat, lon]);
            marker.setZIndexOffset(isOtherFloor ? 100 : 999);
            marker.floor = position.floor;
          }

          markers.get(firefighter.id).bindTooltip(
            `<b>${firefighter.name}</b><br>
             HR: ${vitals.heart_rate_bpm} bpm<br>
             Piętro: ${position.floor}<br>
             Stan: ${vitals.motion_state}`
          );
        }

        if (data.type === 'alert') {
          if (!data.firefighter?.id) return;
          const marker = markers.get(data.firefighter.id);
          if (marker) marker.getElement()?.classList.add('alert');
          pushAlert(data);
        }
      };
    };

    connectWebSocket();

    return () => map.remove();
  }, []);
  return (
    <>
      <div className="flex h-screen w-full overflow-hidden" data-testid="dashboard">
        {alertVisible && (
          <div
            data-testid="alert-banner"
            className={`fixed top-0 left-[380px] right-0 z-50 p-4 flex items-center gap-4 animate-slide-down bg-psp-${alerts[0]?.severity || 'warning'}`}
            style={{ zIndex: 1001 }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center animate-marker-pulse">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-triangle-alert w-6 h-6 text-white">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"></path>
                  <path d="M12 9v4"></path>
                  <path d="M12 17h.01"></path>
                </svg>
              </div>

              <div>
                <div className="text-white font-bold text-lg flex items-center gap-2">
                  {ALERT_TYPE_LABELS[alerts[0]?.alert_type || "man_down"]}: {alerts[0]?.firefighter?.name || 'Nieznany strażak'}
                </div>
                <div className="text-white/90 text-sm flex items-center gap-3 flex-wrap">
                  {alerts[0]?.position && (
                    <span className="flex items-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-map-pin w-3 h-3">
                        <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"></path>
                        <circle cx="12" cy="10" r="3"></circle>
                      </svg>
                      <span>{alerts[0].position.floor}. piętro · X: {alerts[0].position.x.toFixed(1)}m, Y: {alerts[0].position.y.toFixed(1)}m</span>
                    </span>
                  )}
                  {alerts[0]?.vitals?.heart_rate_bpm && (
                    <span>Tętno: {alerts[0].vitals.heart_rate_bpm} BPM</span>
                  )}
                  {alerts[0]?.vitals?.stationary_time && (
                    <span>Bezruch: {alerts[0].vitals.stationary_time}s</span>
                  )}
                </div>
              </div>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <button
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover-elevate active-elevate-2 border shadow-xs active:shadow-none min-h-8 rounded-md px-3 text-xs bg-white/20 border-white/40 text-white hover:bg-white/30"
                data-testid="alert-dismiss-btn"
                onClick={() => popOldestAlert()}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-x w-4 h-4 mr-1">
                  <path d="M18 6 6 18"></path>
                  <path d="m6 6 12 12"></path>
                </svg>
                Zamknij
              </button>
            </div>
  </div>
        )}
          <aside className="w-[380px] flex-shrink-0 bg-sidebar border-r border-sidebar-border flex flex-col overflow-hidden">
            <header className="p-4 bg-muted/30 border-b border-sidebar-border">
                <div className="flex items-center justify-between gap-2">
                  <h1 className="text-lg font-semibold text-foreground flex items-center gap-2" data-testid="app-title">
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-flame w-5 h-5 text-psp-critical">
                        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path>
                      </svg>
                      Cyfrowy Nieśmiertelnik PSP
                  </h1>
                </div>
                <div className="mt-2">
                  <div className="flex items-center gap-2 text-sm" data-testid="connection-status">
                    <div className="w-2 h-2 rounded-full bg-psp-critical animate-pulse-alert" id='conCircle'></div>
                    <span className="text-xs text-psp-critical" id='conText'>Brak połączenia</span>
                  </div>
                </div>
            </header>
            <div dir="ltr" data-orientation="horizontal" className="flex-1 flex flex-col overflow-hidden">
                <div role="tablist" aria-orientation="horizontal" className="h-10 items-center justify-center rounded-md p-1 text-muted-foreground mx-4 mt-3 grid grid-cols-4 bg-muted/50" tabIndex="0" data-orientation="horizontal" style={{outline:'none'}}>
                  {tabs.map((tab) => (
                      <button 
                          key={tab.id}
                          type="button" 
                          role="tab" 
                          aria-selected={activeTab === tab.id} 
                          data-state={activeTab === tab.id ? 'active' : 'inactive'} 
                          className={`inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 text-xs gap-1 relative ${activeTab === tab.id ? 'bg-background text-foreground shadow-sm' : ''}`}
                          onClick={() => setActiveTab(tab.id)}
                          tabIndex={activeTab === tab.id ? 0 : -1} 
                          data-orientation="horizontal" 
                          data-testid={`tab-${tab.id}`}
                      >
                          {tab.icon}
                          <span className="hidden sm:inline">{tab.label}</span>
                          {tab.id === 'alerts' && alerts.length > 0 && (
                              <span className="absolute top-0 right-0 transform translate-x-1/2 -translate-y-1/2 flex items-center justify-center w-4 h-4 text-[10px] font-bold text-white bg-psp-critical rounded-full">{alerts.length}</span>
                          )}
                      </button>
                  ))}
                </div>
                <div data-state={activeTab === 'firefighters' ? 'active' : 'inactive'} data-orientation="horizontal" role="tabpanel" aria-labelledby="radix-:r0:-trigger-firefighters" id="radix-:r0:-content-firefighters" tabIndex={activeTab === 'firefighters' ? 0 : -1} className="ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 flex-1 overflow-hidden mt-0 pt-2">
                  <div dir="ltr" className="relative overflow-hidden h-full" style={{position: 'relative','--radix-scroll-area-corner-width': '0px','--radix-scroll-area-corner-height': '0px'}}>
                      <style>{`
                          [data-radix-scroll-area-viewport]{scrollbar-width:none;-ms-overflow-style:none;-webkit-overflow-scrolling:touch;}
                          [data-radix-scroll-area-viewport]::-webkit-scrollbar{display:none}` }
                      </style>
                      <div data-radix-scroll-area-viewport="" className="h-full w-full rounded-[inherit]" style={{overflow: 'hidden scroll'}}>
                          <div style={{minWidth:' 100%', display: 'table'}}>
                              {renderTabContent()}
                          </div>
                      </div>
                  </div>
                </div>
            </div>
          </aside>

        <main className="flex-1 flex flex-col overflow-hidden">
<header className="px-4 py-3 bg-muted/30 border-b border-border flex items-center justify-between gap-4 flex-wrap">
<div className="flex items-center gap-4">
  <div className="flex gap-1" data-testid="floor-selector">
    {buildingConfig?.building?.floors?.map(floor => {
      const floorNum = floor.number;
      const firefighterCount = Array.from(markers.values()).filter(
        marker => marker.floor === floorNum
      ).length;
      const isSelected = selectedFloor === floorNum;

      return (
        <button
          key={floorNum}
          className={`
            inline-flex items-center justify-center gap-2 font-medium
            min-w-[40px] min-h-8 px-3 text-xs rounded-md relative
            ${isSelected ? "bg-psp-critical text-white border border-psp-critical" : "bg-secondary text-secondary-foreground border border-secondary-border"}
          `}
          onClick={() => setSelectedFloor(floorNum)}
        >
          <span className="font-semibold">{floorNum}</span>
          {firefighterCount > 0 && (
            <span className={`absolute -top-1 -right-1 w-4 h-4 text-[10px] rounded-full flex items-center justify-center ${isSelected ? "bg-white text-psp-critical" : "bg-psp-critical text-white"}`}>
              {firefighterCount}
            </span>
          )}
        </button>
      );
    })}
  </div>
  <div className="text-sm text-muted-foreground hidden md:block">{buildingConfig?.building?.name || ""}</div></div></header>
          <div className="flex-1 relative overflow-hidden">
            <div className="relative w-full h-full">
              <div ref={mapRef} className="w-full h-full bg-background leaflet-container leaflet-touch leaflet-retina leaflet-fade-anim leaflet-grab leaflet-touch-drag leaflet-touch-zoom" data-testid="building-map" tabIndex="0" style={{position: 'relative'}}>
              </div>
              <div className="absolute top-4 right-4 bg-sidebar border border-border rounded-lg p-3 z-[500]" data-testid="map-controls"><div className="text-xs font-semibold text-foreground mb-3">Wizualizacja UWB</div><div className="space-y-3"><div className="flex items-center justify-between gap-3"><label className="font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-xs text-muted-foreground cursor-pointer" htmlFor="show-ranges">Zasięgi beaconów</label><button type="button" role="switch" aria-checked="true" data-state="checked" value="on" className="peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input" id="show-ranges" data-testid="toggle-beacon-ranges"><span data-state="checked" className="pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0"></span></button></div><div className="flex items-center justify-between gap-3"><label className="font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-xs text-muted-foreground cursor-pointer" htmlFor="show-lines">Linie triangulacji</label><button type="button" role="switch" aria-checked="true" data-state="checked" value="on" className="peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input" id="show-lines" data-testid="toggle-triangulation-lines"><span data-state="checked" className="pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0"></span></button></div></div></div>
              <div className="absolute bottom-4 right-4 bg-sidebar border border-border rounded-lg p-3 z-[500]" data-testid="map-legend"><div className="text-xs font-semibold text-foreground mb-2">Legenda</div><div className="space-y-1.5"><div className="flex items-center gap-2 text-xs"><div className="w-4 h-4 rounded-full bg-psp-critical border-2 border-white"></div><span className="text-muted-foreground">Strażak</span></div><div className="flex items-center gap-2 text-xs"><div className="w-4 h-4 rounded bg-psp-info border-2 border-white flex items-center justify-center text-white text-[8px] font-bold">E</div><span className="text-muted-foreground">Beacon</span></div></div><hr className="my-2 border-border"/><div className="text-xs font-semibold text-foreground mb-2">Triangulacja UWB</div><div className="space-y-1.5"><div className="flex items-center gap-2 text-xs"><div className="w-6 h-0.5 bg-psp-success"></div><span className="text-muted-foreground">Doskonała jakość</span></div><div className="flex items-center gap-2 text-xs"><div className="w-6 h-0.5 bg-psp-info"></div><span className="text-muted-foreground">Dobra jakość</span></div><div className="flex items-center gap-2 text-xs"><div className="w-6 h-0.5 bg-psp-warning"></div><span className="text-muted-foreground">Średnia jakość</span></div><div className="flex items-center gap-2 text-xs"><div className="w-6 border-t border-dashed border-muted-foreground"></div><span className="text-muted-foreground">NLOS (przeszkody)</span></div><div className="mt-2 p-2 bg-muted/30 rounded text-[10px] text-muted-foreground">Triangulacja wymaga min. 3 beaconów.<br/>Kliknij strażaka aby zobaczyć szczegóły.</div></div></div>
              <style>
                {`
                @keyframes marker-pulse {
                  0%, 100% { transform: scale(1); }
                  50% { transform: scale(1.15); }
                }
                .leaflet-container {
                  background: hsl(220 13% 5%);
                  font-family: var(--font-sans);
                }
                .leaflet-tooltip {
                  background: hsl(220 13% 13%);
                  border: 1px solid hsl(215 14% 18%);
                  color: hsl(210 20% 95%);
                  border-radius: 6px;
                  padding: 8px;
                  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
                }
                .leaflet-tooltip-top:before {
                  border-top-color: hsl(220 13% 13%);
                }
                `}
              </style>
            </div>
          </div>
        </main>
      </div>
    </>
  )
}

export default App