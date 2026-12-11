const Earth = (() => {
  const radius = 6371008.8;
  const rad = Math.PI / 180;
  const clamp = x => Math.max(-1, Math.min(1, x));

  function vector(a, b) {
    const lat1 = a.lat * rad;
    const lat2 = b.lat * rad;
    const delta = (b.lon - a.lon) * rad;
    const east = Math.cos(lat2) * Math.sin(delta);
    const north = Math.cos(lat1) * Math.sin(lat2) -
      Math.sin(lat1) * Math.cos(lat2) * Math.cos(delta);
    const dot = Math.sin(lat1) * Math.sin(lat2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.cos(delta);
    return {
      metres: radius * Math.atan2(Math.hypot(east, north), dot),
      bearing: (Math.atan2(east, north) / rad + 360) % 360
    };
  }

  function destination(origin, east, north) {
    const angle = Math.hypot(east, north) / radius;
    const bearing = Math.atan2(east, north);
    const lat = origin.lat * rad;
    const resultLat = Math.asin(clamp(Math.sin(lat) * Math.cos(angle) +
      Math.cos(lat) * Math.sin(angle) * Math.cos(bearing)));
    const resultLon = origin.lon + Math.atan2(Math.sin(bearing) * Math.sin(angle) *
      Math.cos(lat), Math.cos(angle) - Math.sin(lat) * Math.sin(resultLat)) / rad;
    return { lat: resultLat / rad, lon: ((resultLon + 540) % 360) - 180 };
  }

  function estimate(points) {
    if (points.length < 3) return { message: 'Record at least three distinct points.' };
    const origin = points[0];
    const local = points.map(point => {
      const { metres, bearing } = vector(origin, point);
      return { x: metres * Math.sin(bearing * rad), y: metres * Math.cos(bearing * rad) };
    });
    const n = local.length;
    const meanX = local.reduce((sum, p) => sum + p.x, 0) / n;
    const meanY = local.reduce((sum, p) => sum + p.y, 0) / n;
    let xx = 0, xy = 0, yy = 0, xq = 0, yq = 0;
    // Each chord's bisector satisfies 2 (Pj − Pi) · C = |Pj|² − |Pi|².
    // Centering gives the same normal equations as summing all pairwise equations.
    for (const p of local) {
      const x = p.x - meanX;
      const y = p.y - meanY;
      const q = (x * x + y * y) / 2;
      xx += x * x;
      xy += x * y;
      yy += y * y;
      xq += x * q;
      yq += y * q;
    }
    const det = xx * yy - xy * xy;
    const major = (xx + yy + Math.hypot(xx - yy, 2 * xy)) / 2;
    const ratio = major > 0 ? Math.sqrt(Math.max(0, det)) / major : 0;
    if (ratio < 0.01) return { message: 'Recorded points lie nearly on a straight line. Add a point off that line to get a stable ELT estimate.' };
    const east = meanX + (yy * xq - xy * yq) / det;
    const north = meanY + (xx * yq - xy * xq) / det;
    const center = destination(origin, east, north);
    const radii = points.map(point => vector(center, point).metres);
    const mean = radii.reduce((sum, value) => sum + value, 0) / n;
    const rms = Math.sqrt(radii.reduce((sum, value) => sum + (value - mean) ** 2, 0) / n);
    return { center, rms, weakGeometry: ratio < 0.15 };
  }

  return { vector, destination, estimate };
})();
