const CIVIC_MAP_HTML_TEMPLATE = String.raw`<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <meta name="referrer" content="no-referrer">
    <style>
      __LEAFLET_CSS__
      html, body, #map { width: 100%; height: 100%; margin: 0; background: #E2E8F0; }
      .leaflet-container { font: 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      .leaflet-control-attribution { display: none; }
      .civic-dark-map.leaflet-container { background: #0B1120; }
      .civic-dark-map .leaflet-tile {
        filter: invert(1) hue-rotate(180deg) brightness(0.86) contrast(0.9);
      }
      .civic-marker-icon { background: transparent; border: 0; }
      .civic-marker {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        border: 2px solid var(--marker-border);
        border-radius: 50% 50% 50% 0;
        background: var(--marker-color);
        color: #FFFFFF;
        box-shadow: 0 2px 5px rgba(0, 0, 0, 0.35);
        font-size: 10px;
        font-weight: 800;
        transform: rotate(-45deg);
      }
      .civic-marker span { transform: rotate(45deg); }
      .civic-marker.selected {
        outline: 3px solid var(--selected-ring);
      }
      .civic-marker.selected:not(.resolved) {
        background: var(--selected-color);
      }
      .leaflet-popup-content-wrapper { border-radius: 8px; }
      .leaflet-popup-content { margin: 9px 12px; line-height: 1.4; }
      #map-error {
        display: none;
        position: absolute;
        inset: 0;
        background: #E2E8F0;
      }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script>__LEAFLET_JS__</script>
    <script>
      (function () {
        var disposed = false;
        var map = null;
        var offlineTimer = null;

        function send(message) {
          if (!disposed && window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
          }
        }

        window.addEventListener('pagehide', function () {
          disposed = true;
          if (offlineTimer) {
            clearTimeout(offlineTimer);
            offlineTimer = null;
          }
          if (map) {
            map.remove();
            map = null;
          }
        }, { once: true });

        window.onerror = function () {
          send({ type: 'map-error' });
          return false;
        };

        function initializeMap() {
          if (disposed) return;
          map = L.map('map', {
            dragging: true,
            touchZoom: true,
            doubleClickZoom: true,
            scrollWheelZoom: true,
            zoomControl: false,
            attributionControl: false,
            preferCanvas: true
          }).setView([-7.8014, 110.3647], 13);
          var reports = new Map();
          var zones = new Map();
          var userHalo = null;
          var userMarker = null;
          var selectedReportId = null;
          var offline = false;
          var successfulTiles = 0;
          var failedTiles = 0;
          var lastSuccessfulTileAt = Date.now();
          var colors = null;

          function setOffline(value) {
            if (offline === value) return;
            offline = value;
            send({ type: value ? 'tile-offline' : 'tile-online' });
          }

          function sendViewport() {
            var center = map.getCenter();
            send({
              type: 'viewport-changed',
              center: {
                latitude: center.lat,
                longitude: center.lng
              },
              zoom: map.getZoom()
            });
          }

          function scheduleOfflineCheck() {
            if (offlineTimer) clearTimeout(offlineTimer);
            offlineTimer = setTimeout(function () {
              offlineTimer = null;
              if (disposed) return;
              if (successfulTiles === 0) setOffline(true);
            }, 8000);
          }

          var tileLayer = L.tileLayer(
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            {
              maxZoom: 19,
              maxNativeZoom: 19,
              updateWhenIdle: true,
              keepBuffer: 2,
              attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            }
          );
          tileLayer.on('tileload', function () {
            successfulTiles += 1;
            failedTiles = 0;
            lastSuccessfulTileAt = Date.now();
            if (offlineTimer) clearTimeout(offlineTimer);
            setOffline(false);
          });
          tileLayer.on('tileerror', function () {
            failedTiles += 1;
            if (
              failedTiles >= 3 &&
              Date.now() - lastSuccessfulTileAt >= 8000
            ) {
              setOffline(true);
            }
          });
          tileLayer.addTo(map);
          scheduleOfflineCheck();
          map.on('moveend', sendViewport);
          map.on('zoomend', sendViewport);

          function popupContent(report) {
            var content = document.createElement('div');
            var title = document.createElement('strong');
            var detail = document.createElement('div');
            title.textContent = report.title;
            detail.textContent =
              report.categoryLabel +
              ' · ' +
              report.severity +
              ' · ' +
              report.distance;
            content.appendChild(title);
            content.appendChild(detail);
            return content;
          }

          function reportIcon(report, selected) {
            var isResolved = report.status === 'resolved';
            var markerColor = isResolved
              ? colors.resolvedMarkerBg
              : selected
                ? colors.selectedMarkerBg
                : report.categoryColor;
            var html =
              '<div class="civic-marker' +
              (selected ? ' selected' : '') +
              (isResolved ? ' resolved' : '') +
              '" style="--marker-color:' +
              markerColor +
              ';--marker-border:' +
              colors.markerBorder +
              ';--selected-ring:' +
              colors.selectedMarkerRing +
              ';--selected-color:' +
              colors.selectedMarkerBg +
              '"><span>' +
              report.categoryCode +
              '</span></div>';
            return L.divIcon({
              className: 'civic-marker-icon',
              html: html,
              iconSize: [34, 38],
              iconAnchor: [17, 36]
            });
          }

          function removeMissingLayers(layerMap, incoming) {
            var incomingIds = new Set(incoming.map(function (item) { return item.id; }));
            layerMap.forEach(function (entry, id) {
              if (!incomingIds.has(id)) {
                map.removeLayer(entry.layer || entry);
                layerMap.delete(id);
              }
            });
          }

          window.renderCivicMapData = function (data) {
            colors = data.colors;
            map.getContainer().classList.toggle(
              'civic-dark-map',
              data.themeMode === 'dark'
            );
            var previousSelection = selectedReportId;
            selectedReportId = data.selectedReportId;

            removeMissingLayers(reports, data.reports);
            data.reports.forEach(function (report) {
              var signature = JSON.stringify([
                report.title,
                report.address,
                report.distance,
                report.category,
                report.severity,
                report.status,
                report.coordinate,
                report.categoryLabel,
                report.categoryCode,
                report.categoryColor,
                report.id === selectedReportId,
                colors.markerBorder,
                colors.selectedMarkerRing,
                colors.selectedMarkerBg,
                colors.resolvedMarkerBg,
                report.categoryColor
              ]);
              var entry = reports.get(report.id);
              if (!entry) {
                var marker = L.marker(
                  [report.coordinate.latitude, report.coordinate.longitude],
                  { icon: reportIcon(report, report.id === selectedReportId), title: report.title }
                ).addTo(map);
                marker.on('click', function () {
                  send({ type: 'report-selected', reportId: report.id });
                });
                marker.bindPopup(popupContent(report));
                reports.set(report.id, { layer: marker, signature: signature });
              } else if (entry.signature !== signature) {
                entry.layer.setLatLng([
                  report.coordinate.latitude,
                  report.coordinate.longitude
                ]);
                entry.layer.setIcon(reportIcon(report, report.id === selectedReportId));
                entry.layer.setPopupContent(popupContent(report));
                entry.signature = signature;
              }
            });

            removeMissingLayers(zones, data.zones);
            data.zones.forEach(function (zone) {
              var signature = JSON.stringify([
                zone.center,
                zone.radiusMeters,
                zone.fillColor,
                zone.strokeColor
              ]);
              var entry = zones.get(zone.id);
              if (!entry) {
                var circle = L.circle(
                  [zone.center.latitude, zone.center.longitude],
                  {
                    radius: zone.radiusMeters,
                    color: zone.strokeColor,
                    fillColor: zone.fillColor,
                    fillOpacity: 0.45,
                    weight: 2
                  }
                ).addTo(map);
                circle.bindTooltip(zone.name);
                zones.set(zone.id, { layer: circle, signature: signature });
              } else if (entry.signature !== signature) {
                entry.layer.setLatLng([
                  zone.center.latitude,
                  zone.center.longitude
                ]);
                entry.layer.setRadius(zone.radiusMeters);
                entry.layer.setStyle({
                  color: zone.strokeColor,
                  fillColor: zone.fillColor,
                  fillOpacity: 0.45
                });
                entry.signature = signature;
              }
            });

            if (data.userCoords) {
              var location = [
                data.userCoords.latitude,
                data.userCoords.longitude
              ];
              if (!userHalo) {
                userHalo = L.circleMarker(location, {
                  radius: 13,
                  color: 'transparent',
                  fillColor: colors.userMarkerHalo,
                  fillOpacity: 0.7,
                  interactive: false
                }).addTo(map);
                userMarker = L.circleMarker(location, {
                  radius: 6,
                  color: colors.markerBorder,
                  weight: 2,
                  fillColor: colors.userMarkerCore,
                  fillOpacity: 1
                }).addTo(map);
                userMarker.bindTooltip('Lokasi Saya');
              } else {
                userHalo.setLatLng(location);
                userHalo.setStyle({ fillColor: colors.userMarkerHalo });
                userMarker.setLatLng(location);
                userMarker.setStyle({
                  color: colors.markerBorder,
                  fillColor: colors.userMarkerCore
                });
              }
            } else if (userHalo) {
              map.removeLayer(userHalo);
              map.removeLayer(userMarker);
              userHalo = null;
              userMarker = null;
            }

            if (previousSelection !== selectedReportId && selectedReportId) {
              var selected = data.reports.find(function (report) {
                return report.id === selectedReportId;
              });
              if (selected) {
                map.setView(
                  [selected.coordinate.latitude, selected.coordinate.longitude],
                  16,
                  { animate: true }
                );
              }
            }
          };

          window.centerCivicMap = function (coordinate) {
            map.setView(
              [coordinate.latitude, coordinate.longitude],
              16,
              { animate: true }
            );
          };

          window.restoreCivicMapViewport = function (viewport) {
            map.setView(
              [viewport.center.latitude, viewport.center.longitude],
              viewport.zoom,
              { animate: false }
            );
          };

          window.retryCivicMapTiles = function () {
            setOffline(false);
            successfulTiles = 0;
            failedTiles = 0;
            lastSuccessfulTileAt = Date.now();
            scheduleOfflineCheck();
            tileLayer.redraw();
          };

          var center = map.getCenter();
          send({
            type: 'map-ready',
            center: {
              latitude: center.lat,
              longitude: center.lng
            },
            zoom: map.getZoom()
          });
        }

        initializeMap();
      })();
    </script>
  </body>
</html>`;

export function createCivicMapHtml(
  leafletCss: string,
  leafletJs: string
): string {
  const safeLeafletJs = leafletJs.replace(/<\/script/gi, '<\\/script');
  return CIVIC_MAP_HTML_TEMPLATE.replace('__LEAFLET_CSS__', leafletCss).replace(
    '__LEAFLET_JS__',
    safeLeafletJs
  );
}
