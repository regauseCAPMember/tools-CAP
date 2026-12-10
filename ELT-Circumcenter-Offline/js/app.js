'use strict';

const byId = id => document.getElementById(id);
const storageKey = 'elt-circumcenter-offline.points.v1';
const freshFor = 15000;
let points = [];
let estimate;
let watchId = null;
let fix = null;
let gpsMessage = 'GPS tracking stopped.';

function notice(message) {
  byId('notice').textContent = message;
  byId('notice').hidden = !message;
}

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (!Array.isArray(saved) || !saved.every(p => p && [p.lat, p.lon, p.time, p.accuracy].every(Number.isFinite))) {
    throw new Error('Invalid stored point data');
  }
  points = saved;
} catch {
  notice('Saved points could not be loaded. Check browser storage availability.');
}

function savePoints() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(points));
    return true;
  } catch {
    notice('Browser storage is unavailable. Points are held on this page only.');
    return false;
  }
}

function degrees(value) {
  return String(Math.round(value) % 360).padStart(3, '0') + '° T';
}

function renderLive() {
  const age = fix ? Math.max(0, Date.now() - fix.time) : Infinity;
  const current = fix && age <= freshFor;
  const toELT = current && estimate.center ? Earth.vector(fix, estimate.center) : null;
  byId('track').textContent = current && Number.isFinite(fix.track) ? degrees(fix.track) : '—';
  byId('bearing').textContent = toELT && toELT.metres >= 1 ? degrees(toELT.bearing) : '—';
  byId('distance').textContent = toELT ? (toELT.metres / 1852).toFixed(2) + ' NM' : '—';
  byId('record').disabled = !current;
  const message = current
    ? 'GPS fix ±' + Math.round(fix.accuracy) + ' m · ' + Math.floor(age / 1000) + ' s old'
    : fix ? 'GPS fix is stale. Waiting for a fresh update.' : gpsMessage;
  if (byId('gps').textContent !== message) byId('gps').textContent = message;
}

function renderPoints() {
  estimate = Earth.estimate(points);
  const center = estimate.center;
  byId('location').textContent = center ? center.lat.toFixed(6) + ', ' + center.lon.toFixed(6) : '—';
  byId('precision').textContent = center && points.length > 3 ? estimate.rms.toFixed(1) + ' m' : '—';
  byId('quality').textContent = center ? [
    estimate.weakGeometry ? 'Weak point geometry. The estimate is sensitive to small GPS errors.' : '',
    points.length === 3
      ? 'Three points define the circle. Record a fourth to measure fit.'
      : 'Radial RMS measures circle fit. Actual ELT position error is unknown.'
  ].filter(Boolean).join(' ') : estimate.message;
  byId('count').textContent = '(' + points.length + ')';
  byId('empty').hidden = points.length > 0;
  byId('points-table').hidden = points.length === 0;
  byId('points').replaceChildren(...points.map((point, index) => {
    const row = document.createElement('tr');
    for (const value of [
      new Date(point.time).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, 'Z'),
      point.lat.toFixed(6), point.lon.toFixed(6), '±' + Math.round(point.accuracy) + ' m'
    ]) row.insertCell().textContent = value;
    const button = document.createElement('button');
    button.className = 'delete';
    button.setAttribute('aria-label', 'Delete recorded point ' + (index + 1));
    button.append(byId('trash').content.cloneNode(true));
    button.addEventListener('click', () => {
      points.splice(index, 1);
      if (savePoints()) notice('');
      renderPoints();
      (byId('points').querySelectorAll('button')[Math.min(index, points.length - 1)] ||
        byId('tracking')).focus();
    });
    row.insertCell().append(button);
    return row;
  }));
  renderLive();
}

function stopTracking(message) {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  fix = null;
  gpsMessage = message;
  byId('tracking').textContent = 'Start GPS Tracking';
  renderLive();
}

byId('tracking').addEventListener('click', () => {
  if (watchId !== null) {
    stopTracking('GPS tracking stopped.');
    return;
  }
  if (!window.isSecureContext || !navigator.geolocation) {
    stopTracking('Location needs browser support and an HTTPS or localhost page.');
    return;
  }
  gpsMessage = 'Waiting for a GPS fix…';
  watchId = navigator.geolocation.watchPosition(position => {
    if (watchId === null) return;
    const { latitude, longitude, accuracy, heading } = position.coords;
    fix = { lat: latitude, lon: longitude, accuracy, track: heading, time: position.timestamp };
    renderLive();
  }, error => {
    if (watchId === null) return;
    if (error.code === 1) {
      stopTracking('Location permission denied. Enable location access and start again.');
      return;
    }
    fix = null;
    gpsMessage = 'Waiting for GPS. Keep the app open where the device can receive a fix.';
    renderLive();
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  byId('tracking').textContent = 'Stop GPS Tracking';
  renderLive();
});

byId('record').addEventListener('click', () => {
  if (!fix || Date.now() - fix.time > freshFor) {
    renderLive();
    return;
  }
  if (points.some(point => point.time === fix.time || Earth.vector(point, fix).metres < 1)) {
    notice('This fix duplicates a recorded point. Wait for a different position.');
    return;
  }
  const { lat, lon, accuracy, time } = fix;
  points.push({ lat, lon, accuracy, time });
  if (savePoints()) notice('');
  renderPoints();
});

renderPoints();
setInterval(renderLive, 1000);

async function prepareOffline() {
  const status = byId('offline');
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) {
    status.textContent = 'Use HTTPS or localhost to enable offline reopening.';
    return;
  }
  try {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
    const check = () => {
      if (navigator.serviceWorker.controller) status.textContent = 'Ready to reopen offline';
    };
    navigator.serviceWorker.addEventListener('controllerchange', check);
    check();
    if (!navigator.serviceWorker.controller) status.textContent = 'Reload once online to finish offline setup.';
  } catch {
    status.textContent = 'Offline setup failed. Reopen online to retry.';
  }
}

prepareOffline();
