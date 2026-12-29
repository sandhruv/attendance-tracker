import React, {useState} from 'react';
import {ActivityIndicator, Text, TextInput, View} from 'react-native';
import {useQuery} from '@tanstack/react-query';
import {WebView} from 'react-native-webview';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';

import {api} from '../api/client';
import {ErrorState} from '../components/ui';
import type {EmployeeDayRoutes} from '../types/api';
import type {RootStackParamList} from '../navigation/navigationTypes';
import {errorMessage} from '../utils/errors';
import {styles} from '../theme';

function buildRouteHtml(sessions: EmployeeDayRoutes['sessions']): string {
  const data = sessions.map(session => ({
    session_id: session.session_id,
    points: session.points.map(point => ({
      lat: point.latitude,
      lng: point.longitude,
      t: point.timestamp,
      suspicious: point.suspicious,
    })),
  }));
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { height: 100%; margin: 0; background: #e8eef4; }
  .leaflet-control-attribution { font-size: 10px; }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var SESSIONS = ${JSON.stringify(data)};
  var map = L.map('map');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  var bounds = [];
  SESSIONS.forEach(function (session) {
    var n = session.points.length;
    if (!n) { return; }
    var latlngs = session.points.map(function (p) { return [p.lat, p.lng]; });
    if (n > 1) { L.polyline(latlngs, {color: '#2563EB', weight: 4}).addTo(map); }
    session.points.forEach(function (p, i) {
      bounds.push([p.lat, p.lng]);
      var fill = p.suspicious ? '#DC2626' : i === 0 ? '#16A34A' : i === n - 1 ? '#DC2626' : '#2563EB';
      L.circleMarker([p.lat, p.lng], {radius: 7, color: '#ffffff', weight: 2, fillColor: fill, fillOpacity: 1})
        .bindTooltip(new Date(p.t).toLocaleString())
        .addTo(map);
    });
  });
  if (bounds.length) {
    map.fitBounds(bounds, {padding: [30, 30], maxZoom: 16});
  } else {
    map.setView([20.5937, 78.9629], 4);
  }
</script>
</body>
</html>`;
}

type RouteProps = NativeStackScreenProps<RootStackParamList, 'EmployeeRoute'>;

export function EmployeeRouteScreen({route}: RouteProps): React.JSX.Element {
  const today = new Date().toISOString().slice(0, 10);
  const [day, setDay] = useState(today);
  const query = useQuery({
    queryKey: ['hr', 'route', route.params.employeeId, day],
    queryFn: async () =>
      (await api.get<EmployeeDayRoutes>(`/hr/employee-route/${route.params.employeeId}`, {params: {date: day}})).data,
  });
  const points = query.data?.sessions.flatMap(session => session.points) ?? [];

  return (
    <View style={styles.flex}>
      <View style={styles.routeHeader}>
        <Text style={styles.cardTitle}>{route.params.employeeName}</Text>
        <TextInput accessibilityLabel="Route date" onChangeText={setDay} placeholder="YYYY-MM-DD" style={[styles.input, styles.dateInput]} value={day} />
        <Text style={styles.helperText}>Recorded GPS points only; connecting lines do not represent the road travelled.</Text>
      </View>
      {query.isLoading ? (
        <View style={styles.centered}><ActivityIndicator color="#2563EB" /></View>
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => query.refetch().catch(() => undefined)} />
      ) : (
        <>
          <WebView
            originWhitelist={['*']}
            source={{html: buildRouteHtml(query.data?.sessions ?? [])}}
            style={styles.map}
          />
          <Text style={styles.mapFooter}>{points.length ? `${points.length} recorded location(s)` : 'No recorded locations for this date.'}</Text>
        </>
      )}
    </View>
  );
}
