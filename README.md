# Projekt widocznyStrażak - Wyzwanie Cyfrowy Nieśmiertelnik PSP - Hacknation
System lokalizacji i monitoringu strażaków w czasie rzeczywistym (UWB + WebSocket + React + Leaflet)

---

## 🚒 Opis projektu
Cyfrowy Nieśmiertelnik PSP to aplikacja webowa wizualizująca w czasie rzeczywistym:
- pozycję strażaków w budynku (triangulacja UWB),
- parametry życiowe (HR, SCBA, bateria, ruch),
- status beaconów UWB oraz urządzeń NIB,
- alerty bezpieczeństwa (MAN-DOWN, SOS, niskie ciśnienie SCBA, wysokie tętno i inne).

System wspiera dowódcę akcji, zwiększając świadomość sytuacyjną w warunkach ograniczonej widoczności.

---

## 🧰 Stack technologiczny
- **Vite.js**
- **React + TypeScript**
- **Leaflet.js**
- **WebSocket**
- **TailwindCSS + shadcn/ui**
- **OpenStreetMap**

---

## 🚀 Funkcjonalności

### Lokalizacja i mapa
- Pozycja strażaków w czasie rzeczywistym.
- Obsługa wielu pięter i ukrywanie strażaków z innych poziomów.
- Markery `divIcon` z kolorami statusów.
- Tooltipy z telemetrią.

### Telemetria
- Puls (HR), SCBA (ciśnienie i czas), bateria, ruch/bezruch.
- Kolorowanie stanów: OK / WARNING / CRITICAL.

### Alerty
- MAN-DOWN (bezruch),
- SOS,
- Wysokie tętno,
- Niska bateria,
- Krytyczne ciśnienie SCBA.
- Baner alertów i historia ostatnich 10 zdarzeń.

### Beacony UWB + NIB
- Status online/offline,
- Pozycja GPS/UWB,
- Panel urządzeń i szczegóły.

---

## 📦 Instalacja i uruchamianie

### 1. Pobierz projekt
```bash
git clone <repo-url>
cd widocznyStrazak
```

### 2. Instalacja zależności
```bash
npm install
```

### 3. Uruchomienie aplikacji
```bash
npm run dev
```
- Aplikacja dostępna pod: http://localhost:5173


## 🔌 WebSocket

- Aplikacja automatycznie łączy się z:
```ardurino
wss://niesmiertelnik.replit.app/ws
```