const $ = id => document.getElementById(id);
window.__SAKINAT_ALRAHMAN_BUILD__ = 'qibla-glow-20261204-2';
const KAABA = { lat: 21.4225, lon: 39.8262 };
const PRAYERS = [
  { key: "Fajr", name: "الفجر", icon: "🌙" },
  { key: "Dhuhr", name: "الظهر", icon: "☀️" },
  { key: "Asr", name: "العصر", icon: "🌤️" },
  { key: "Maghrib", name: "المغرب", icon: "🌅" },
  { key: "Isha", name: "العشاء", icon: "🌃" }
];
let latitude = null, longitude = null, prayerTimes = [], nextPrayer = null;
let qiblaBearing = null, deviceHeading = null, countdownTimer = null;
let adhkarMode = "morning", adhanObjectUrl = null, notifiedKeys = new Set();
const STORAGE = "alqibla-settings-v2";
let settings = JSON.parse(localStorage.getItem(STORAGE) || "{}");
let quranSurahs = [];
let quranReciters = [];
let selectedMoshaf = null;
let selectedTimingRead = null;
let timingReadsPromise = null;
let timingReadsCatalog = [];
let reciterSearchTimer = null;
let surahSearchTimer = null;
let recitersLoadFailed = false, surahsLoadFailed = false;


// ضع App ID الذي تحصل عليه من لوحة OneSignal بعد إنشاء التطبيق هناك.
// اتركه كما هو الآن؛ التطبيق سيظل يعمل بإشعارات المتصفح العادية أثناء فتحه.
const ONESIGNAL_APP_ID = "PUT-YOUR-ONESIGNAL-APP-ID-HERE";
const oneSignalConfigured = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ONESIGNAL_APP_ID);
let oneSignalInitStarted = false;

function callOneSignal(callback) {
  return new Promise((resolve, reject) => {
    if (!oneSignalConfigured || !window.OneSignalDeferred) {
      reject(new Error("OneSignal is not configured yet"));
      return;
    }
    window.OneSignalDeferred.push(async OneSignal => {
      try { resolve(await callback(OneSignal)); }
      catch (error) { reject(error); }
    });
  });
}

function initializeOneSignal() {
  if (!oneSignalConfigured || oneSignalInitStarted) return;
  oneSignalInitStarted = true;
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async OneSignal => {
    try {
      await OneSignal.init({
        appId: ONESIGNAL_APP_ID,
        serviceWorkerPath: "OneSignalSDKWorker.js",
        serviceWorkerParam: { scope: "/" },
        notifyButton: { enable: false }
      });
      console.info("OneSignal initialized");
    } catch (error) {
      console.error("OneSignal initialization failed", error);
      toast("تعذر تهيئة خدمة الإشعارات؛ راجع إعداد OneSignal");
    }
  });
}

async function showAppNotification(title, body) {
  const options = { body, icon: "icon.svg", badge: "icon.svg", dir: "rtl", lang: "ar" };
  try {
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(title, options);
      return;
    }
  } catch (error) { console.warn("Service worker notification failed", error); }
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, options);
  }
}


function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 3000);
}
function saveSettings() { localStorage.setItem(STORAGE, JSON.stringify(settings)); }
function applyTheme(theme) {
  document.body.classList.toggle("light", theme === "light");
  $("themeSelect").value = theme;
  $("themeBtn").textContent = theme === "light" ? "☾" : "☀";
  document.querySelector('meta[name="theme-color"]').content = theme === "light" ? "#f3f1e9" : "#071c18";
}
// WMM2025: NOAA/NCEI World Magnetic Model coefficients (valid 2025.0–2030.0).
// Coefficients are public-domain U.S. Government data; the implementation below
// evaluates the degree/order 12 spherical-harmonic model locally (no API key/network).
const WMM2025_COEFFICIENTS = `1 0 -29351.8 0 12 0
1 1 -1410.8 4545.4 9.7 -21.5
2 0 -2556.6 0 -11.6 0
2 1 2951.1 -3133.6 -5.2 -27.7
2 2 1649.3 -815.1 -8 -12.1
3 0 1361 0 -1.3 0
3 1 -2404.1 -56.6 -4.2 4
3 2 1243.8 237.5 0.4 -0.3
3 3 453.6 -549.5 -15.6 -4.1
4 0 895 0 -1.6 0
4 1 799.5 278.6 -2.4 -1.1
4 2 55.7 -133.9 -6 4.1
4 3 -281.1 212 5.6 1.6
4 4 12.1 -375.6 -7 -4.4
5 0 -233.2 0 0.6 0
5 1 368.9 45.4 1.4 -0.5
5 2 187.2 220.2 0 2.2
5 3 -138.7 -122.9 0.6 0.4
5 4 -142 43 2.2 1.7
5 5 20.9 106.1 0.9 1.9
6 0 64.4 0 -0.2 0
6 1 63.8 -18.4 -0.4 0.3
6 2 76.9 16.8 0.9 -1.6
6 3 -115.7 48.8 1.2 -0.4
6 4 -40.9 -59.8 -0.9 0.9
6 5 14.9 10.9 0.3 0.7
6 6 -60.7 72.7 0.9 0.9
7 0 79.5 0 0 0
7 1 -77 -48.9 -0.1 0.6
7 2 -8.8 -14.4 -0.1 0.5
7 3 59.3 -1 0.5 -0.8
7 4 15.8 23.4 -0.1 0
7 5 2.5 -7.4 -0.8 -1
7 6 -11.1 -25.1 -0.8 0.6
7 7 14.2 -2.3 0.8 -0.2
8 0 23.2 0 -0.1 0
8 1 10.8 7.1 0.2 -0.2
8 2 -17.5 -12.6 0 0.5
8 3 2 11.4 0.5 -0.4
8 4 -21.7 -9.7 -0.1 0.4
8 5 16.9 12.7 0.3 -0.5
8 6 15 0.7 0.2 -0.6
8 7 -16.8 -5.2 0 0.3
8 8 0.9 3.9 0.2 0.2
9 0 4.6 0 0 0
9 1 7.8 -24.8 -0.1 -0.3
9 2 3 12.2 0.1 0.3
9 3 -0.2 8.3 0.3 -0.3
9 4 -2.5 -3.3 -0.3 0.3
9 5 -13.1 -5.2 0 0.2
9 6 2.4 7.2 0.3 -0.1
9 7 8.6 -0.6 -0.1 -0.2
9 8 -8.7 0.8 0.1 0.4
9 9 -12.9 10 -0.1 0.1
10 0 -1.3 0 0.1 0
10 1 -6.4 3.3 0 0
10 2 0.2 0 0.1 0
10 3 2 2.4 0.1 -0.2
10 4 -1 5.3 0 0.1
10 5 -0.6 -9.1 -0.3 -0.1
10 6 -0.9 0.4 0 0.1
10 7 1.5 -4.2 -0.1 0
10 8 0.9 -3.8 -0.1 -0.1
10 9 -2.7 0.9 0 0.2
10 10 -3.9 -9.1 0 0
11 0 2.9 0 0 0
11 1 -1.5 0 0 0
11 2 -2.5 2.9 0 0.1
11 3 2.4 -0.6 0 0
11 4 -0.6 0.2 0 0.1
11 5 -0.1 0.5 -0.1 0
11 6 -0.6 -0.3 0 0
11 7 -0.1 -1.2 0 0.1
11 8 1.1 -1.7 -0.1 0
11 9 -1 -2.9 -0.1 0
11 10 -0.2 -1.8 -0.1 0
11 11 2.6 -2.3 -0.1 0
12 0 -2 0 0 0
12 1 -0.2 -1.3 0 0
12 2 0.3 0.7 0 0
12 3 1.2 1 0 -0.1
12 4 -1.3 -1.4 0 0.1
12 5 0.6 0 0 0
12 6 0.6 0.6 0.1 0
12 7 0.5 -0.1 0 0
12 8 -0.1 0.8 0 0
12 9 -0.4 0.1 0 0
12 10 -0.2 -1 -0.1 0
12 11 -1.3 0.1 0 0
12 12 -0.7 0.2 -0.1 -0.1`;
function createWMM2025Declination() {
  const N = 12;
  const zeroRow = () => Array(N + 1).fill(0);
  const matrix = () => Array.from({ length: N + 1 }, zeroRow);
  const c = matrix(), cd = matrix(), k = matrix(), snorm = matrix();
  for (const line of WMM2025_COEFFICIENTS.trim().split(/\n/)) {
    const [n, m, g, h, dg, dh] = line.trim().split(/\s+/).map(Number);
    c[m][n] = g; cd[m][n] = dg;
    if (m !== 0) { c[n][m - 1] = h; cd[n][m - 1] = dh; }
  }
  snorm[0][0] = 1;
  for (let n = 1; n <= N; n++) {
    snorm[0][n] = snorm[0][n - 1] * (2 * n - 1) / n;
    let j = 2;
    for (let m = 0; m <= n; m++) {
      k[m][n] = (((n - 1) * (n - 1)) - (m * m)) / ((2 * n - 1) * (2 * n - 3));
      if (m > 0) {
        const factor = ((n - m + 1) * j) / (n + m);
        snorm[m][n] = snorm[m - 1][n] * Math.sqrt(factor);
        j = 1;
        c[n][m - 1] *= snorm[m][n];
        cd[n][m - 1] *= snorm[m][n];
      }
      c[m][n] *= snorm[m][n];
      cd[m][n] *= snorm[m][n];
    }
  }
  k[1][1] = 0;

  return function magneticDeclination(lat, lon, date = new Date()) {
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      throw new Error("إحداثيات غير صالحة لحساب الانحراف المغناطيسي");
    }
    const year = date.getUTCFullYear();
    if (year < 2025 || year >= 2030) throw new Error("نموذج WMM2025 صالح من 2025 إلى نهاية 2029");
    const daysInYear = 365 + ((((year % 400) === 0) || ((year % 4) === 0 && (year % 100) > 0)) ? 1 : 0);
    const decimalYear = year + (date.getTime() - Date.UTC(year, 0, 1)) / (daysInYear * 86400000);
    const dt = decimalYear - 2025;
    const rad = Math.PI / 180;
    const rlat = lat * rad, rlon = lon * rad;
    const srlon = Math.sin(rlon), srlat = Math.sin(rlat);
    const crlon = Math.cos(rlon), crlat = Math.cos(rlat);
    const srlat2 = srlat * srlat, crlat2 = crlat * crlat;
    const a = 6378.137, b = 6356.7523142, re = 6371.2;
    const a2 = a * a, b2 = b * b, c2 = a2 - b2;
    const a4 = a2 * a2, b4 = b2 * b2, c4 = a4 - b4;
    const q = Math.sqrt(a2 - c2 * srlat2);
    const q2 = (a2 / b2) ** 2;
    const ct = srlat / Math.sqrt(q2 * crlat2 + srlat2);
    const st = Math.sqrt(Math.max(0, 1 - ct * ct));
    const r2 = (a4 - c4 * srlat2) / (q * q);
    const r = Math.sqrt(r2);
    const d = Math.sqrt(a2 * crlat2 + b2 * srlat2);
    const ca = d / r;
    const sa = c2 * crlat * srlat / (r * d);
    const sp = zeroRow(), cp = zeroRow(), p = matrix(), dp = matrix(), pp = zeroRow();
    sp[1] = srlon; cp[1] = crlon; cp[0] = 1; p[0][0] = 1; pp[0] = 1;
    for (let m = 2; m <= N; m++) {
      sp[m] = sp[1] * cp[m - 1] + cp[1] * sp[m - 1];
      cp[m] = cp[1] * cp[m - 1] - sp[1] * sp[m - 1];
    }
    const aor = re / r;
    let ar = aor * aor, br = 0, bt = 0, bp = 0, bpp = 0;
    const fn = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
    const fm = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    for (let n = 1; n <= N; n++) {
      ar *= aor;
      for (let m = 0; m <= n; m++) {
        if (n === m) {
          p[m][n] = st * p[m - 1][n - 1];
          dp[m][n] = st * dp[m - 1][n - 1] + ct * p[m - 1][n - 1];
        } else if (n === 1 && m === 0) {
          p[m][n] = ct * p[m][n - 1];
          dp[m][n] = ct * dp[m][n - 1] - st * p[m][n - 1];
        } else if (n > 1 && n !== m) {
          if (m > n - 2) { p[m][n - 2] = 0; dp[m][n - 2] = 0; }
          p[m][n] = ct * p[m][n - 1] - k[m][n] * p[m][n - 2];
          dp[m][n] = ct * dp[m][n - 1] - st * p[m][n - 1] - k[m][n] * dp[m][n - 2];
        }
        const g = c[m][n] + dt * cd[m][n];
        const h = m !== 0 ? c[n][m - 1] + dt * cd[n][m - 1] : 0;
        const par = ar * p[m][n];
        const temp1 = m === 0 ? g * cp[m] : g * cp[m] + h * sp[m];
        const temp2 = m === 0 ? g * sp[m] : g * sp[m] - h * cp[m];
        bt -= ar * temp1 * dp[m][n];
        bp += fm[m] * temp2 * par;
        br += fn[n] * temp1 * par;
        if (st === 0 && m === 1) {
          pp[n] = n === 1 ? pp[n - 1] : ct * pp[n - 1] - k[m][n] * pp[n - 2];
          bpp += fm[m] * temp2 * ar * pp[n];
        }
      }
    }
    bp = st === 0 ? bpp : bp / st;
    const bx = -bt * ca - br * sa;
    return Math.atan2(bp, bx) / rad; // east-positive magnetic declination
  };
}
const getWMM2025Declination = createWMM2025Declination();
let locationAccuracyMeters = null;
let locationIsPrecise = false;
let magneticDeclination = null;
let compassStableSamples = 0;
let lastSmoothedHeading = null;
let sensorAccuracyDegrees = null;
let maxAllowedQiblaErrorMeters = null;
let compassListening = false;
let compassAutoStartTried = false;
let compassPermissionGestureUsed = false;
const norm360 = value => ((value % 360) + 360) % 360;
const signedAngle = value => ((value + 540) % 360) - 180;
function rad(n) { return n * Math.PI / 180; }
function calculateQibla(lat, lon) {
  const lat1 = rad(lat), lat2 = rad(KAABA.lat), deltaLon = rad(KAABA.lon - lon);
  const y = Math.sin(deltaLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon);
  return norm360(Math.atan2(y, x) * 180 / Math.PI);
}
function distanceToKaaba(lat, lon) {
  const dLat = rad(KAABA.lat - lat), dLon = rad(KAABA.lon - lon);
  const a = Math.sin(dLat/2)**2 + Math.cos(rad(lat))*Math.cos(rad(KAABA.lat))*Math.sin(dLon/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
function compassDirection(deg) {
  return ["شمال","شمال شرق","شرق","جنوب شرق","جنوب","جنوب غرب","غرب","شمال غرب"][Math.round(deg/45)%8];
}
function clearCompassHeading(message = "فعّل مستشعر البوصلة") {
  deviceHeading = null;
  lastSmoothedHeading = null;
  compassStableSamples = 0;
  sensorAccuracyDegrees = null;
  const needle = $("needle");
  if (needle) { needle.style.transform = "rotate(0deg)"; needle.style.opacity = "0.25"; }
  const rose = $("compassRose");
  if (rose) { rose.style.transform = "rotate(0deg)"; rose.style.opacity = "0.38"; }
  const status = $("compassStatus");
  if (status) { status.textContent = message; status.classList.remove("qibla-aligned"); }
  const compass = document.querySelector(".compass");
  if (compass) compass.classList.remove("qibla-aligned");
}
function updateQibla() {
  if (latitude == null || longitude == null) {
    qiblaBearing = null; magneticDeclination = null;
    $("qiblaAngle").textContent = "—°";
    $("qiblaDirection").textContent = "غير متاح";
    $("qiblaDistance").textContent = "—";
    clearCompassHeading("حدّد موقعك أولًا");
    return;
  }
  $("qiblaDistance").textContent = Math.round(distanceToKaaba(latitude, longitude)).toLocaleString("ar-EG") + " كم";
  if (!locationIsPrecise) {
    qiblaBearing = null; magneticDeclination = null;
    $("qiblaAngle").textContent = "غير متاح";
    $("qiblaDirection").textContent = "الموقع غير دقيق";
    if (Number.isFinite(locationAccuracyMeters)) {
      $("coordinatesText").textContent = `${latitude.toFixed(5)}, ${longitude.toFixed(5)} — دقة GPS ±${Math.round(locationAccuracyMeters)}م؛ المطلوب ±${Math.round(maxAllowedQiblaErrorMeters)}م أو أفضل`;
    }
    clearCompassHeading("يلزم موقع GPS أدق للقبلة");
    return;
  }
  try {
    magneticDeclination = getWMM2025Declination(latitude, longitude, new Date());
    qiblaBearing = calculateQibla(latitude, longitude);
    $("qiblaAngle").textContent = Math.round(qiblaBearing) + "°";
    $("qiblaDirection").textContent = compassDirection(qiblaBearing);
    const declinationLabel = magneticDeclination >= 0
      ? `تصحيح الشمال المغناطيسي: +${magneticDeclination.toFixed(2)}° شرقًا (WMM2025)`
      : `تصحيح الشمال المغناطيسي: ${magneticDeclination.toFixed(2)}° غربًا (WMM2025)`;
    $("coordinatesText").textContent = `${latitude.toFixed(5)}, ${longitude.toFixed(5)} — دقة GPS ±${Math.round(locationAccuracyMeters)}م — ${declinationLabel}`;
    if (deviceHeading == null) clearCompassHeading("جاهزة — فعّل مستشعر البوصلة");
    else updateNeedle();
  } catch (error) {
    console.error("WMM2025 calculation failed", error);
    qiblaBearing = null; magneticDeclination = null;
    $("qiblaAngle").textContent = "غير متاح";
    $("qiblaDirection").textContent = "تعذر التصحيح";
    clearCompassHeading("تعذر حساب التصحيح المغناطيسي");
  }
}
function updateNeedle() {
  const needle = $("needle");
  const status = $("compassStatus");
  if (!needle || !status) return;
  if (qiblaBearing == null || deviceHeading == null) {
    needle.style.transform = "rotate(0deg)";
    needle.style.opacity = "0.25";
    if (qiblaBearing == null) status.textContent = "يلزم موقع GPS دقيق";
    return;
  }
  const delta = signedAngle(qiblaBearing - deviceHeading);
  const rose = $("compassRose");
  if (rose) {
    // Rotate the compass rose opposite to the phone's true heading.
    // The Qibla needle then points at the correct relative angle on the screen.
    rose.style.transform = `rotate(${-deviceHeading}deg)`;
    rose.style.opacity = "1";
  }
  needle.style.opacity = "1";
  needle.style.transform = `rotate(${delta}deg)`;
  const goodAccuracy = sensorAccuracyDegrees == null || (sensorAccuracyDegrees >= 0 && sensorAccuracyDegrees <= 8);
  const aligned = Math.abs(delta) <= 4 && compassStableSamples >= 5 && goodAccuracy;
  const compass = document.querySelector(".compass");
  if (aligned) {
    status.textContent = "✓ أنت تواجه القبلة — هذا هو الاتجاه الصحيح";
    status.classList.add("qibla-aligned");
    if (compass) compass.classList.add("qibla-aligned");
  } else {
    status.classList.remove("qibla-aligned");
    if (compass) compass.classList.remove("qibla-aligned");
    if (Math.abs(delta) <= 4 && compassStableSamples < 5) {
      status.textContent = "ثبّت الهاتف لحظة للمعايرة";
    } else if (Math.abs(delta) <= 4 && !goodAccuracy) {
      status.textContent = "دقة الحساس ضعيفة — عاير البوصلة";
    } else {
      status.textContent = delta > 0
        ? `لف يمين ${Math.round(Math.abs(delta))}°`
        : `لف شمال ${Math.round(Math.abs(delta))}°`;
    }
  }
}
function setLocation(lat, lon, label, accuracyMeters) {
  latitude = Number(lat); longitude = Number(lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude)>90 || Math.abs(longitude)>180) {
    throw new Error("إحداثيات غير صالحة");
  }
  locationAccuracyMeters = accuracyMeters == null ? null : Number(accuracyMeters);
  const distanceMeters = distanceToKaaba(latitude, longitude) * 1000;
  // Keep estimated position-related bearing uncertainty below about 0.25°,
  // with a 1 km cap; near the Kaaba this automatically demands tighter GPS accuracy.
  maxAllowedQiblaErrorMeters = Math.min(1000, Math.max(1, distanceMeters * Math.tan(rad(0.25))));
  locationIsPrecise = Number.isFinite(locationAccuracyMeters) && locationAccuracyMeters >= 0 &&
    locationAccuracyMeters <= maxAllowedQiblaErrorMeters;
  const accuracyText = Number.isFinite(locationAccuracyMeters)
    ? ` — دقة GPS ±${Math.round(locationAccuracyMeters)}م`
    : "";
  $("locationText").textContent = "📍 " + label + accuracyText;
  $("coordinatesText").textContent = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}${accuracyText}`;
  updateQibla();
  const map = $("qiblaMap");
  if (map && !$("qiblaMapWrap").hidden) {
    const pad = 0.12;
    const bbox = [longitude-pad, latitude-pad, longitude+pad, latitude+pad].join("%2C");
    map.src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`;
  }
  loadPrayerTimes();
  if (!locationIsPrecise) {
    toast("موقع GPS غير دقيق بما يكفي لتأكيد القبلة. فعّل دقة الموقع العالية وحاول مجددًا.");
  } else {
    maybeAutoStartCompass();
  }
}
async function getLocation() {
  if (window.__qiblaCompassHandler) {
    window.removeEventListener("deviceorientation", window.__qiblaCompassHandler, true);
    window.removeEventListener("deviceorientationabsolute", window.__qiblaCompassHandler, true);
    window.__qiblaCompassHandler = null;
    compassListening = false;
  }
  compassAutoStartTried = false;
  compassPermissionGestureUsed = false;
  clearCompassHeading("جارٍ تحديد موقع GPS...");
  $("locationText").textContent = "جارٍ تحديد موقع GPS بدقة...";
  if (!navigator.geolocation) {
    await getLocationByIPForPrayerTimes();
    return;
  }
  navigator.geolocation.getCurrentPosition(position => {
    try {
      setLocation(position.coords.latitude, position.coords.longitude,
        "موقع الجهاز GPS", position.coords.accuracy);
    } catch (error) {
      console.error(error);
      latitude = longitude = null; locationIsPrecise = false; updateQibla();
      $("locationText").textContent = "تعذر قراءة موقع الجهاز";
      $("coordinatesText").textContent = "تحقق من إذن الموقع ثم حاول مجددًا";
      toast("تعذر تحديد موقع دقيق");
    }
  }, async error => {
    console.warn("Precise geolocation unavailable", error);
    await getLocationByIPForPrayerTimes();
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
}
async function getLocationByIPForPrayerTimes() {
  try {
    const response = await fetch("https://ipapi.co/json/");
    if (!response.ok) throw new Error("تعذر تحديد موقع تقريبي عبر الإنترنت");
    const data = await response.json();
    if (!Number.isFinite(Number(data.latitude)) || !Number.isFinite(Number(data.longitude))) {
      throw new Error("بيانات الموقع التقريبي غير صالحة");
    }
    // IP city-level location is used for prayer-time estimates only, never for qibla direction.
    setLocation(data.latitude, data.longitude,
      `موقع تقريبي للمواقيت فقط (${data.city || data.country_name || "عبر الإنترنت"})`, null);
    toast("المواقيت تقريبية. البوصلة متوقفة حتى تسمح بموقع GPS الدقيق.");
  } catch (error) {
    console.error(error);
    latitude = longitude = null;
    locationAccuracyMeters = null;
    locationIsPrecise = false;
    magneticDeclination = null;
    qiblaBearing = null;
    $("locationText").textContent = "تعذر تحديد الموقع";
    $("coordinatesText").textContent = "اسمح بموقع GPS الدقيق ثم اضغط تحديث";
    $("qiblaAngle").textContent = "غير متاح";
    $("qiblaDirection").textContent = "فعّل الموقع";
    $("qiblaDistance").textContent = "—";
    maxAllowedQiblaErrorMeters = null;
    clearCompassHeading("يلزم السماح بموقع GPS الدقيق");
    toast("تعذر تحديد الموقع. لن نعرض اتجاه قبلة غير مؤكد.");
  }
}
// يستخدم التطبيق المنطقة الزمنية التي يعيدها خادم المواقيت لإحداثيات GPS؛
// وبذلك تعمل حسابات اليوم والعدّ التنازلي في المدن حول العالم، وليس القاهرة فقط.
let prayerTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
function prayerZoneParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: prayerTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(x => x.type !== "literal").map(x => [x.type, Number(x.value)]));
}
function prayerZonedDateTimeToDate(year, monthIndex, dayOfMonth, hour, minute) {
  const targetUtc = Date.UTC(year, monthIndex, dayOfMonth, hour, minute, 0);
  let guess = targetUtc;
  for (let i = 0; i < 4; i++) {
    const shown = prayerZoneParts(new Date(guess));
    const shownUtc = Date.UTC(shown.year, shown.month - 1, shown.day, shown.hour, shown.minute, shown.second);
    const correction = targetUtc - shownUtc;
    guess += correction;
    if (Math.abs(correction) < 1000) break;
  }
  return new Date(guess);
}
function timeToDate(baseDate, hhmm) {
  const [hour, minute] = hhmm.split(":").map(Number);
  const day = prayerZoneParts(baseDate);
  return prayerZonedDateTimeToDate(day.year, day.month - 1, day.day, hour, minute);
}
function prayerDateStamp(date) {
  const p = prayerZoneParts(date);
  return `${String(p.day).padStart(2,"0")}-${String(p.month).padStart(2,"0")}-${p.year}`;
}
function prayerDayOffset(date, offset) {
  const p = prayerZoneParts(date);
  return prayerZonedDateTimeToDate(p.year, p.month - 1, p.day + offset, 12, 0);
}
function samePrayerDate(a, b) { return prayerDateStamp(a) === prayerDateStamp(b); }
function cleanTime(value) { return String(value).match(/\d{1,2}:\d{2}/)?.[0] || "00:00"; }
function displayTime(hhmm) {
  const [h,m] = hhmm.split(":").map(Number);
  return `${h%12 || 12}:${String(m).padStart(2,"0")} ${h>=12?"م":"ص"}`;
}
async function fetchTimings(date) {
  const method = $("methodSelect").value;
  let stamp = prayerDateStamp(date);
  const request = async requestedStamp => {
    const url = `https://api.aladhan.com/v1/timings/${requestedStamp}?latitude=${latitude}&longitude=${longitude}&method=${method}`;
    const res = await fetch(url); if (!res.ok) throw new Error("Prayer API error");
    const json = await res.json(); if (json.code !== 200) throw new Error("Prayer timings unavailable");
    return json.data;
  };
  let data = await request(stamp);
  const locationZone = data.meta?.timezone;
  if (typeof locationZone === "string" && locationZone && locationZone !== prayerTimeZone) {
    prayerTimeZone = locationZone;
    const locationStamp = prayerDateStamp(date);
    if (locationStamp !== stamp) data = await request(locationStamp);
  }
  return data.timings;
}
async function loadPrayerTimes() {
  if (latitude == null) return;
  try {
    const data = await fetchTimings(new Date());
    prayerTimes = PRAYERS.map(p => ({...p, time: cleanTime(data[p.key])}));
    $("todayDate").textContent = new Date().toLocaleDateString("ar-EG",{weekday:"long",day:"numeric",month:"long",timeZone:prayerTimeZone});
    renderPrayerList(); await updateNextPrayer(); startCountdown();
  } catch(e) {
    console.error(e); $("prayerList").innerHTML = '<div class="empty">تعذر تحميل المواقيت. تحقق من الإنترنت.</div>';
    toast("لم نتمكن من تحميل مواقيت الصلاة");
  }
}
function renderPrayerList() {
  $("prayerList").innerHTML = prayerTimes.map(p => `<div class="prayer-row" id="row-${p.key}"><div class="prayer-label"><span class="prayer-icon">${p.icon}</span><span>${p.name}</span></div><span class="prayer-time">${displayTime(p.time)}</span></div>`).join("");
}
async function updateNextPrayer() {
  if (!prayerTimes.length) return;
  const now = new Date(); let upcoming = null;
  for (const p of prayerTimes) {
    const date = timeToDate(now,p.time);
    if (date > now) { upcoming = {...p,date}; break; }
  }
  if (!upcoming) {
    const tomorrow = prayerDayOffset(now, 1);
    const data = await fetchTimings(tomorrow);
    upcoming = {...PRAYERS[0],time:cleanTime(data.Fajr),date:timeToDate(tomorrow,cleanTime(data.Fajr))};
  }
  nextPrayer = upcoming;
  $("nextPrayerName").textContent = "صلاة " + upcoming.name;
  $("nextPrayerDate").textContent = "موعد الصلاة: " + displayTime(upcoming.time);
  document.querySelectorAll(".prayer-row").forEach(el=>el.classList.remove("active"));
  const row = $("row-"+upcoming.key); if (row && samePrayerDate(upcoming.date, now)) row.classList.add("active");
}
async function tickCountdown() {
  if (!nextPrayer) return;
  const now = new Date(); let diff = nextPrayer.date - now;
  if (diff <= 0) { await updateNextPrayer(); return; }
  const sec = Math.floor(diff/1000), h=Math.floor(sec/3600), m=Math.floor(sec%3600/60), s=sec%60;
  $("countdown").textContent = [h,m,s].map(v=>String(v).padStart(2,"0")).join(":");
  const previous = [...prayerTimes].map(p=>({...p,date:timeToDate(now,p.time)})).filter(p=>p.date<=now).pop();
  let start;
  if (previous) start=previous.date;
  else { const y=new Date(now); y.setDate(y.getDate()-1); start=timeToDate(y,prayerTimes[4].time); }
  const pct=Math.max(0,Math.min(100,(now-start)/(nextPrayer.date-start)*100));
  $("progressBar").style.width=pct+"%"; $("progressPercent").textContent=Math.floor(pct)+"%";
  checkPrayerReminder(now);
}
function startCountdown() { clearInterval(countdownTimer); tickCountdown(); countdownTimer=setInterval(tickCountdown,1000); }
function checkPrayerReminder(now) {
  for (const p of prayerTimes) {
    const d = timeToDate(now, p.time);
    const key = `${prayerDateStamp(now)}-${p.key}`;
    const mins = (d - now) / 60000;

    // تذكير قبل الصلاة بعشر دقائق
    if ($("notificationsToggle").checked &&
        "Notification" in window && Notification.permission === "granted" &&
        mins > 9.5 && mins <= 10.5 && !notifiedKeys.has("before-" + key)) {
      notifiedKeys.add("before-" + key);
      showAppNotification("سكينة الرحمن | SAKINAT ALRAHMAN", `باقي 10 دقائق على صلاة ${p.name}`);
    }

    // تنبيه عند دخول وقت الصلاة، مع تشغيل الأذان التلقائي فقط إذا كانت الميزة مفعلة
    if (samePrayerDate(now, d) &&
        now.getHours() === d.getHours() &&
        now.getMinutes() === d.getMinutes() &&
        !notifiedKeys.has("adhan-" + key)) {
      notifiedKeys.add("adhan-" + key);
      if ($("notificationsToggle").checked &&
          "Notification" in window && Notification.permission === "granted") {
        showAppNotification("حان وقت الصلاة", `حان الآن موعد صلاة ${p.name}`);
      }
      if (isAdhanEnabled()) {
        playConfiguredAdhan(false);
      }
    }
  }
}
async function enableNotifications() {
  if (!("Notification" in window)) {
    toast("المتصفح لا يدعم الإشعارات");
    $("notificationsToggle").checked = false;
    return;
  }
  try {
    if (oneSignalConfigured) {
      initializeOneSignal();
      const granted = await callOneSignal(async OneSignal => {
        const permission = await OneSignal.Notifications.requestPermission();
        if (permission) await OneSignal.User.PushSubscription.optIn();
        return permission;
      });
      if (granted) {
        settings.notifications = true; saveSettings();
        toast("تم السماح بالإشعارات والاشتراك في التنبيهات");
      } else {
        $("notificationsToggle").checked = false;
        toast("لم يتم السماح بالإشعارات");
      }
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      settings.notifications = true; saveSettings();
      toast("تم تفعيل إشعارات الاختبار؛ التنبيهات التلقائية تعمل أثناء فتح التطبيق حاليًا");
    } else {
      $("notificationsToggle").checked = false;
      toast("لم يتم السماح بالإشعارات");
    }
  } catch (error) {
    console.error(error);
    $("notificationsToggle").checked = false;
    toast("تعذر تفعيل الإشعارات؛ تأكد من HTTPS وإعداد OneSignal");
  }
}
function maybeAutoStartCompass() {
  if (!locationIsPrecise || qiblaBearing == null || compassListening || compassAutoStartTried) return;
  if (!("DeviceOrientationEvent" in window)) {
    $("compassStatus").textContent = "مستشعر البوصلة غير مدعوم على هذا الجهاز";
    return;
  }
  // iOS Safari requires requestPermission() inside a real user gesture.
  if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
    $("compassStatus").textContent = "جاهزة — سيبدأ الحساس بعد أول لمسة للسماح به";
    return;
  }
  compassAutoStartTried = true;
  enableCompass().catch(error => console.warn("Automatic compass start:", error));
}
async function enableCompass() {
  if (compassListening) return;
  if (!window.isSecureContext) { toast("افتح التطبيق عبر HTTPS لتفعيل البوصلة"); return; }
  if (!locationIsPrecise || qiblaBearing == null || magneticDeclination == null) {
    toast("لا يمكن تشغيل البوصلة قبل الحصول على موقع GPS دقيق وتصحيح الشمال المغناطيسي");
    return;
  }
  if (!("DeviceOrientationEvent" in window)) {
    toast("هذا الجهاز أو المتصفح لا يدعم مستشعر البوصلة الحقيقي"); return;
  }
  try {
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      const permission = await DeviceOrientationEvent.requestPermission();
      if (permission !== "granted") throw new Error("permission");
    }
    if (window.__qiblaCompassHandler) {
      window.removeEventListener("deviceorientation", window.__qiblaCompassHandler, true);
      window.removeEventListener("deviceorientationabsolute", window.__qiblaCompassHandler, true);
    }
    let received = false;
    let lastRawHeading = null;
    lastSmoothedHeading = null;
    compassStableSamples = 0;
    deviceHeading = null;
    sensorAccuracyDegrees = null;
    const handler = event => {
      let magneticHeading = null;
      let reportedAccuracy = null;
      if (typeof event.webkitCompassHeading === "number" &&
          Number.isFinite(event.webkitCompassHeading) &&
          event.webkitCompassHeading >= 0 && event.webkitCompassHeading < 360) {
        magneticHeading = event.webkitCompassHeading;
        if (typeof event.webkitCompassAccuracy === "number") {
          reportedAccuracy = event.webkitCompassAccuracy;
          if (reportedAccuracy < 0 || reportedAccuracy > 30) return;
        }
      } else if (typeof event.alpha === "number" && Number.isFinite(event.alpha) &&
                 (event.absolute === true || event.type === "deviceorientationabsolute")) {
        // W3C: compass heading = 360 - alpha. The screen angle converts
        // the device's natural (usually portrait) frame to the current screen top.
        const screenAngle = Number(screen.orientation?.angle ?? window.orientation ?? 0) || 0;
        magneticHeading = norm360(360 - event.alpha + screenAngle);
      }
      // Alpha غير المطلق لا يحدد اتجاهًا حقيقيًا، لذلك يُرفض تمامًا.
      if (magneticHeading == null || !Number.isFinite(magneticHeading)) return;
      received = true;
      sensorAccuracyDegrees = reportedAccuracy;
      // WMM declination is east-positive: true heading = magnetic heading + declination.
      const trueHeading = norm360(magneticHeading + magneticDeclination);
      if (lastRawHeading != null && Math.abs(signedAngle(trueHeading - lastRawHeading)) <= 3) {
        compassStableSamples = Math.min(compassStableSamples + 1, 20);
      } else {
        compassStableSamples = 0;
      }
      lastRawHeading = trueHeading;
      if (lastSmoothedHeading == null) lastSmoothedHeading = trueHeading;
      else lastSmoothedHeading = norm360(lastSmoothedHeading + signedAngle(trueHeading - lastSmoothedHeading) * 0.28);
      deviceHeading = lastSmoothedHeading;
      updateNeedle();
    };
    window.__qiblaCompassHandler = handler;
    window.addEventListener("deviceorientation", handler, true);
    window.addEventListener("deviceorientationabsolute", handler, true);
    compassListening = true;
    $("compassStatus").textContent = "في انتظار مستشعر الشمال المغناطيسي...";
    $("needle").style.opacity = "0.25";
    if (window.__qiblaCompassTimeout) clearTimeout(window.__qiblaCompassTimeout);
    window.__qiblaCompassTimeout = setTimeout(() => {
      if (!received) {
        compassListening = false;
        clearCompassHeading("مستشعر البوصلة غير متاح");
        toast("لم تصل قراءة اتجاه مطلقة من حساس الهاتف. تأكد من الأذونات ووجود حساس مغناطيسي.");
      }
    }, 9000);
  } catch (error) {
    compassListening = false;
    console.error(error);
    toast("تعذر منح إذن مستشعر الاتجاه. اسمح بحركة الجهاز من إعدادات المتصفح.");
  }
}
const ADHKAR = {
 morning:[
  ["أصبحنا وأصبح الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.","مرة واحدة"],
  ["اللهم بك أصبحنا وبك أمسينا وبك نحيا وبك نموت وإليك النشور.","مرة واحدة"],
  ["رضيت بالله ربًا، وبالإسلام دينًا، وبمحمد ﷺ نبيًا.","ثلاث مرات"],
  ["سبحان الله وبحمده.","مائة مرة"]
 ],
 evening:[
  ["أمسينا وأمسى الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.","مرة واحدة"],
  ["اللهم بك أمسينا وبك أصبحنا وبك نحيا وبك نموت وإليك المصير.","مرة واحدة"],
  ["رضيت بالله ربًا، وبالإسلام دينًا، وبمحمد ﷺ نبيًا.","ثلاث مرات"],
  ["أستغفر الله وأتوب إليه.","مائة مرة"]
 ]
};
function renderAdhkar() {
  $("adhkarList").innerHTML=ADHKAR[adhkarMode].map((item,i)=>`<article class="dhikr-card"><p>${item[0]}</p><small>التكرار: ${item[1]}</small><button class="secondary-btn" data-copy="${i}">نسخ الذكر</button></article>`).join("");
  $("adhkarList").querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",()=>{
    const text=ADHKAR[adhkarMode][Number(btn.dataset.copy)][0];
    navigator.clipboard?.writeText(text).then(()=>toast("تم نسخ الذكر")).catch(()=>toast("تعذر النسخ"));
  }));
}
function normalizeArabic(value) {
  return String(value || '').toLowerCase().normalize('NFD')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/\s+/g, ' ').trim();
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
let currentAyahs = [], currentSurahData = null, currentSearchMatches = [], searchTimer = null;
let selectedAyahIndex = 0, isReadAlong = false, currentAyahTimings = [], timingCache = new Map();
let mushafSvgCache = new Map(), activeMushafPageUrl = '', mushafPageRenderToken = 0, timingLoadToken = 0;
let pendingMushafPageUrl = '', latestPendingMushafTiming = null;
let quranSyncTimer = null;

async function loadSurahList() {
  try {
    const res = await fetch('https://api.alquran.cloud/v1/surah');
    if (!res.ok) throw new Error('Surah list request failed');
    const json = await res.json();
    if (json.code !== 200) throw new Error('Quran API');
    quranSurahs = json.data || [];
    renderSurahOptions();
    surahsLoadFailed = false;
    if (!$('surahPickerMenu').hidden || $('surahSearch').value.trim()) searchSurahs($('surahSearch').value);
  } catch (e) {
    console.error(e); surahsLoadFailed = true; $('surahSelect').innerHTML = '<option value="">تعذر تحميل السور — تحقق من الإنترنت ثم حدّث الصفحة</option>'; $('surahPickerLabel').textContent = 'تعذر تحميل السور'; if (!$('surahPickerMenu').hidden || $('surahSearch').value.trim()) searchSurahs($('surahSearch').value);
  }
}
function renderSurahOptions() {
  const select = $('surahSelect');
  const current = select.value;
  select.innerHTML = '<option value="">اختر السورة</option>' +
    quranSurahs.map(s => `<option value="${s.number}">${s.number} - ${escapeHtml(s.name)}</option>`).join('');
  if (quranSurahs.some(s => String(s.number) === current)) select.value = current;
  const chosen = quranSurahs.find(s => String(s.number) === select.value);
  $('surahPickerLabel').textContent = chosen?.name || 'اختر السورة';
}

function closePickerResults(panelId) {
  const panel = $(panelId);
  if (panel) { panel.hidden = true; panel.innerHTML = ''; }
}
function closePickerMenu(kind) {
  const menu = $(`${kind}PickerMenu`);
  const toggle = $(`${kind}PickerToggle`);
  const root = $(`${kind}Picker`);
  if (menu) menu.hidden = true;
  if (toggle) toggle.setAttribute('aria-expanded', 'false');
  if (root) root.classList.remove('is-open');
}
function openPickerMenu(kind) {
  const other = kind === 'reciter' ? 'surah' : 'reciter';
  closePickerMenu(other);
  const menu = $(`${kind}PickerMenu`);
  const toggle = $(`${kind}PickerToggle`);
  const root = $(`${kind}Picker`);
  if (!menu || !toggle) return;
  menu.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  if (root) root.classList.add('is-open');
  const input = $(`${kind}Search`);
  if (input) { input.value = ''; kind === 'reciter' ? searchReciters('') : searchSurahs(''); input.focus(); }
}

function searchReciterName(value) {
  return normalizeArabic(value).replace(/^(?:(?:الشيخ|الشيخه|القارئ|القارى|الدكتور|الاستاذ)\s*)+/, "").trim();
}
function searchReciters(query) {
  const panel = $('reciterSearchResults');
  const q = normalizeArabic(query);
  // An empty query displays the full list, just like opening the original select menu.
  const showAll = !q;
  if (!quranReciters.length) {
    panel.innerHTML = `<div class="mushaf-picker-empty">${recitersLoadFailed ? 'تعذر تحميل قائمة القراء. تأكد من الإنترنت ثم حدّث التطبيق.' : 'قائمة القراء لسه بتتحمّل. جرّب بعد لحظات.'}</div>`;
    panel.hidden = false;
    return;
  }
  const compactQuery = q.replace(/\s/g, '');
  const matchingReciters = showAll ? quranReciters : quranReciters.filter(r => {
    const name = normalizeArabic(r.name);
    const nameWithoutTitle = searchReciterName(r.name);
    return q.length === 1 ? (name.startsWith(q) || nameWithoutTitle.startsWith(q)) : (name.includes(q) || name.replace(/\s/g, '').includes(compactQuery));
  });
  const matches = showAll || q.length === 1 ? matchingReciters : matchingReciters.slice(0, 30);
  if (!matches.length) {
    panel.innerHTML = '<div class="mushaf-picker-empty">مفيش قارئ بالاسم ده. جرّب كتابة الاسم بشكل مختلف.</div>';
    panel.hidden = false;
    return;
  }
  panel.innerHTML = matches.map(r => `<button type="button" class="mushaf-picker-result" data-reciter-id="${escapeHtml(r.id)}"><span>${escapeHtml(r.name)}</span><small>اختيار القارئ</small></button>`).join('');
  panel.hidden = false;
  panel.querySelectorAll('[data-reciter-id]').forEach(button => button.addEventListener('click', () => {
    const chosen = quranReciters.find(r => String(r.id) === String(button.dataset.reciterId));
    $('reciterSelect').value = button.dataset.reciterId;
    $('reciterPickerLabel').textContent = chosen?.name || 'اختر القارئ / الشيخ';
    $('reciterSearch').value = '';
    $('reciterSelect').dispatchEvent(new Event('change', { bubbles: true }));
    closePickerMenu('reciter');
  }));
}

function searchSurahs(query) {
  const panel = $('surahSearchResults');
  const q = normalizeArabic(query);
  // An empty query displays the full surah list when the dropdown opens.
  const showAll = !q;
  if (!quranSurahs.length) {
    panel.innerHTML = `<div class="mushaf-picker-empty">${surahsLoadFailed ? 'تعذر تحميل قائمة السور. تأكد من الإنترنت ثم حدّث التطبيق.' : 'قائمة السور لسه بتتحمّل. جرّب بعد لحظات.'}</div>`;
    panel.hidden = false;
    return;
  }
  const matches = (showAll ? quranSurahs : quranSurahs.filter(s => {
    const names = [s.name, s.englishName, s.englishNameTranslation].filter(Boolean).map(normalizeArabic);
    const number = normalizeArabic(s.number);
    const compactQuery = q.replace(/\s/g, '');
    return names.some(name => q.length === 1 ? name.startsWith(q) : (name.includes(q) || name.replace(/\s/g, '').includes(compactQuery))) || number.startsWith(q);
  })).slice(0, showAll || q.length === 1 ? 114 : 30);
  if (!matches.length) {
    panel.innerHTML = '<div class="mushaf-picker-empty">مفيش سورة مطابقة. جرّب الاسم العربي أو الإنجليزي أو رقم السورة.</div>';
    panel.hidden = false;
    return;
  }
  panel.innerHTML = matches.map(s => `<button type="button" class="mushaf-picker-result" data-surah-number="${s.number}"><span>${s.number.toLocaleString('ar-EG')} - ${escapeHtml(s.name)}</span><small>${escapeHtml(s.englishName || '')}</small></button>`).join('');
  panel.hidden = false;
  panel.querySelectorAll('[data-surah-number]').forEach(button => button.addEventListener('click', () => {
    const selectedSurah = quranSurahs.find(s => String(s.number) === String(button.dataset.surahNumber));
    $('surahSelect').value = button.dataset.surahNumber;
    $('surahPickerLabel').textContent = selectedSurah?.name || 'اختر السورة';
    $('surahSearch').value = '';
    $('surahSelect').dispatchEvent(new Event('change', { bubbles: true }));
    closePickerMenu('surah');
  }));
}

async function loadReciters() {
  try {
    // Load every available reciter. Timing data is optional and is attached only
    // when the audio folder matches an official timing record exactly.
    const recitersResponse = await fetch('https://www.mp3quran.net/api/v3/reciters?language=ar', { cache: 'no-cache' });
    if (!recitersResponse.ok) throw new Error(`Reciters HTTP ${recitersResponse.status}`);
    const json = await recitersResponse.json();
    const allReciters = (json.reciters || []).filter(r => r && r.name && Array.isArray(r.moshaf) && r.moshaf.length);

    let timingReads = [];
    try {
      timingReads = await getTimingReadsCatalog();
    } catch (timingError) {
      console.warn('Ayah timing catalogue unavailable; showing all reciters without assumed sync:', timingError);
    }

    quranReciters = allReciters.map(reciter => ({
      ...reciter,
      moshaf: reciter.moshaf.filter(m => m?.server && m?.surah_list).map(m => {
        const timingRead = findTimingReadForMoshaf(m, timingReads);
        return timingRead ? { ...m, _timingRead: timingRead } : { ...m, _timingRead: null };
      })
    })).filter(r => r.moshaf.length);

    recitersLoadFailed = false;
    renderReciterOptions();
    if (!$('reciterPickerMenu').hidden || $('reciterSearch').value.trim()) searchReciters($('reciterSearch').value);
    $('reciterCount').textContent = `${quranReciters.length.toLocaleString('ar-EG')} قارئ متاح`;
    $('readingStatus').textContent = 'كل القراء متاحون؛ التظليل التلقائي يعمل فقط للتسجيلات التي لها توقيت مطابق';
  } catch (e) {
    console.error('Reciters catalogue:', e);
    recitersLoadFailed = true;
    $('reciterSelect').innerHTML = '<option value="">تعذر تحميل قائمة القراء — تحقق من الإنترنت ثم حدّث الصفحة</option>'; $('reciterPickerLabel').textContent = 'تعذر تحميل قائمة الشيوخ';
    $('reciterCount').textContent = 'تعذر تحميل القراء';
    $('readingStatus').textContent = 'تعذر الاتصال بقائمة القراء؛ تحقق من الإنترنت';
    if (!$('reciterPickerMenu').hidden || $('reciterSearch').value.trim()) searchReciters($('reciterSearch').value);
  }
}
function renderReciterOptions() {
  const select = $('reciterSelect');
  const current = select.value;
  select.innerHTML = '<option value="">اختر القارئ / الشيخ</option>' +
    quranReciters.map(r => `<option value="${r.id}">${escapeHtml(r.name)}</option>`).join('');
  if (quranReciters.some(r => String(r.id) === current)) {
    select.value = current;
  } else {
    renderMoshafOptions('');
  }
  const chosen = quranReciters.find(r => String(r.id) === select.value);
  $('reciterPickerLabel').textContent = chosen?.name || 'اختر القارئ / الشيخ';
}
function getSupportedMoshafReads(reciter) {
  // Keep all audio recordings selectable; only exact folder matches carry timing.
  return (Array.isArray(reciter?.moshaf) ? reciter.moshaf : [])
    .filter(m => m?.server && m?.surah_list);
}
function renderMoshafOptions(reciterId) {
  const reciter = quranReciters.find(r => String(r.id) === String(reciterId));
  const select = $('moshafSelect'); selectedMoshaf = null;
  if (!reciter) { select.innerHTML = '<option value="">اختر القارئ أولاً</option>'; return; }
  const reads = getSupportedMoshafReads(reciter);
  select.innerHTML = reads.map((m,i) => `<option value="${i}">${escapeHtml(m.name || 'رواية ' + (i+1))}${m._timingRead ? ' ✓ تظليل تلقائي' : ' — بدون تظليل'}</option>`).join('');
  if (reads.length) { selectedMoshaf = reads[0]; select.value = '0'; }
  else select.innerHTML = '<option value="">لا توجد تسجيلات متاحة لهذا القارئ</option>';
}
function updateSelectedMoshaf() {
  const reciter = quranReciters.find(r => String(r.id) === $('reciterSelect').value);
  const reads = getSupportedMoshafReads(reciter);
  selectedMoshaf = reads[Number($('moshafSelect').value)] || null;
}

async function loadSurah(number = Number($('surahSelect').value), focusAyah = null) {
  if (!number) { toast('اختر سورة أولاً'); return; }
  $('surahSelect').value = String(number);
  const selectedSurah = quranSurahs.find(s => Number(s.number) === Number(number));
  if (selectedSurah) $('surahPickerLabel').textContent = selectedSurah.name;
  $('quranContent').innerHTML = '<div class="empty">جارٍ تجهيز صفحات المصحف...</div>';
  try {
    const res = await fetch(`https://api.alquran.cloud/v1/surah/${number}/quran-uthmani`);
    if (!res.ok) throw new Error('Surah request failed');
    const json = await res.json(); if (json.code !== 200) throw new Error('Quran API');
    currentSurahData = json.data; currentAyahs = json.data.ayahs || []; selectedAyahIndex = 0;
    const groups = new Map();
    currentAyahs.forEach((a,i) => { const page = a.page || 1; if (!groups.has(page)) groups.set(page, []); groups.get(page).push({...a, localIndex:i}); });
    const pages = [...groups.entries()].map(([page, ayahs]) => `<article class="mushaf-page" data-page="${page}"><div class="mushaf-page-top"><span>الجزء ${ayahs[0]. juz || ''}</span><span>${escapeHtml(json.data.name)}</span></div>${number !== 1 && number !== 9 && ayahs[0].numberInSurah === 1 ? `<div class="mushaf-basmala">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>` : ''}<div class="mushaf-text">${ayahs.map(a => `<span class="mushaf-ayah" data-ayah-index="${a.localIndex}" data-ayah-number="${a.numberInSurah}" tabindex="0">${escapeHtml(a.text)} <span class="mushaf-ayah-mark">۞${a.numberInSurah.toLocaleString('ar-EG')}۞</span></span> `).join('')}</div><div class="mushaf-page-number">${page.toLocaleString('ar-EG')}</div></article>`).join('');
    $('quranContent').innerHTML = pages;
    $('mushafSurahMeta').textContent = `${json.data.name} • ${json.data.numberOfAyahs} آية`;
    $('mushafPageMeta').textContent = `${groups.size} صفحة`;
    $('quranContent').querySelectorAll('.mushaf-ayah').forEach(el => {
      const select = () => selectAyah(Number(el.dataset.ayahIndex));
      el.addEventListener('click', select); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(); } });
    });
    if (focusAyah) {
      const idx = currentAyahs.findIndex(a => a.numberInSurah === Number(focusAyah));
      if (idx >= 0) selectAyah(idx, true);
    }
    if (selectedMoshaf) {
      playSelectedSurah(isReadAlong);
      await loadAyahTimings(number, selectedMoshaf);
    } else { currentAyahTimings = []; }
  } catch (e) {
    console.error(e); $('quranContent').innerHTML = '<div class="empty">تعذر تحميل المصحف. تحقق من الاتصال بالإنترنت ثم حاول مجددًا.</div>';
  }
}
function normalizeFolderUrl(value) {
  const raw = String(value || '').trim().replace(/^http:\/\//i, 'https://');
  if (!raw) return '';
  try {
    const url = new URL(raw);
    // Host names are case-insensitive, but URL paths may be case-sensitive.
    return `${url.protocol}//${url.host.toLowerCase()}${url.pathname.replace(/\/+$/, '')}/`;
  } catch (_) {
    return raw.replace(/\/+$/, '') + '/';
  }
}
function normalizeAudioUrl(value) {
  const raw = String(value || '').trim().replace(/^http:\/\//i, 'https://');
  if (!raw) return '';
  try {
    const url = new URL(raw);
    url.hash = '';
    return `${url.protocol}//${url.host.toLowerCase()}${url.pathname}${url.search}`;
  } catch (_) {
    return raw;
  }
}
function findTimingReadForMoshaf(moshaf, catalog = timingReadsCatalog) {
  const wantedFolder = normalizeFolderUrl(moshaf?.server);
  if (!wantedFolder) return null;
  const exactFolderMatches = catalog.filter(read => normalizeFolderUrl(read.folder_url) === wantedFolder);
  if (!exactFolderMatches.length) return null;
  return exactFolderMatches.find(read => String(read.id) === String(moshaf.id)) || exactFolderMatches[0];
}
async function getTimingReadsCatalog() {
  if (!timingReadsPromise) {
    timingReadsPromise = fetch('https://www.mp3quran.net/api/v3/ayat_timing/reads', { cache: 'no-cache' })
      .then(r => { if (!r.ok) throw new Error(`Timing reads HTTP ${r.status}`); return r.json(); })
      .then(data => {
        const rows = Array.isArray(data) ? data : (data.reads || data.data?.reads || data.data || []);
        timingReadsCatalog = Array.isArray(rows)
          ? rows.filter(r => r && r.id != null && r.folder_url)
          : [];
        if (!timingReadsCatalog.length) throw new Error('Empty ayah timing catalogue');
        return timingReadsCatalog;
      })
      .catch(error => { timingReadsPromise = null; throw error; });
  }
  return timingReadsPromise;
}
async function resolveTimingRead(moshaf) {
  const catalog = await getTimingReadsCatalog();
  const wantedFolder = normalizeFolderUrl(moshaf?.server);
  if (!wantedFolder) return null;
  // Use the pre-matched official record, and re-check the folder before use.
  const attached = moshaf?._timingRead;
  if (attached && normalizeFolderUrl(attached.folder_url) === wantedFolder) {
    return catalog.find(r => String(r.id) === String(attached.id) &&
      normalizeFolderUrl(r.folder_url) === wantedFolder) || null;
  }
  // Folder equality is the only safe fallback; a numeric-ID collision must never
  // make the app play one sheikh with another sheikh's timing data.
  return findTimingReadForMoshaf(moshaf, catalog);
}

async function loadAyahTimings(surahNumber, moshaf) {
  const requestToken = ++timingLoadToken;
  currentAyahTimings = [];
  selectedTimingRead = null;
  activeMushafPageUrl = '';
  pendingMushafPageUrl = '';
  latestPendingMushafTiming = null;
  mushafPageRenderToken++;
  $('readingStatus').textContent = 'جارٍ مطابقة ملف صوت الشيخ مع توقيت الآيات وصفحات المصحف...';
  if (!moshaf?.id && !moshaf?.server) {
    $('readingStatus').textContent = 'اختر قارئًا ورواية لبدء المزامنة التلقائية';
    return;
  }
  try {
    const timingRead = await resolveTimingRead(moshaf);
    if (requestToken !== timingLoadToken) return;
    if (!timingRead?.id) {
      $('readingStatus').textContent = 'التلاوة متاحة، لكن هذا التسجيل لا يملك توقيتًا مطابقًا؛ لن يظهر تظليل تلقائي له';
      return;
    }
    selectedTimingRead = timingRead;
    const key = `${surahNumber}:${timingRead.id}`;
    if (!timingCache.has(key)) {
      const url = new URL('https://www.mp3quran.net/api/v3/ayat_timing');
      url.search = new URLSearchParams({ surah: String(surahNumber), read: String(timingRead.id) }).toString();
      const response = await fetch(url.toString(), { cache: 'no-cache', mode: 'cors' });
      if (!response.ok) throw new Error(`Ayah timings HTTP ${response.status}`);
      const data = await response.json();
      const rows = Array.isArray(data) ? data : (data.ayat_timing || data.ayat || data.data?.ayat_timing || data.data || []);
      const validRows = (Array.isArray(rows) ? rows : []).filter(row =>
        Number.isInteger(Number(row.ayah)) && Number(row.ayah) >= 1 &&
        Number(row.ayah) <= currentAyahs.length &&
        Number.isFinite(Number(row.start_time)) && Number.isFinite(Number(row.end_time)) &&
        Number(row.end_time) > Number(row.start_time) && row.page && row.polygon)
        .sort((a,b) => Number(a.start_time) - Number(b.start_time));
      timingCache.set(key, validRows);
    }
    if (requestToken !== timingLoadToken) return;
    currentAyahTimings = timingCache.get(key) || [];
    // Use the exact audio folder paired with this timing record, so timestamps always match the sound.
    const syncAudio = $('quranAudio');
    const timingFolder = String(timingRead.folder_url || '').replace(/\/+$/, '') + '/';
    const expectedAudioUrl = new URL(`${String(surahNumber).padStart(3, '0')}.mp3`, timingFolder).href;
    const currentAudioUrl = syncAudio.src || syncAudio.currentSrc;
    if (timingRead.folder_url && normalizeAudioUrl(currentAudioUrl) !== normalizeAudioUrl(expectedAudioUrl)) {
      const wasPlaying = !syncAudio.paused;
      const oldRate = syncAudio.playbackRate || 1;
      syncAudio.pause();
      syncAudio.src = expectedAudioUrl;
      syncAudio.load();
      syncAudio.addEventListener('loadedmetadata', function restoreMatchedAudio() {
        syncAudio.removeEventListener('loadedmetadata', restoreMatchedAudio);
        // Timings are tied to this exact file; restore speed and playback after it is ready.
        syncAudio.playbackRate = oldRate;
        if (wasPlaying) syncAudio.play().catch(() => toast('اضغط تشغيل لمتابعة التلاوة المتزامنة'));
        else syncAudio.currentTime = 0;
      }, { once: true });
    }
    const pageTimings = currentAyahTimings;
    if (!pageTimings.length) {
      $('readingStatus').textContent = 'لا توجد توقيتات صفحات لهذه السورة في التسجيل المختار';
      return;
    }
    const coverage = new Set(pageTimings.map(row => Number(row.ayah))).size;
    $('readingStatus').textContent = `التظليل التلقائي جاهز • ${coverage.toLocaleString('ar-EG')} آية لها توقيت • الصفحة تتبدل مع التلاوة`;
    // Immediately sync to the actual current audio position, even if playback started before timings loaded.
    const audio = $('quranAudio');
    const now = audio.currentTime * 1000;
    const active = findTimingAt(now) || pageTimings.find(row => Number(row.ayah) === Number(currentAyahs[selectedAyahIndex]?.numberInSurah)) || pageTimings[0];
    if (active) updateTimedMushafHighlight(active);
    if (!audio.paused) syncAyahWithAudio();
  } catch (error) {
    if (requestToken !== timingLoadToken) return;
    console.warn('Ayah timing:', error);
    $('readingStatus').textContent = 'تعذر تجهيز المزامنة التلقائية؛ تحقق من الاتصال بالإنترنت';
  }
}
function normalizeMushafPageUrl(value) {
  try {
    const parsed = new URL(String(value || '').trim().replace(/^http:\/\//i, 'https://'));
    if (!['www.mp3quran.net', 'mp3quran.net', 'apiquran.mp3quran.net'].includes(parsed.hostname.toLowerCase())) return '';
    if (!/^\/api\/quran_pages_svg\/\d{3}\.svg$/i.test(parsed.pathname)) return '';
    parsed.protocol = 'https:';
    parsed.hostname = 'apiquran.mp3quran.net';
    parsed.search = '';
    parsed.hash = '';
    return parsed.href;
  } catch (_) { return ''; }
}

async function fetchTimedMushafSvg(pageUrl) {
  const parsed = new URL(pageUrl);
  const candidates = [
    pageUrl,
    new URL(parsed.pathname, 'https://www.mp3quran.net').href
  ];
  let lastError = null;
  for (const candidate of [...new Set(candidates)]) {
    try {
      const response = await fetch(candidate, { cache: 'force-cache', mode: 'cors' });
      if (!response.ok) throw new Error(`Mushaf page HTTP ${response.status}`);
      const svgText = await response.text();
      if (!/<svg[\s>]/i.test(svgText)) throw new Error('Invalid mushaf SVG response');
      return { svgText, baseUrl: response.url || candidate };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Mushaf page unavailable');
}

async function showTimedMushafPage(timing) {
  if (!timing?.page || !timing?.polygon) return;
  const pageUrl = normalizeMushafPageUrl(timing.page);
  if (!pageUrl) return;
  // Keep the newest ayah while the requested page image is downloading.
  if (pendingMushafPageUrl === pageUrl) {
    latestPendingMushafTiming = timing;
    return;
  }
  const token = ++mushafPageRenderToken;
  pendingMushafPageUrl = pageUrl;
  latestPendingMushafTiming = timing;
  try {
    let svgText = mushafSvgCache.get(pageUrl);
    let svgBaseUrl = pageUrl;
    if (!svgText) {
      const loadedSvg = await fetchTimedMushafSvg(pageUrl);
      svgText = loadedSvg.svgText;
      svgBaseUrl = loadedSvg.baseUrl;
      mushafSvgCache.set(pageUrl, svgText);
    }
    // Ignore an old page request if the recitation has already moved on.
    if (token !== mushafPageRenderToken) return;
    const activeTiming = latestPendingMushafTiming?.page &&
      normalizeMushafPageUrl(latestPendingMushafTiming.page) === pageUrl
      ? latestPendingMushafTiming : timing;
    const points = String(activeTiming.polygon || '').trim();
    if (!/^[\d.,\s-]+$/.test(points)) throw new Error('Invalid ayah highlight polygon');

    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svg = doc.documentElement;
    if (svg.localName !== 'svg' || doc.querySelector('parsererror')) throw new Error('Could not parse mushaf page');
    svg.querySelectorAll('script,foreignObject').forEach(node => node.remove());
    // Imported SVG nodes no longer inherit the source document URL. Preserve any
    // relative image/font references by resolving them against the page URL.
    const xlinkNamespace = 'http://www.w3.org/1999/xlink';
    svg.querySelectorAll('*').forEach(node => {
      const plainHref = node.getAttribute('href');
      const linkedHref = node.getAttributeNS(xlinkNamespace, 'href');
      const value = plainHref || linkedHref;
      if (value && !value.startsWith('#') && !/^(data:|https?:|blob:)/i.test(value)) {
        try {
          const absolute = new URL(value, svgBaseUrl).href;
          if (plainHref) node.setAttribute('href', absolute);
          else node.setAttributeNS(xlinkNamespace, 'xlink:href', absolute);
        } catch (_) {}
      }
    });
    svg.setAttribute('width', '100%');
    svg.style.display = 'block'; svg.style.width = '100%'; svg.style.height = 'auto';
    svg.style.maxHeight = 'none'; svg.style.background = '#fffdf5';

    const oldHighlight = svg.querySelector('.active-ayah-polygon');
    if (oldHighlight) oldHighlight.remove();
    const highlight = doc.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    highlight.setAttribute('points', points);
    highlight.setAttribute('fill', '#f5d45b');
    highlight.setAttribute('fill-opacity', '0.62');
    highlight.setAttribute('stroke', '#b78619');
    highlight.setAttribute('stroke-width', '1.2');
    highlight.setAttribute('stroke-opacity', '0.9');
    highlight.setAttribute('class', 'active-ayah-polygon');
    svg.appendChild(highlight);

    const host = $('quranContent');
    const pageNo = pageUrl.match(/(\d{3})\.svg(?:[?#]|$)/i)?.[1];
    const page = document.createElement('article');
    page.className = 'mushaf-page mushaf-real-page';
    page.dataset.pageUrl = pageUrl;
    const top = document.createElement('div');
    top.className = 'mushaf-page-top';
    top.innerHTML = `<span>مصحف المدينة المنورة</span><span>صفحة ${pageNo ? Number(pageNo).toLocaleString('ar-EG') : '—'}</span>`;
    page.appendChild(top);
    page.appendChild(document.importNode(svg, true));
    host.replaceChildren(page);
    activeMushafPageUrl = pageUrl;
    $('mushafPageMeta').textContent = `صفحة ${pageNo ? Number(pageNo).toLocaleString('ar-EG') : ''}`;
    $('readingStatus').textContent = `تلاوة متزامنة • صفحة ${pageNo ? Number(pageNo).toLocaleString('ar-EG') : ''} • الآية ${Number(activeTiming.ayah).toLocaleString('ar-EG')}`;
    // Keep the new page in view when the reciter crosses a page boundary.
    host.scrollTop = 0;
  } catch (error) {
    console.warn('Mushaf page image:', error);
    if (token === mushafPageRenderToken) {
      // Keep live verse/page synchronization working even if the SVG service is unavailable.
      const activeTiming = latestPendingMushafTiming || timing;
      if (!renderTextMushafPage(activeTiming, pageUrl)) {
        $('readingStatus').textContent = 'تعذر تحميل صفحة المصحف؛ تحقق من الاتصال بالإنترنت';
        activeMushafPageUrl = '';
      }
    }
  } finally {
    if (token === mushafPageRenderToken) {
      pendingMushafPageUrl = '';
      latestPendingMushafTiming = null;
    }
  }
}
function renderTextMushafPage(timing, pageUrl) {
  const pageNo = Number(pageUrl.match(/(\d{3})\.svg(?:[?#]|$)/i)?.[1]);
  if (!pageNo || !currentAyahs.length) return false;
  const pageAyahs = currentAyahs.filter(a => Number(a.page) === pageNo);
  if (!pageAyahs.length) return false;
  const host = $('quranContent');
  const page = document.createElement('article');
  page.className = 'mushaf-page mushaf-fallback-page';
  page.dataset.page = String(pageNo);
  const top = document.createElement('div');
  top.className = 'mushaf-page-top';
  top.innerHTML = `<span>مصحف القرآن الكريم</span><span>صفحة ${pageNo.toLocaleString('ar-EG')}</span>`;
  page.appendChild(top);
  const text = document.createElement('div');
  text.className = 'mushaf-text';
  text.innerHTML = pageAyahs.map(a => {
    const selected = Number(a.numberInSurah) === Number(timing.ayah);
    return `<span class="mushaf-ayah${selected ? ' selected-ayah' : ''}" data-ayah-index="${currentAyahs.indexOf(a)}" data-ayah-number="${a.numberInSurah}" tabindex="0">${escapeHtml(a.text)} <span class="mushaf-ayah-mark">۞${Number(a.numberInSurah).toLocaleString('ar-EG')}۞</span></span> `;
  }).join('');
  page.appendChild(text);
  const number = document.createElement('div');
  number.className = 'mushaf-page-number';
  number.textContent = pageNo.toLocaleString('ar-EG');
  page.appendChild(number);
  host.replaceChildren(page);
  page.querySelectorAll('.mushaf-ayah').forEach(el => {
    const select = () => selectAyah(Number(el.dataset.ayahIndex));
    el.addEventListener('click', select);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(); } });
  });
  activeMushafPageUrl = pageUrl;
  $('mushafPageMeta').textContent = `صفحة ${pageNo.toLocaleString('ar-EG')}`;
  $('readingStatus').textContent = `تلاوة متزامنة • صفحة ${pageNo.toLocaleString('ar-EG')} • الآية ${Number(timing.ayah).toLocaleString('ar-EG')}`;
  if ($('autoScrollAyah').checked) page.querySelector('.selected-ayah')?.scrollIntoView({ block: 'center' });
  return true;
}

function updateTimedMushafHighlight(timing) {
  if (!timing?.page || !timing?.polygon) return;
  const pageUrl = normalizeMushafPageUrl(timing.page);
  if (!pageUrl) return;
  if (pageUrl !== activeMushafPageUrl) {
    showTimedMushafPage(timing);
    return;
  }
  // If the recitation returns to the currently displayed page while another
  // page image is still downloading, invalidate that stale page request.
  if (pendingMushafPageUrl && pendingMushafPageUrl !== pageUrl) {
    mushafPageRenderToken++;
    pendingMushafPageUrl = '';
    latestPendingMushafTiming = null;
  }
  const fallbackPage = $('quranContent').querySelector('.mushaf-fallback-page');
  if (fallbackPage) {
    fallbackPage.querySelectorAll('.mushaf-ayah').forEach(el => el.classList.toggle('selected-ayah', Number(el.dataset.ayahNumber) === Number(timing.ayah)));
    $('mushafPageMeta').textContent = `صفحة ${Number(fallbackPage.dataset.page).toLocaleString('ar-EG')}`;
    $('readingStatus').textContent = `تلاوة متزامنة • صفحة ${Number(fallbackPage.dataset.page).toLocaleString('ar-EG')} • الآية ${Number(timing.ayah).toLocaleString('ar-EG')}`;
    if ($('autoScrollAyah').checked) fallbackPage.querySelector('.selected-ayah')?.scrollIntoView({ block: 'center' });
    return;
  }
  const svg = $('quranContent').querySelector('.mushaf-real-page svg');
  if (!svg) { showTimedMushafPage(timing); return; }
  let polygon = svg.querySelector('.active-ayah-polygon');
  if (!polygon) {
    polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    polygon.setAttribute('class', 'active-ayah-polygon');
    polygon.setAttribute('fill', '#f5d45b');
    polygon.setAttribute('fill-opacity', '0.62');
    polygon.setAttribute('stroke', '#b78619');
    polygon.setAttribute('stroke-width', '1.2');
    svg.appendChild(polygon);
  }
  const points = String(timing.polygon).trim();
  if (/^[\d.,\s-]+$/.test(points)) polygon.setAttribute('points', points);
  const pageNo = pageUrl.match(/(\d{3})\.svg(?:[?#]|$)/i)?.[1];
  $('mushafPageMeta').textContent = `صفحة ${pageNo ? Number(pageNo).toLocaleString('ar-EG') : ''}`;
  $('readingStatus').textContent = `تلاوة متزامنة • صفحة ${pageNo ? Number(pageNo).toLocaleString('ar-EG') : ''} • الآية ${Number(timing.ayah).toLocaleString('ar-EG')}`;
}

function findTimingAt(milliseconds) {
  let low = 0, high = currentAyahTimings.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const row = currentAyahTimings[mid];
    const start = Number(row.start_time), end = Number(row.end_time);
    if (milliseconds < start) high = mid - 1;
    else if (milliseconds >= end) low = mid + 1;
    else return row;
  }
  return null;
}

function syncAyahWithAudio() {
  const audio = $('quranAudio');
  // المزامنة تعمل تلقائيًا مع أي تشغيل للصوت، ولا تشترط الضغط على زر «اقرأ مع الشيخ».
  if (!currentAyahTimings.length || !currentAyahs.length || !audio.src) return;
  const now = audio.currentTime * 1000;
  const timing = findTimingAt(now);
  if (timing) {
    if (timing.page && timing.polygon) updateTimedMushafHighlight(timing);
    const index = currentAyahs.findIndex(a => Number(a.numberInSurah) === Number(timing.ayah));
    if (index >= 0 && index !== selectedAyahIndex) {
      selectedAyahIndex = index;
      $('quranContent').querySelectorAll('.mushaf-ayah').forEach(el => el.classList.toggle('selected-ayah', Number(el.dataset.ayahIndex) === index));
    }
  }
  if ($('repeatCurrentAyah').checked) {
    const selectedTiming = currentAyahTimings.find(row => Number(row.ayah) === currentAyahs[selectedAyahIndex]?.numberInSurah);
    if (selectedTiming && now >= Number(selectedTiming.end_time) - 60 && now < Number(selectedTiming.end_time) + 180) {
      audio.currentTime = Number(selectedTiming.start_time) / 1000;
    }
  }
}
function selectAyah(index, scroll = false, fromAudio = false) {
  if (!currentAyahs[index]) return;
  selectedAyahIndex = index;
  $('quranContent').querySelectorAll('.mushaf-ayah').forEach(el => el.classList.toggle('selected-ayah', Number(el.dataset.ayahIndex) === index));
  const target = $('quranContent').querySelector(`[data-ayah-index="${index}"]`);
  if (target && (scroll || $('autoScrollAyah').checked)) target.scrollIntoView({behavior:'smooth',block:'center'});
  const timingRow = currentAyahTimings.find(row => Number(row.ayah) === Number(currentAyahs[index].numberInSurah));
  if (timingRow?.page && timingRow?.polygon) updateTimedMushafHighlight(timingRow);
  $('readingStatus').textContent = `الآية ${currentAyahs[index].numberInSurah.toLocaleString('ar-EG')} محددة`;
  if (!fromAudio && !$('quranAudio').paused && currentAyahTimings.length) {
    const timing = currentAyahTimings.find(row => Number(row.ayah) === currentAyahs[index].numberInSurah);
    if (timing) $('quranAudio').currentTime = Number(timing.start_time) / 1000;
  }
}
function playSelectedSurah(autoplay = true) {
  const n = Number($('surahSelect').value);
  if (!n || !selectedMoshaf) { if (autoplay) toast('اختر القارئ والسورة والرواية أولاً'); return; }
  const available = String(selectedMoshaf.surah_list).split(',').map(Number);
  if (!available.includes(n)) { toast('السورة غير متاحة في الرواية المختارة'); return; }
  const audioFolder = selectedTimingRead?.folder_url || selectedMoshaf.server;
  const base = String(audioFolder).endsWith('/') ? audioFolder : audioFolder + '/';
  const audio = $('quranAudio'); const url = `${base}${String(n).padStart(3,'0')}.mp3`;
  if (audio.src !== url) audio.src = url;
  const reciter = quranReciters.find(r => String(r.id) === $('reciterSelect').value);
  $('audioNowPlaying').textContent = `${reciter?.name || 'القارئ'} — ${currentSurahData?.name || quranSurahs.find(s=>s.number===n)?.name || ''}`;
  if (autoplay) audio.play().catch(() => toast('اضغط تشغيل لبدء التلاوة'));
}
function playAyahFromCurrentSurah() {
  // المصدر الصوتي المختار يوفر ملف السورة كاملة؛ لا تتوفر علامات توقيت موثوقة لكل آية في هذا المصدر.
  // لذلك نُبقي تحديد الآية يدويًا ولا ندّعي مزامنة زمنية غير دقيقة.
  if ($('quranAudio').paused) $('quranAudio').play().catch(()=>{});
}
async function searchQuran(query) {
  const q = query.trim(); const panel = $('quranSearchResults');
  if (!q) { panel.hidden = true; panel.innerHTML = ''; return; }
  const norm = normalizeArabic(q);
  let matches = [];
  if (q.length >= 2 && !/^\d+$/.test(q)) {
    try {
      const res = await fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(q)}/all/quran-uthmani`);
      const data = await res.json(); if (data.code === 200) matches = (data.data.matches || []).slice(0,12);
    } catch (e) { console.warn('Quran search failed', e); }
  }
  if ($('quranSearch').value.trim() !== q) return;
  const blocks = [];
  if (matches.length) blocks.push(`<div class="search-group-title">نتائج من الآيات</div>${matches.map(m=>`<button class="search-result ayah-search-result" data-kind="ayah" data-surah="${m.surah.number}" data-ayah="${m.numberInSurah}"><span>${escapeHtml(m.surah.name)} • الآية ${m.numberInSurah}</span><small>${escapeHtml(m.text)}</small></button>`).join('')}`);
  panel.innerHTML = blocks.join('') || '<div class="empty">لا توجد نتائج مطابقة. جرّب كتابة كلمة أخرى.</div>';
  panel.hidden = false;
  panel.querySelectorAll('.search-result').forEach(btn => btn.addEventListener('click', async () => {
    const n = Number(btn.dataset.surah); $('quranSearch').value = ''; panel.hidden = true; renderSurahOptions(); await loadSurah(n, Number(btn.dataset.ayah));
  }));
}
function setReadAlong(active) {
  isReadAlong = active;
  $('readWithSheikhBtn').classList.toggle('active', active);
  $('readWithSheikhBtn').textContent = active ? 'Ⅱ إيقاف وضع القراءة' : '▶ اقرأ مع الشيخ';
  $('readingStatus').textContent = active ? 'وضع القراءة مع الشيخ نشط' : 'وضع القراءة مع الشيخ متوقف';
  if (active) {
    if (!selectedMoshaf) { toast('اختر القارئ والرواية أولاً'); isReadAlong = false; $('readWithSheikhBtn').classList.remove('active'); $('readWithSheikhBtn').textContent = '▶ اقرأ مع الشيخ'; $('readingStatus').textContent = 'اختر القارئ لبدء القراءة مع الشيخ'; return; }
    if (!currentAyahs.length) loadSurah(); else { playSelectedSurah(true); selectAyah(selectedAyahIndex, true); }
  } else $('quranAudio').pause();
}
function goSurah(step) { const n = Number($('surahSelect').value || 1); const next = Math.min(114, Math.max(1, n + step)); loadSurah(next); }

function updateTasbihDisplay() {
  const count=Number(localStorage.getItem("alqibla-tasbih")||0);
  $("tasbihCount").textContent=count.toLocaleString("ar-EG");
  $("tasbihLabel").textContent=$("dhikrSelect").value;
}
function incrementTasbih() {
  const count=Number(localStorage.getItem("alqibla-tasbih")||0)+1;
  localStorage.setItem("alqibla-tasbih",String(count));updateTasbihDisplay();
  if(count%33===0)toast("أحسنت! أتممت "+count+" تسبيحة");
}
const DEFAULT_ADHAN_PATH = "audio/islam-sobhi.mp3";

function isAdhanEnabled() {
  return typeof settings.adhanEnabled === "boolean" ? settings.adhanEnabled : true;
}

function getSelectedAdhanSource() {
  const chosen = settings.adhanSound || DEFAULT_ADHAN_PATH;
  if (chosen === "custom") return adhanObjectUrl || "";
  return chosen;
}

function syncAdhanAudioSource() {
  const audio = $("adhanAudio");
  if (!audio) return;
  const src = getSelectedAdhanSource();
  if (!src) {
    audio.removeAttribute("src");
    audio.load();
    return;
  }
  const fullUrl = new URL(src, location.href).href;
  if (audio.src !== fullUrl) {
    audio.src = src;
    audio.load();
  }
}

async function playConfiguredAdhan(isPreview = false) {
  if (!isPreview && !isAdhanEnabled()) return false;
  const audio = $("adhanAudio");
  const src = getSelectedAdhanSource();
  if (!audio || !src) {
    if (isPreview) toast("اختر ملف صوت أولاً أو تأكد من وجود audio/islam-sobhi.mp3");
    return false;
  }
  try {
    syncAdhanAudioSource();
    audio.currentTime = 0;
    await audio.play();
    return true;
  } catch (e) {
    if (isPreview) toast("تعذر تشغيل صوت الأذان؛ تأكد من وجود الملف في مجلد audio");
    return false;
  }
}

function setupAudio() {
  const toggle = $("adhanAutoToggle");
  const soundSelect = $("adhanSoundSelect");
  const customRow = $("customAdhanFileRow");
  const previewBtn = $("previewAdhanBtn");

  if (typeof settings.adhanEnabled !== "boolean") {
    settings.adhanEnabled = true;
    saveSettings();
  }
  if (!settings.adhanSound) {
    settings.adhanSound = DEFAULT_ADHAN_PATH;
    saveSettings();
  }

  if (toggle) {
    toggle.checked = settings.adhanEnabled;
    toggle.addEventListener("change", () => {
      settings.adhanEnabled = !!toggle.checked;
      saveSettings();
      if (!settings.adhanEnabled && $("adhanAudio")) {
        $("adhanAudio").pause();
        $("adhanAudio").currentTime = 0;
      }
      toast(settings.adhanEnabled ? "تم تشغيل الأذان التلقائي" : "تم إيقاف الأذان التلقائي");
    });
  }

  if (soundSelect) {
    const valid = Array.from(soundSelect.options).some(opt => opt.value === settings.adhanSound);
    soundSelect.value = valid ? settings.adhanSound : DEFAULT_ADHAN_PATH;
    if (customRow) customRow.hidden = soundSelect.value !== "custom";

    soundSelect.addEventListener("change", () => {
      settings.adhanSound = soundSelect.value;
      saveSettings();
      if (customRow) customRow.hidden = settings.adhanSound !== "custom";
      if ($("adhanAudio")) {
        $("adhanAudio").pause();
        $("adhanAudio").currentTime = 0;
      }
      syncAdhanAudioSource();
      const label = soundSelect.options[soundSelect.selectedIndex]?.textContent?.trim() || "الصوت المختار";
      toast(`تم اختيار صوت الأذان: ${label}`);
    });
  }

  $("adhanFile").addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (adhanObjectUrl) URL.revokeObjectURL(adhanObjectUrl);
    adhanObjectUrl = URL.createObjectURL(file);
    settings.adhanSound = "custom";
    saveSettings();
    if (soundSelect) soundSelect.value = "custom";
    if (customRow) customRow.hidden = false;
    syncAdhanAudioSource();
    toast("تم اختيار الملف الصوتي لهذه الجلسة");
  });

  if (previewBtn) {
    previewBtn.addEventListener("click", async () => {
      const audio = $("adhanAudio");
      if (audio && !audio.paused) {
        audio.pause();
        audio.currentTime = 0;
        previewBtn.textContent = "تجربة صوت الأذان";
        return;
      }
      const started = await playConfiguredAdhan(true);
      if (started) previewBtn.textContent = "إيقاف تجربة الأذان";
    });
  }

  if ($("adhanAudio")) {
    const resetPreviewLabel = () => {
      if (previewBtn) previewBtn.textContent = "تجربة صوت الأذان";
    };
    $("adhanAudio").addEventListener("ended", resetPreviewLabel);
    $("adhanAudio").addEventListener("pause", resetPreviewLabel);
  }

  syncAdhanAudioSource();
}

const HIFZ_STORAGE = "sakinah-hifz-plan-v1";
const HIFZ_LOG_STORAGE = "sakinah-hifz-log-v1";
function localDateKey(date = new Date()) {
  const y=date.getFullYear(), m=String(date.getMonth()+1).padStart(2,"0"), d=String(date.getDate()).padStart(2,"0");
  return `${y}-${m}-${d}`;
}
function readHifzPlan() {
  try { return JSON.parse(localStorage.getItem(HIFZ_STORAGE) || "{}"); } catch { return {}; }
}
function readHifzLog() {
  try { return JSON.parse(localStorage.getItem(HIFZ_LOG_STORAGE) || "{}"); } catch { return {}; }
}
function hifzUnitLabel(unit) { return unit==="page" ? "صفحة" : unit==="quarter" ? "ربع" : "آية"; }
function renderHifz() {
  const plan=readHifzPlan(), log=readHifzLog(), today=localDateKey();
  $("hifzPlanName").value=plan.name || "";
  $("hifzDailyAmount").value=plan.amount || 5;
  $("hifzUnit").value=plan.unit || "ayah";
  $("hifzDays").value=String(plan.days || 7);
  $("hifzNotes").value=plan.notes || "";
  const amount=Math.max(1,Number(plan.amount)||5), unit=hifzUnitLabel(plan.unit||"ayah");
  $("hifzTodayTitle").textContent=plan.name || "ورد الحفظ اليومي";
  $("hifzTodayTask").textContent=`هدفك اليوم: ${amount.toLocaleString("ar-EG")} ${unit}${amount>1 && unit==="آية" ? "" : ""} · ${plan.days||7} أيام أسبوعيًا`;
  const completed=!!log[today];
  $("hifzProgressFill").style.width=completed?"100%":"0%";
  $("completeHifzBtn").disabled=completed;
  $("completeHifzBtn").textContent=completed?"✓ تم إنجاز ورد اليوم":"✓ أتممت ورد اليوم";
  $("completeHifzBtn").classList.toggle("hifz-done",completed);
  const dates=Object.keys(log).filter(k=>log[k]).sort();
  $("hifzCompletedDays").textContent=dates.length.toLocaleString("ar-EG");
  $("hifzLastDone").textContent=dates.length ? dates[dates.length-1] : "لم تبدأ بعد";
  $("hifzSavedNote").textContent=completed ? "تم حفظ إنجاز اليوم تلقائيًا على هذا الجهاز." : "لم يتم تسجيل إنجاز اليوم بعد. اضغط الزر عند إتمام وردك.";
  const weekStart=new Date(); weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7));
  const scheduledDays=Number(plan.days)||7;
  $("hifzWeekGrid").innerHTML=Array.from({length:7},(_,i)=>{
    const day=new Date(weekStart); day.setDate(weekStart.getDate()+i); const key=localDateKey(day);
    const isDone=!!log[key], isToday=key===today, isScheduled=i<scheduledDays;
    const status=isDone?"مكتمل":(isScheduled?"ورد حفظ":"راحة");
    return `<div class="hifz-week-day ${isDone?"done":""} ${isToday?"today":""}"><span>${day.toLocaleDateString("ar-EG",{weekday:"short"})}</span><b>${day.toLocaleDateString("ar-EG",{day:"numeric",month:"short"})}</b><small>${status}</small></div>`;
  }).join("");
}
function saveHifzPlan() {
  const amount=Number($("hifzDailyAmount").value);
  if(!Number.isInteger(amount)||amount<1||amount>100){toast("اكتب مقدارًا يوميًا من 1 إلى 100");return;}
  const plan={name:$("hifzPlanName").value.trim(),amount,unit:$("hifzUnit").value,days:Number($("hifzDays").value),notes:$("hifzNotes").value.trim()};
  localStorage.setItem(HIFZ_STORAGE,JSON.stringify(plan));
  renderHifz();toast("تم حفظ خطة الحفظ بنجاح");
}
function completeHifzToday() {
  const log=readHifzLog(), today=localDateKey();
  if(log[today]){toast("إنجاز اليوم محفوظ بالفعل");return;}
  log[today]=true;localStorage.setItem(HIFZ_LOG_STORAGE,JSON.stringify(log));
  renderHifz();toast("تقبّل الله منك! تم حفظ إنجاز اليوم تلقائيًا");
}

function switchPage(name) {
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id==="page-"+name));
}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>switchPage(b.dataset.page)));
document.querySelectorAll(".filter").forEach(b=>b.addEventListener("click",()=>{
  adhkarMode=b.dataset.adhkar;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderAdhkar();
}));
$("locationBtn").addEventListener("click",getLocation);$("refreshLocationBtn").addEventListener("click",getLocation);
// لا نطلب زرًا منفصلًا للبوصلة: أندرويد يبدأ تلقائيًا بعد GPS، وiOS يأخذ الإذن مع أول لمسة.
document.addEventListener("pointerdown", function firstUserGestureForCompass(){
  if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function" && locationIsPrecise && !compassListening && !compassPermissionGestureUsed) {
    compassPermissionGestureUsed = true;
    enableCompass().catch(error => { compassPermissionGestureUsed = false; console.warn("Compass permission:", error); });
  }
}, { passive: true });
$("showMapBtn").addEventListener("click",()=>{
  const wrap=$("qiblaMapWrap");
  wrap.hidden=!wrap.hidden;
  if(!wrap.hidden){
    if(latitude==null||longitude==null){toast("جارٍ تحديد موقعك؛ اسمح بإذن الموقع أولاً");return;}
    const pad=0.12, bbox=[longitude-pad,latitude-pad,longitude+pad,latitude+pad].join("%2C");
    $("qiblaMap").src=`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`;
  }
});
let googleTranslateLoaded = false;
let googleTranslateLoading = false;
let languageObserver = null;
let languageWidgetTimer = null;
let pendingLanguageCode = null;
const APP_LANGUAGE_STORAGE = "sakinat-app-language";
const RTL_LANGUAGE_CODES = new Set(["ar", "fa", "he", "ur", "ps", "sd", "ug", "yi", "dv", "ckb"]);
function applyDocumentLanguage(code) {
  const normalized = String(code || "ar").toLowerCase();
  document.documentElement.lang = normalized;
  document.documentElement.dir = RTL_LANGUAGE_CODES.has(normalized.split("-")[0]) ? "rtl" : "ltr";
}
function restoreDocumentLanguage() {
  try {
    const savedLanguage = localStorage.getItem(APP_LANGUAGE_STORAGE) || "ar";
    applyDocumentLanguage(savedLanguage);
    if (savedLanguage !== "ar") loadGoogleTranslate();
  } catch (_) { applyDocumentLanguage("ar"); }
}
const LANGUAGE_FALLBACK = [
  ["af","Afrikaans"],["sq","Albanian"],["am","Amharic"],["ar","Arabic"],["hy","Armenian"],["as","Assamese"],["ay","Aymara"],["az","Azerbaijani"],["bm","Bambara"],["eu","Basque"],["be","Belarusian"],["bn","Bengali"],["bho","Bhojpuri"],["bs","Bosnian"],["bg","Bulgarian"],["my","Burmese"],["ca","Catalan"],["ceb","Cebuano"],["ny","Chichewa"],["zh-CN","Chinese (Simplified)"],["zh-TW","Chinese (Traditional)"],["co","Corsican"],["hr","Croatian"],["cs","Czech"],["da","Danish"],["dv","Dhivehi"],["doi","Dogri"],["nl","Dutch"],["en","English"],["eo","Esperanto"],["et","Estonian"],["ee","Ewe"],["tl","Filipino"],["fi","Finnish"],["fr","French"],["fy","Frisian"],["gl","Galician"],["ka","Georgian"],["de","German"],["el","Greek"],["gn","Guarani"],["gu","Gujarati"],["ht","Haitian Creole"],["ha","Hausa"],["haw","Hawaiian"],["he","Hebrew"],["hi","Hindi"],["hmn","Hmong"],["hu","Hungarian"],["is","Icelandic"],["ig","Igbo"],["ilo","Ilocano"],["id","Indonesian"],["ga","Irish"],["it","Italian"],["ja","Japanese"],["jv","Javanese"],["kn","Kannada"],["kk","Kazakh"],["km","Khmer"],["rw","Kinyarwanda"],["gom","Konkani"],["ko","Korean"],["ku","Kurdish (Kurmanji)"],["ckb","Kurdish (Sorani)"],["ky","Kyrgyz"],["lo","Lao"],["la","Latin"],["lv","Latvian"],["ln","Lingala"],["lt","Lithuanian"],["lg","Luganda"],["lb","Luxembourgish"],["mk","Macedonian"],["mai","Maithili"],["mg","Malagasy"],["ms","Malay"],["ml","Malayalam"],["mt","Maltese"],["mi","Maori"],["mr","Marathi"],["mni-Mtei","Meiteilon (Manipuri)"],["lus","Mizo"],["mn","Mongolian"],["ne","Nepali"],["no","Norwegian"],["or","Odia"],["om","Oromo"],["ps","Pashto"],["fa","Persian"],["pl","Polish"],["pt","Portuguese"],["pa","Punjabi"],["qu","Quechua"],["ro","Romanian"],["ru","Russian"],["sm","Samoan"],["sa","Sanskrit"],["gd","Scots Gaelic"],["nso","Sepedi"],["sr","Serbian"],["st","Sesotho"],["sn","Shona"],["sd","Sindhi"],["si","Sinhala"],["sk","Slovak"],["sl","Slovenian"],["so","Somali"],["es","Spanish"],["su","Sundanese"],["sw","Swahili"],["sv","Swedish"],["tg","Tajik"],["ta","Tamil"],["tt","Tatar"],["te","Telugu"],["th","Thai"],["ti","Tigrinya"],["ts","Tsonga"],["tr","Turkish"],["tk","Turkmen"],["tw","Twi"],["uk","Ukrainian"],["ur","Urdu"],["ug","Uyghur"],["uz","Uzbek"],["vi","Vietnamese"],["cy","Welsh"],["xh","Xhosa"],["yi","Yiddish"],["yo","Yoruba"],["zu","Zulu"]
];
const languageNamesArabic = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["ar"], { type: "language" }) : null;
let languageItems = LANGUAGE_FALLBACK.map(([code, english]) => ({ code, name: languageNamesArabic?.of(code) || english, alias: english }));
function renderLanguageOptions(query = "") {
  const host = $("languageOptions");
  if (!host) return;
  const q = normalizeArabic(query);
  const filtered = languageItems.filter(item => !q || normalizeArabic(item.name).includes(q) || normalizeArabic(item.alias || "").includes(q) || normalizeArabic(item.code).includes(q));
  host.replaceChildren();
  if (!filtered.length) {
    const empty = document.createElement("div"); empty.className = "mushaf-picker-empty"; empty.textContent = "لا توجد لغة مطابقة. جرّب اسمًا آخر."; host.appendChild(empty); return;
  }
  const fragment = document.createDocumentFragment();
  filtered.forEach(item => {
    const button = document.createElement("button");
    button.type = "button"; button.className = "language-option"; button.setAttribute("role", "option");
    button.dataset.languageCode = item.code; button.textContent = item.name;
    button.addEventListener("click", () => selectAppLanguage(item.code));
    fragment.appendChild(button);
  });
  host.appendChild(fragment);
  $("languageStatus").textContent = `${filtered.length.toLocaleString("ar-EG")} لغة في القائمة — يتم التحقق من دعم الترجمة عند الاختيار`;
}
function readGoogleLanguageList() {
  const combo = document.querySelector("#google_translate_element select.goog-te-combo") || document.querySelector("select.goog-te-combo");
  if (!combo || combo.options.length < 2) return false;
  languageItems = Array.from(combo.options).filter(option => option.value).map(option => ({
    code: option.value,
    name: languageNamesArabic?.of(option.value) || option.textContent.trim(),
    alias: option.textContent.trim()
  }));
  // Add Arabic as an explicit reset-to-original choice if Google doesn't include it.
  if (!languageItems.some(item => item.code === "ar")) languageItems.unshift({ code: "ar", name: "العربية — اللغة الأصلية" });
  googleTranslateLoaded = true; googleTranslateLoading = false;
  $("languageStatus").textContent = "تم تحميل اللغات المتاحة";
  renderLanguageOptions($("languageSearch").value);
  if (pendingLanguageCode) {
    const requested = pendingLanguageCode; pendingLanguageCode = null;
    if (languageItems.some(item => item.code === requested)) applyLanguageToWidget(requested);
    else $("languageStatus").textContent = "خدمة الترجمة لا توفر هذه اللغة حاليًا. اختر لغة أخرى من القائمة.";
  }
  if (languageObserver) { languageObserver.disconnect(); languageObserver = null; }
  if (languageWidgetTimer) { clearInterval(languageWidgetTimer); languageWidgetTimer = null; }
  return true;
}
function initGoogleTranslateWidget() {
  if (!window.google?.translate?.TranslateElement) return;
  try {
    new google.translate.TranslateElement({ pageLanguage: "ar", autoDisplay: false }, "google_translate_element");
    if (readGoogleLanguageList()) return;
    if (languageObserver) languageObserver.disconnect();
    languageObserver = new MutationObserver(() => readGoogleLanguageList());
    languageObserver.observe(document.body, { childList: true, subtree: true });
    let attempts = 0;
    languageWidgetTimer = setInterval(() => {
      attempts++;
      if (readGoogleLanguageList()) return;
      if (attempts >= 100) {
        clearInterval(languageWidgetTimer); languageWidgetTimer = null;
        googleTranslateLoading = false;
        $("languageStatus").textContent = "تعذر جلب اللغات الآن. تحقق من الإنترنت ثم افتح القائمة مرة أخرى.";
      }
    }, 150);
  } catch (error) {
    googleTranslateLoading = false;
    console.error("Translate widget init:", error);
    $("languageStatus").textContent = "تعذر تحميل قائمة اللغات. حاول مرة أخرى.";
  }
}
window.googleTranslateElementInit = initGoogleTranslateWidget;
function loadGoogleTranslate() {
  if (googleTranslateLoaded) { renderLanguageOptions($("languageSearch").value); return; }
  if (googleTranslateLoading) return;
  googleTranslateLoading = true;
  $("languageStatus").textContent = "جارٍ تحميل اللغات المتاحة...";
  const script = document.createElement("script");
  script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  script.async = true;
  script.onerror = () => { googleTranslateLoading = false; $("languageStatus").textContent = "تعذر الاتصال بخدمة اللغات. تحقق من الإنترنت ثم حاول مرة أخرى."; };
  document.head.appendChild(script);
}
function applyLanguageToWidget(code) {
  const combo = document.querySelector("#google_translate_element select.goog-te-combo") || document.querySelector("select.goog-te-combo");
  if (!combo) return false;
  combo.value = code;
  if (combo.value !== code) return false;
  combo.dispatchEvent(new Event("change", { bubbles: true }));
  $("languagePanel").hidden = true;
  return true;
}
function selectAppLanguage(code) {
  if (code === "ar") {
    localStorage.removeItem(APP_LANGUAGE_STORAGE);
    applyDocumentLanguage("ar");
    document.cookie = "googtrans=/ar/ar;path=/;max-age=31536000";
    const host = location.hostname;
    if (host && host.includes(".")) document.cookie = `googtrans=/ar/ar;domain=${host};path=/;max-age=31536000`;
    location.reload();
    return;
  }
  if (googleTranslateLoaded) {
    if (!applyLanguageToWidget(code)) $("languageStatus").textContent = "خدمة الترجمة لا توفر هذه اللغة حاليًا. اختر لغة أخرى من القائمة.";
    else { localStorage.setItem(APP_LANGUAGE_STORAGE, code); applyDocumentLanguage(code); }
    return;
  }
  localStorage.setItem(APP_LANGUAGE_STORAGE, code);
  applyDocumentLanguage(code);
  pendingLanguageCode = code;
  $("languageStatus").textContent = "جارٍ تهيئة الترجمة وتطبيق اللغة التي اخترتها...";
  loadGoogleTranslate();
}
$("languageToggle").addEventListener("click", () => {
  const panel = $("languagePanel"); panel.hidden = !panel.hidden;
  if (!panel.hidden) { renderLanguageOptions($("languageSearch").value); $("languageSearch").focus(); loadGoogleTranslate(); }
});
$("languageSearch").addEventListener("input", event => renderLanguageOptions(event.target.value));
$("quranSearch").addEventListener("input", e => { clearTimeout(searchTimer); searchTimer=setTimeout(()=>searchQuran(e.target.value),280); });
$("clearQuranSearch").addEventListener("click",()=>{ $("quranSearch").value=""; searchQuran(""); });
$("reciterPickerToggle").addEventListener("click", () => {
  const menu = $("reciterPickerMenu");
  if (menu.hidden) openPickerMenu('reciter'); else closePickerMenu('reciter');
});
$("surahPickerToggle").addEventListener("click", () => {
  const menu = $("surahPickerMenu");
  if (menu.hidden) openPickerMenu('surah'); else closePickerMenu('surah');
});
$("reciterSearch").addEventListener("input", e => {
  clearTimeout(reciterSearchTimer);
  reciterSearchTimer = setTimeout(() => searchReciters(e.target.value), 90);
});
$("surahSearch").addEventListener("input", e => {
  clearTimeout(surahSearchTimer);
  surahSearchTimer = setTimeout(() => searchSurahs(e.target.value), 90);
});
$("reciterSearch").addEventListener("keydown", e => {
  if (e.key === "Escape") closePickerMenu("reciter");
  if (e.key === "Enter") { const first = $("reciterSearchResults").querySelector("[data-reciter-id]"); if (first) { e.preventDefault(); first.click(); } }
});
$("surahSearch").addEventListener("keydown", e => {
  if (e.key === "Escape") closePickerMenu("surah");
  if (e.key === "Enter") { const first = $("surahSearchResults").querySelector("[data-surah-number]"); if (first) { e.preventDefault(); first.click(); } }
});
document.addEventListener("click", e => {
  if (!e.target.closest("#reciterPicker")) closePickerMenu("reciter");
  if (!e.target.closest("#surahPicker")) closePickerMenu("surah");
});
$("reciterSelect").addEventListener("change",e=>{
  selectedTimingRead = null;
  renderMoshafOptions(e.target.value);
  const n=Number($("surahSelect").value);
  if(n && currentAyahs.length){ playSelectedSurah(false); loadAyahTimings(n,selectedMoshaf); }
});
$("moshafSelect").addEventListener("change",()=>{
  selectedTimingRead = null;
  updateSelectedMoshaf();
  const n=Number($("surahSelect").value);
  if(n && currentAyahs.length){ playSelectedSurah(false); loadAyahTimings(n,selectedMoshaf); }
});
$("surahSelect").addEventListener("change",()=>loadSurah());
$("readWithSheikhBtn").addEventListener("click",()=>setReadAlong(!isReadAlong));
$("prevSurahBtn").addEventListener("click",()=>goSurah(-1));
$("nextSurahBtn").addEventListener("click",()=>goSurah(1));
$("playPauseQuranBtn").addEventListener("click",()=>{const a=$("quranAudio"); if(a.paused) { if(!a.src) playSelectedSurah(true); else a.play().catch(()=>toast("تعذر تشغيل التلاوة")); } else a.pause();});
$("quranSpeed").addEventListener("change",e=>{$("quranAudio").playbackRate=Number(e.target.value);});
$("quranAudio").addEventListener("play",()=>{$("playPauseQuranBtn").textContent="Ⅱ"; if(quranSyncTimer) clearInterval(quranSyncTimer); quranSyncTimer=setInterval(syncAyahWithAudio,150); if(!currentAyahTimings.length && selectedMoshaf && currentSurahData) loadAyahTimings(currentSurahData.number, selectedMoshaf); });
$("quranAudio").addEventListener("pause",()=>{$("playPauseQuranBtn").textContent="▶"; if(quranSyncTimer){clearInterval(quranSyncTimer);quranSyncTimer=null;}});
$("quranAudio").addEventListener("ended",()=>{if($("repeatCurrentAyah").checked && currentAyahTimings.length) { const t=currentAyahTimings.find(x=>Number(x.ayah)===currentAyahs[selectedAyahIndex]?.numberInSurah); if(t){$("quranAudio").currentTime=Number(t.start_time)/1000; $("quranAudio").play().catch(()=>{});} }});
$("quranAudio").addEventListener("timeupdate",syncAyahWithAudio);
$("quranAudio").addEventListener("seeked",syncAyahWithAudio);
$("quranAudio").addEventListener("loadedmetadata",syncAyahWithAudio);
$("tasbihButton").addEventListener("click",incrementTasbih);
$("saveHifzPlanBtn").addEventListener("click",saveHifzPlan);
$("completeHifzBtn").addEventListener("click",completeHifzToday);
["hifzPlanName","hifzDailyAmount","hifzUnit","hifzDays","hifzNotes"].forEach(id=>$(id).addEventListener("change",saveHifzPlan));
$("resetTasbihBtn").addEventListener("click", event => {
  event.preventDefault();
  localStorage.setItem("alqibla-tasbih", "0");
  updateTasbihDisplay();
  $("tasbihCount").textContent = "٠";
});
$("dhikrSelect").addEventListener("change",updateTasbihDisplay);
$("themeBtn").addEventListener("click",()=>{const t=document.body.classList.contains("light")?"dark":"light";settings.theme=t;saveSettings();applyTheme(t);});
$("shareBtn").addEventListener("click", async () => {
  const shareData = { title: "سكينة الرحمن", text: "تطبيق سكينة الرحمن للقبلة ومواقيت الصلاة والقرآن والأذكار", url: location.href };
  try {
    if (navigator.share && (!navigator.canShare || navigator.canShare(shareData))) await navigator.share(shareData);
    else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(location.href); toast("تم نسخ رابط التطبيق للمشاركة"); }
    else toast("انسخ رابط التطبيق من شريط العنوان لمشاركته");
  } catch (error) { if (error?.name !== "AbortError") toast("تعذرت المشاركة من هذا المتصفح"); }
});
$("themeSelect").addEventListener("change",e=>{settings.theme=e.target.value;saveSettings();applyTheme(e.target.value);});
$("methodSelect").addEventListener("change",()=>{settings.method=$("methodSelect").value;saveSettings();loadPrayerTimes();});
$("notificationsToggle").addEventListener("change", async e => {
  if (e.target.checked) {
    await enableNotifications();
  } else {
    settings.notifications = false; saveSettings();
    if (oneSignalConfigured) {
      callOneSignal(OneSignal => OneSignal.User.PushSubscription.optOut())
        .catch(error => console.warn("OneSignal opt-out failed", error));
    }
  }
});
$("testNotificationBtn").addEventListener("click", async () => {
  if (!("Notification" in window)) { toast("المتصفح لا يدعم الإشعارات"); return; }
  try {
    if (oneSignalConfigured) {
      initializeOneSignal();
      const granted = await callOneSignal(async OneSignal => {
        const permission = await OneSignal.Notifications.requestPermission();
        if (permission) await OneSignal.User.PushSubscription.optIn();
        return permission;
      });
      if (granted) await showAppNotification("سكينة الرحمن | SAKINAT ALRAHMAN", "الإشعارات تعمل بنجاح بإذن الله.");
      else toast("لم يتم السماح بالإشعارات");
    } else {
      const permission = await Notification.requestPermission();
      if (permission === "granted") await showAppNotification("سكينة الرحمن | SAKINAT ALRAHMAN", "الإشعارات تعمل بنجاح بإذن الله.");
      else toast("لم يتم السماح بالإشعارات");
    }
  } catch (error) {
    console.error(error);
    toast("تعذر إرسال إشعار الاختبار؛ جرّبه بعد تشغيل التطبيق عبر HTTPS");
  }
});
$("clearDataBtn").addEventListener("click",()=>{if(confirm("سيتم مسح إعدادات التطبيق وعداد المسبحة المحفوظ. هل أنت متأكد؟")){localStorage.removeItem(STORAGE);localStorage.removeItem("alqibla-tasbih");localStorage.removeItem(HIFZ_STORAGE);localStorage.removeItem(HIFZ_LOG_STORAGE);location.reload();}});
$("adhanFile").addEventListener("change",()=>{});
restoreDocumentLanguage();
settings.theme=settings.theme||"dark";settings.method=settings.method||"5";
$("methodSelect").value=settings.method;applyTheme(settings.theme);
$("notificationsToggle").checked=!!settings.notifications;
renderAdhkar();updateTasbihDisplay();renderHifz();loadSurahList();loadReciters();setupAudio();
getLocation();
let iosCompassGestureRequested = false;
document.addEventListener("pointerdown", () => {
  if (iosCompassGestureRequested || compassListening || !locationIsPrecise || qiblaBearing == null) return;
  if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
    iosCompassGestureRequested = true;
    enableCompass().catch(error => console.warn("Compass permission gesture:", error));
  }
}, { passive: true });
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  if (oneSignalConfigured) initializeOneSignal();
  else navigator.serviceWorker.register("sw.js?v=20261203-search-in-picker-1").catch(console.warn);
}

// Recheck prayer times when the app returns to the foreground and after midnight.
document.addEventListener("visibilitychange", () => { if (!document.hidden) loadPrayerTimes(); });
window.addEventListener("focus", () => loadPrayerTimes());
setInterval(() => {
  const p = prayerZoneParts();
  const dayKey = `${p.year}-${p.month}-${p.day}`;
  if (window.__sakinahPrayerDay !== dayKey) { window.__sakinahPrayerDay = dayKey; loadPrayerTimes(); }
  else if (nextPrayer && nextPrayer.date <= new Date()) updateNextPrayer();
}, 30000);


// تسميع وتصحيح الآية المحددة في المصحف
let reciteRecognition = null;
let isRecitingAyah = false;

function tokenizeRecitation(text) {
  return normalizeArabic(text)
    .replace(/[^\u0621-\u064A0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function evaluateAyahRecitation(ayahText, spokenText) {
  const expectedWords = String(ayahText || "").trim().split(/\s+/).filter(Boolean);
  const expectedNorm = expectedWords.map(w => normalizeArabic(w).replace(/[^\u0621-\u064A0-9]/g, ""));
  const spokenTokens = tokenizeRecitation(spokenText);

  let matchedCount = 0;
  let spokenCursor = 0;

  const markedHtml = expectedWords.map((rawWord, idx) => {
    const target = expectedNorm[idx] || "";
    if (!target) return escapeHtml(rawWord);

    let foundAt = -1;
    for (let j = spokenCursor; j < Math.min(spokenTokens.length, spokenCursor + 4); j++) {
      if (spokenTokens[j] === target) {
        foundAt = j;
        break;
      }
    }

    if (foundAt !== -1) {
      matchedCount++;
      spokenCursor = foundAt + 1;
      return `<span class="recite-word-ok">${escapeHtml(rawWord)}</span>`;
    }

    if (spokenCursor < spokenTokens.length) {
      spokenCursor++;
      return `<span class="recite-word-diff" title="موضع اختلاف">${escapeHtml(rawWord)}</span>`;
    }

    return `<span class="recite-word-miss" title="لم يُسمع بعد">${escapeHtml(rawWord)}</span>`;
  }).join(" ");

  const total = Math.max(1, expectedNorm.filter(Boolean).length);
  const accuracy = Math.round((matchedCount / total) * 100);
  return { matchedCount, total, accuracy, markedHtml };
}

function stopAyahRecitation() {
  isRecitingAyah = false;
  const btn = $("reciteCheckBtn");
  if (btn) btn.textContent = "🎤 ابدأ التسميع للآية المحددة";
  if (reciteRecognition) {
    try { reciteRecognition.stop(); } catch (_) {}
  }
}

function startAyahRecitation() {
  if (!currentAyahs.length || !currentAyahs[selectedAyahIndex]) {
    toast("اختر سورة وآية أولاً لبدء التسميع");
    return;
  }
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    toast("المتصفح أو الجهاز الحالي لا يدعم التعرّف الصوتي للتسميع");
    return;
  }

  const currentAyah = currentAyahs[selectedAyahIndex];
  const btn = $("reciteCheckBtn");
  const box = $("reciteFeedback");

  if (isRecitingAyah) {
    stopAyahRecitation();
    return;
  }

  try {
    reciteRecognition = new SpeechRec();
    reciteRecognition.lang = "ar-SA";
    reciteRecognition.interimResults = true;
    reciteRecognition.maxAlternatives = 1;

    isRecitingAyah = true;
    if (btn) btn.textContent = "⏹ إيقاف التسميع";
    if (box) {
      box.hidden = false;
      box.innerHTML = `<div class="recite-summary">جارٍ الاستماع لتسميع الآية (${Number(currentAyah.numberInSurah).toLocaleString("ar-EG")})...</div><div class="recite-heard">تحدث بوضوح الآن</div>`;
    }

    reciteRecognition.onresult = event => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += " " + (event.results[i][0]?.transcript || "");
      }
      const cleanTranscript = transcript.trim();
      const result = evaluateAyahRecitation(currentAyah.text, cleanTranscript);
      if (box) {
        box.hidden = false;
        box.innerHTML = `
          <div class="recite-summary">نسبة المطابقة: ${result.accuracy}% (${result.matchedCount} من ${result.total} كلمة)</div>
          <div>${result.markedHtml}</div>
          <div class="recite-heard">ما تم سماعه: ${escapeHtml(cleanTranscript || "—")}</div>
        `;
      }
    };

    reciteRecognition.onerror = err => {
      console.warn("Speech recognition error:", err);
      stopAyahRecitation();
      toast("تعذر الاستماع؛ تأكد من إذن الميكروفون وتشغيله والاتصال بالإنترنت");
    };

    reciteRecognition.onend = () => {
      isRecitingAyah = false;
      if (btn) btn.textContent = "🎤 ابدأ التسميع للآية المحددة";
    };

    reciteRecognition.start();
  } catch (error) {
    console.warn("Start recitation failed:", error);
    stopAyahRecitation();
    toast("تعذر بدء التسميع على هذا الجهاز");
  }
}

if ($("reciteCheckBtn")) {
  $("reciteCheckBtn").addEventListener("click", startAyahRecitation);
}


// خانة التصحيح المستقلة: تحديد النطاق من آية إلى آية والتسميع
let reciteRangeAyahs = [];
let reciteRangeRecognition = null;
let isRecitingRange = false;

function populateReciteSurahOptions() {
  const select = $("reciteSurahSelect");
  if (!select || !Array.isArray(quranSurahs) || !quranSurahs.length) return;
  const currentVal = select.value || $("surahSelect")?.value || "1";
  select.innerHTML = '<option value="">اختر السورة</option>' +
    quranSurahs.map(s => `<option value="${s.number}">${s.number} - ${escapeHtml(s.name)}</option>`).join('');
  if (quranSurahs.some(s => String(s.number) === String(currentVal))) {
    select.value = String(currentVal);
  }
}

function syncReciteAyahBounds(keepCurrent = true) {
  const fromSel = $("reciteFromAyah");
  const toSel = $("reciteToAyah");
  if (!fromSel || !toSel) return;

  const total = reciteRangeAyahs.length || 1;
  let fromNum = keepCurrent ? Number(fromSel.value || 1) : 1;
  let toNum = keepCurrent ? Number(toSel.value || total) : total;

  fromNum = Math.min(total, Math.max(1, fromNum));
  toNum = Math.min(total, Math.max(fromNum, toNum));

  const optionsHtml = Array.from({ length: total }, (_, idx) => {
    const n = idx + 1;
    return `<option value="${n}">${n.toLocaleString("ar-EG")}</option>`;
  }).join("");

  fromSel.innerHTML = optionsHtml;
  toSel.innerHTML = optionsHtml;
  fromSel.value = String(fromNum);
  toSel.value = String(toNum);
  renderReciteRangePreview();
}

function getSelectedReciteRangeAyahs() {
  if (!reciteRangeAyahs.length) return [];
  const total = reciteRangeAyahs.length;
  let fromNum = Number($("reciteFromAyah")?.value || 1);
  let toNum = Number($("reciteToAyah")?.value || total);
  fromNum = Math.min(total, Math.max(1, fromNum));
  toNum = Math.min(total, Math.max(fromNum, toNum));
  return reciteRangeAyahs.slice(fromNum - 1, toNum);
}

function renderReciteRangePreview() {
  const preview = $("reciteRangePreview");
  if (!preview) return;
  const surahNum = Number($("reciteSurahSelect")?.value || 0);
  if (!surahNum || !reciteRangeAyahs.length) {
    preview.innerHTML = 'اختر السورة ونطاق الآيات (من آية إلى آية) لعرض النص والبدء بالتسميع.';
    return;
  }
  const rangeAyahs = getSelectedReciteRangeAyahs();
  const firstNum = rangeAyahs[0]?.numberInSurah || 1;
  const lastNum = rangeAyahs[rangeAyahs.length - 1]?.numberInSurah || firstNum;
  const surahObj = quranSurahs.find(s => Number(s.number) === surahNum);
  const surahTitle = surahObj ? surahObj.name : `سورة ${surahNum}`;
  const versesText = rangeAyahs
    .map(a => `${escapeHtml(a.text)} <span class="mushaf-ayah-mark">۞${Number(a.numberInSurah).toLocaleString("ar-EG")}۞</span>`)
    .join(" ");

  preview.innerHTML = `<div class="recite-range-badge">${escapeHtml(surahTitle)} — من الآية ${Number(firstNum).toLocaleString("ar-EG")} إلى الآية ${Number(lastNum).toLocaleString("ar-EG")}</div><div>${versesText}</div>`;
}

async function loadReciteSurahRange(surahNumber) {
  const preview = $("reciteRangePreview");
  const num = Number(surahNumber);
  if (!num) {
    reciteRangeAyahs = [];
    renderReciteRangePreview();
    return;
  }
  if (preview) preview.innerHTML = '<div class="empty">جارٍ تحميل آيات السورة للنطاق...</div>';
  try {
    const res = await fetch(`https://api.alquran.cloud/v1/surah/${num}/quran-uthmani`);
    if (!res.ok) throw new Error("Failed to load surah range");
    const json = await res.json();
    if (json.code !== 200 || !Array.isArray(json.data?.ayahs)) throw new Error("Invalid surah payload");
    reciteRangeAyahs = json.data.ayahs;
    syncReciteAyahBounds(false);
  } catch (err) {
    console.warn("Recite surah load error:", err);
    reciteRangeAyahs = [];
    if (preview) preview.innerHTML = '<div class="empty">تعذر تحميل آيات السورة؛ تحقق من الاتصال بالإنترنت.</div>';
  }
}

function stopReciteRange() {
  isRecitingRange = false;
  const btn = $("reciteRangeBtn");
  if (btn) btn.textContent = "🎤 ابدأ التسميع للنطاق المحدد";
  if (reciteRangeRecognition) {
    try { reciteRangeRecognition.stop(); } catch (_) {}
  }
}

function startReciteRange() {
  const rangeAyahs = getSelectedReciteRangeAyahs();
  if (!rangeAyahs.length) {
    toast("اختر السورة ونطاق الآيات أولاً");
    return;
  }
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    toast("المتصفح أو الجهاز الحالي لا يدعم التعرّف الصوتي للتسميع");
    return;
  }

  const btn = $("reciteRangeBtn");
  const box = $("reciteRangeFeedback");

  if (isRecitingRange) {
    stopReciteRange();
    return;
  }

  const combinedText = rangeAyahs.map(a => a.text).join(" ");
  const firstNum = rangeAyahs[0].numberInSurah;
  const lastNum = rangeAyahs[rangeAyahs.length - 1].numberInSurah;

  try {
    reciteRangeRecognition = new SpeechRec();
    reciteRangeRecognition.lang = "ar-SA";
    reciteRangeRecognition.interimResults = true;
    reciteRangeRecognition.maxAlternatives = 1;

    isRecitingRange = true;
    if (btn) btn.textContent = "⏹ إيقاف التسميع";
    if (box) {
      box.hidden = false;
      box.innerHTML = `<div class="recite-summary">جارٍ الاستماع للنطاق من الآية ${Number(firstNum).toLocaleString("ar-EG")} إلى ${Number(lastNum).toLocaleString("ar-EG")}...</div><div class="recite-heard">تحدث بوضوح الآن</div>`;
    }

    reciteRangeRecognition.onresult = event => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += " " + (event.results[i][0]?.transcript || "");
      }
      const cleanTranscript = transcript.trim();
      const result = evaluateAyahRecitation(combinedText, cleanTranscript);
      if (box) {
        box.hidden = false;
        box.innerHTML = `
          <div class="recite-summary">نسبة المطابقة للنطاق (${Number(firstNum).toLocaleString("ar-EG")} - ${Number(lastNum).toLocaleString("ar-EG")}): ${result.accuracy}% (${result.matchedCount} من ${result.total} كلمة)</div>
          <div>${result.markedHtml}</div>
          <div class="recite-heard">ما تم سماعه: ${escapeHtml(cleanTranscript || "—")}</div>
        `;
      }
    };

    reciteRangeRecognition.onerror = err => {
      console.warn("Range speech error:", err);
      stopReciteRange();
      toast("تعذر الاستماع؛ تأكد من إذن الميكروفون وتشغيله والاتصال بالإنترنت");
    };

    reciteRangeRecognition.onend = () => {
      isRecitingRange = false;
      if (btn) btn.textContent = "🎤 ابدأ التسميع للنطاق المحدد";
    };

    reciteRangeRecognition.start();
  } catch (err) {
    console.warn("Range recitation start error:", err);
    stopReciteRange();
    toast("تعذر بدء التسميع على هذا الجهاز");
  }
}

document.querySelectorAll('.tab[data-page="recite"]').forEach(tab => {
  tab.addEventListener("click", () => {
    populateReciteSurahOptions();
    const sel = $("reciteSurahSelect");
    if (sel && !sel.value && Array.isArray(quranSurahs) && quranSurahs.length) {
      sel.value = $("surahSelect")?.value || "1";
    }
    if (sel && sel.value && !reciteRangeAyahs.length) {
      loadReciteSurahRange(sel.value);
    }
  });
});

if ($("reciteSurahSelect")) {
  $("reciteSurahSelect").addEventListener("change", e => loadReciteSurahRange(e.target.value));
}
if ($("reciteFromAyah")) {
  $("reciteFromAyah").addEventListener("change", () => syncReciteAyahBounds(true));
}
if ($("reciteToAyah")) {
  $("reciteToAyah").addEventListener("change", () => syncReciteAyahBounds(true));
}
if ($("reciteRangeBtn")) {
  $("reciteRangeBtn").addEventListener("click", startReciteRange);
}


// تحسين التصحيح وإضافة فحص التجويد للنطاق المحدد في خانة التصحيح المستقلة
function stripDiacriticsForMatch(str) {
  return String(str || "")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0621-\u064A0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function analyzeRangeTajweed(ayahsList) {
  if (!Array.isArray(ayahsList) || !ayahsList.length) return [];
  const fullText = ayahsList.map(a => a.text || "").join(" ");
  const notes = [];

  // 1. الغنة (نون أو ميم مشددة)
  const ghunnahMatches = fullText.match(/[\u0646\u0645]\u0651/g);
  if (ghunnahMatches && ghunnahMatches.length) {
    notes.push(`<b>الغنة:</b> وردت (${ghunnahMatches.length.toLocaleString("ar-EG")}) موضعًا فيها نون أو ميم مشددة؛ احرص على إخراج غنة واضحة بمقدار حركتين.`);
  }

  // 2. القلقلة (حروف قطب جد ساكنة)
  const qalqalahMatches = fullText.match(/[ق ط ب ج د]\u0652/g);
  if (qalqalahMatches && qalqalahMatches.length) {
    notes.push(`<b>القلقلة:</b> وردت (${qalqalahMatches.length.toLocaleString("ar-EG")}) حروف قلقلة ساكنة (ق، ط، ب، ج، د)؛ انتبه لعدم إمالة حركتها نحو الفتح أو الكسر.`);
  }

  // 3. المدود وحروف اللين
  const maddMatches = fullText.match(/[اوي]\u0670|[اوي](?=\s|$)/g);
  if (maddMatches && maddMatches.length) {
    notes.push(`<b>المدود:</b> راعِ إتمام أزمنة المد الطبيعي والعارض للسكون عند الوقف على رؤوس الآيات دون بتر أو مطّ مفرط.`);
  }

  // 4. تفخيم وترقيق الراء واللام
  const raMatches = fullText.match(/ر[\u064E\u064F\u0650\u0651\u0652]/g);
  if (raMatches && raMatches.length) {
    notes.push(`<b>أحكام الراء:</b> راجع تفخيم الراء المفتوحة أو المضمومة وترقيق المكسورة بحسب حركتها وما قبلها.`);
  }

  if (!notes.length) {
    notes.push("<b>إرشاد التجويد:</b> اقرأ النطاق بتأنٍّ وتمهل، ورافق مخارج الحروف وأزمنة الغنة والمدود مع الوقف الصحيح عند نهاية كل آية.");
  }
  return notes;
}

function renderTajweedForSelectedRange() {
  const box = $("tajweedRangeBox");
  if (!box) return;
  const rangeAyahs = getSelectedReciteRangeAyahs();
  if (!rangeAyahs.length) {
    box.hidden = false;
    box.innerHTML = '<div class="tajweed-item">اختر السورة ونطاق الآيات أولاً لعرض تنبيهات التجويد.</div>';
    return;
  }
  const notes = analyzeRangeTajweed(rangeAyahs);
  const firstNum = rangeAyahs[0].numberInSurah;
  const lastNum = rangeAyahs[rangeAyahs.length - 1].numberInSurah;
  box.hidden = false;
  box.innerHTML = `
    <div><b>تنبيهات التجويد للنطاق (من الآية ${Number(firstNum).toLocaleString("ar-EG")} إلى ${Number(lastNum).toLocaleString("ar-EG")}):</b></div>
    ${notes.map(n => `<div class="tajweed-item">${n}</div>`).join("")}
  `;
}

// تحسين دالة التقييم للنطاق لتكون دقيقة وسريعة وتُظهر الكلمات الصحيحة والمختلفة والناقصة
function evaluateRangeRecitation(rangeAyahs, spokenText) {
  const expectedWords = rangeAyahs
    .map(a => String(a.text || "").trim())
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);

  const expectedNorm = expectedWords.map(w => stripDiacriticsForMatch(w));
  const spokenTokens = stripDiacriticsForMatch(spokenText).split(/\s+/).filter(Boolean);

  let matchedCount = 0;
  let spokenCursor = 0;

  const markedHtml = expectedWords.map((rawWord, idx) => {
    const target = expectedNorm[idx] || "";
    if (!target) return escapeHtml(rawWord);

    let foundAt = -1;
    const windowEnd = Math.min(spokenTokens.length, spokenCursor + 5);
    for (let j = spokenCursor; j < windowEnd; j++) {
      if (spokenTokens[j] === target) {
        foundAt = j;
        break;
      }
    }

    if (foundAt !== -1) {
      matchedCount++;
      spokenCursor = foundAt + 1;
      return `<span class="recite-word-ok" title="مطابق">${escapeHtml(rawWord)}</span>`;
    }

    if (spokenCursor < spokenTokens.length) {
      spokenCursor++;
      return `<span class="recite-word-diff" title="موضع تصحيح أو اختلاف">${escapeHtml(rawWord)}</span>`;
    }

    return `<span class="recite-word-miss" title="لم يُسمع بعد">${escapeHtml(rawWord)}</span>`;
  }).join(" ");

  const total = Math.max(1, expectedNorm.filter(Boolean).length);
  const accuracy = Math.min(100, Math.round((matchedCount / total) * 100));
  return { matchedCount, total, accuracy, markedHtml };
}

// ربط التسميع للنطاق بالدالة المحسّنة وتحديث التجويد تلقائيًا
const _origStartReciteRange = startReciteRange;
startReciteRange = function() {
  const rangeAyahs = getSelectedReciteRangeAyahs();
  if (!rangeAyahs.length) {
    toast("اختر السورة ونطاق الآيات أولاً");
    return;
  }
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    toast("المتصفح أو الجهاز الحالي لا يدعم التعرّف الصوتي للتسميع");
    return;
  }

  const btn = $("reciteRangeBtn");
  const box = $("reciteRangeFeedback");

  if (isRecitingRange) {
    stopReciteRange();
    return;
  }

  const firstNum = rangeAyahs[0].numberInSurah;
  const lastNum = rangeAyahs[rangeAyahs.length - 1].numberInSurah;

  try {
    reciteRangeRecognition = new SpeechRec();
    reciteRangeRecognition.lang = "ar-SA";
    reciteRangeRecognition.interimResults = true;
    reciteRangeRecognition.maxAlternatives = 1;

    isRecitingRange = true;
    if (btn) btn.textContent = "⏹ إيقاف التسميع";
    if (box) {
      box.hidden = false;
      box.innerHTML = `<div class="recite-summary">جارٍ الاستماع والتصحيح للنطاق من الآية ${Number(firstNum).toLocaleString("ar-EG")} إلى ${Number(lastNum).toLocaleString("ar-EG")}...</div><div class="recite-heard">ابدأ القراءة بوضوح الآن</div>`;
    }

    reciteRangeRecognition.onresult = event => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += " " + (event.results[i][0]?.transcript || "");
      }
      const cleanTranscript = transcript.trim();
      const result = evaluateRangeRecitation(rangeAyahs, cleanTranscript);
      if (box) {
        box.hidden = false;
        box.innerHTML = `
          <div class="recite-summary">نسبة المطابقة والتصحيح (${Number(firstNum).toLocaleString("ar-EG")} - ${Number(lastNum).toLocaleString("ar-EG")}): ${result.accuracy}% (${result.matchedCount} من ${result.total} كلمة)</div>
          <div>${result.markedHtml}</div>
          <div class="recite-heard">ما تم سماعه: ${escapeHtml(cleanTranscript || "—")}</div>
        `;
      }
    };

    reciteRangeRecognition.onerror = err => {
      console.warn("Range speech error:", err);
      stopReciteRange();
      toast("تعذر الاستماع؛ تأكد من إذن الميكروفون وتشغيله والاتصال بالإنترنت");
    };

    reciteRangeRecognition.onend = () => {
      isRecitingRange = false;
      if (btn) btn.textContent = "🎤 ابدأ التسميع والتصحيح للنطاق";
    };

    reciteRangeRecognition.start();
  } catch (err) {
    console.warn("Range recitation start error:", err);
    stopReciteRange();
    toast("تعذر بدء التسميع على هذا الجهاز");
  }
};

if ($("tajweedAnalyzeBtn")) {
  $("tajweedAnalyzeBtn").addEventListener("click", renderTajweedForSelectedRange);
}
if ($("reciteFromAyah")) {
  $("reciteFromAyah").addEventListener("change", () => {
    if ($("tajweedRangeBox") && !$("tajweedRangeBox").hidden) renderTajweedForSelectedRange();
  });
}
if ($("reciteToAyah")) {
  $("reciteToAyah").addEventListener("change", () => {
    if ($("tajweedRangeBox") && !$("tajweedRangeBox").hidden) renderTajweedForSelectedRange();
  });
}


// نظام التصحيح المزدوج: خانة الحدر (الكلام والحروف فقط) + خانة التجويد (الكلام + المدود والحركات والغنة والتنوين)
let activeReciteMode = "hadr";
let dualSpeechRec = null;
let isDualReciting = false;

function setReciteMode(mode) {
  activeReciteMode = mode === "tajweed" ? "tajweed" : "hadr";
  stopDualRecitation();

  const hadrBtn = $("modeHadrBtn");
  const tajweedBtn = $("modeTajweedBtn");
  const hadrPane = $("hadrPane");
  const tajweedPane = $("tajweedPane");
  const badge = $("reciteModeBadge");

  if (hadrBtn) hadrBtn.classList.toggle("active", activeReciteMode === "hadr");
  if (tajweedBtn) tajweedBtn.classList.toggle("active", activeReciteMode === "tajweed");
  if (hadrPane) hadrPane.hidden = activeReciteMode !== "hadr";
  if (tajweedPane) tajweedPane.hidden = activeReciteMode !== "tajweed";
  if (badge) {
    badge.textContent = activeReciteMode === "hadr" ? "خانة الحدر نشطة" : "خانة التجويد نشطة";
  }
}

function cleanLetterToken(w) {
  return String(w || "")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[إأآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0621-\u064A0-9]/g, "")
    .trim();
}

function charDiffDetails(expectedWord, spokenWord) {
  const a = [...cleanLetterToken(expectedWord)];
  const b = [...cleanLetterToken(spokenWord)];
  if (!a.length) return "";
  if (!b.length) return `حروف ناقصة (${a.join("")})`;
  const diffs = [];
  const maxLen = Math.max(a.length, b.length);
  for (let i = 0; i < maxLen; i++) {
    if (a[i] !== b[i]) {
      if (a[i] && !b[i]) diffs.push(`نقص حرف "${a[i]}"`);
      else if (!a[i] && b[i]) diffs.push(`زيادة حرف "${b[i]}"`);
      else diffs.push(`حرف "${a[i]}" سُمع "${b[i]}"`);
    }
  }
  return diffs.slice(0, 3).join("، ");
}

// تقييم الحدر: يركز على الكلام والحروف فقط (ناقص / مختلف / حرف متغير)
function evaluateHadrOnly(rangeAyahs, spokenText) {
  const expectedWords = rangeAyahs
    .map(a => String(a.text || "").trim())
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);

  const expectedClean = expectedWords.map(w => cleanLetterToken(w));
  const spokenWords = String(spokenText || "").trim().split(/\s+/).filter(Boolean);
  const spokenClean = spokenWords.map(w => cleanLetterToken(w)).filter(Boolean);

  let okCount = 0;
  let cursor = 0;
  const issues = [];

  const markedHtml = expectedWords.map((rawWord, idx) => {
    const target = expectedClean[idx] || "";
    if (!target) return escapeHtml(rawWord);

    let foundIdx = -1;
    const limit = Math.min(spokenClean.length, cursor + 5);
    for (let j = cursor; j < limit; j++) {
      if (spokenClean[j] === target) {
        foundIdx = j;
        break;
      }
    }

    if (foundIdx !== -1) {
      okCount++;
      cursor = foundIdx + 1;
      return `<span class="recite-word-ok" title="صحيح">${escapeHtml(rawWord)}</span>`;
    }

    if (cursor < spokenClean.length) {
      const heardWord = spokenWords[cursor] || spokenClean[cursor];
      const letterNote = charDiffDetails(rawWord, heardWord);
      issues.push(`كلمة "${escapeHtml(rawWord)}" (سُمع: "${escapeHtml(heardWord)}")${letterNote ? " — " + escapeHtml(letterNote) : ""}`);
      cursor++;
      return `<span class="recite-word-diff" title="مختلف أو حرف متغير">${escapeHtml(rawWord)}</span>`;
    }

    issues.push(`كلمة ناقصة: "${escapeHtml(rawWord)}"`);
    return `<span class="recite-word-miss" title="كلمة ناقصة">${escapeHtml(rawWord)}</span>`;
  }).join(" ");

  const total = Math.max(1, expectedClean.filter(Boolean).length);
  const accuracy = Math.min(100, Math.round((okCount / total) * 100));
  return { okCount, total, accuracy, markedHtml, issues };
}

// فحص مواضع التجويد (المدود والحركات 2 / 4 / 5 حركات، الغنة، التنوين) واكتشاف أي لخبطة يقولها المستخدم في الحركات أو الأحكام
function inspectRangeTajweedRules(rangeAyahs, spokenText = "") {
  const fullText = rangeAyahs.map(a => a.text || "").join(" ");
  const issues = [];
  const observations = [];

  // المدود وحساب الحركات المتوقعة (مد طبيعي 2 حركتين، متصل/منفصل 4 أو 5 حركات)
  const maddMatches = fullText.match(/[اوي]\u0670|[اوي](?=\s|$)/g) || [];
  if (maddMatches.length) {
    observations.push(`مواضع مدود (${maddMatches.length.toLocaleString("ar-EG")}): انتبه لزمن المد (2 حركتان للمد الطبيعي، أو 4–5 حركات عند مواضع المد الطويل/الواجب/الجائز).`);
  }

  // الغنة (نون أو ميم مشددة)
  const ghunnahMatches = fullText.match(/[\u0646\u0645]\u0651/g) || [];
  if (ghunnahMatches.length) {
    observations.push(`مواضع غنة (${ghunnahMatches.length.toLocaleString("ar-EG")}): احرص على غنة واضحة في النون والميم المشددتين.`);
  }

  // التنوين
  const tanweenMatches = fullText.match(/[\u064B\u064C\u064D]/g) || [];
  if (tanweenMatches.length) {
    observations.push(`مواضع تنوين (${tanweenMatches.length.toLocaleString("ar-EG")}): راعِ حكم التنوين (إظهار أو إدغام أو إخفاء أو إقلاب) حسب الحرف التالي.`);
  }

  // إذا نطق المستخدم أرقام حركات أو ذكر مدًا/غنة/تنوينًا بشكل مخالف للقاعدة
  const normSpoken = cleanLetterToken(spokenText);
  if (spokenText && spokenText.trim()) {
    const hasFive = /5|خمس|خمسة/.test(spokenText) || /خمس/.test(normSpoken);
    const hasFour = /4|اربع|اربعة/.test(spokenText) || /اربع/.test(normSpoken);
    const hasTwo = /2|اثنين|اتنين|حركتين/.test(spokenText) || /حركتين|اتنين|اثنين/.test(normSpoken);

    if (maddMatches.length && hasFive && !/مد متصل|واجب/.test(spokenText)) {
      issues.push("لخبطة في عدد حركات المد: ذكرت/نطقت 5 حركات في موضع مد طبيعي أو مضبوط على 4 حركات.");
    }
    if (maddMatches.length && hasTwo && /منفصل|متصل|عارض/.test(spokenText)) {
      issues.push("لخبطة في عدد حركات المد: ذكرت/نطقت حركتين فقط في موضع يحتاج 4 أو 5 حركات.");
    }
    if (hasFour && hasFive) {
      issues.push("تردد بين 4 و5 حركات في نفس الموضع؛ ثبّت مقدار الحركات بدقة.");
    }
  }

  if (!observations.length) {
    observations.push("اقرأ النطاق بتأنٍّ مع مراعاة مخارج الحروف والمدود والغنة والتنوين.");
  }

  return { issues, observations };
}

function stopDualRecitation() {
  isDualReciting = false;
  const hBtn = $("hadrStartBtn");
  const tBtn = $("tajweedStartBtn");
  if (hBtn) hBtn.textContent = "🎤 ابدأ التسميع (حدر)";
  if (tBtn) tBtn.textContent = "🎤 ابدأ التسميع (تجويد)";
  if (dualSpeechRec) {
    try { dualSpeechRec.stop(); } catch (_) {}
  }
}

function renderTajweedBoxOnly() {
  const box = $("tajweedRangeBox");
  if (!box) return;
  const rangeAyahs = getSelectedReciteRangeAyahs();
  if (!rangeAyahs.length) {
    box.hidden = false;
    box.innerHTML = '<div class="tajweed-item">اختر السورة ونطاق الآيات أولاً لعرض أحكام التجويد.</div>';
    return;
  }
  const info = inspectRangeTajweedRules(rangeAyahs, "");
  const firstNum = rangeAyahs[0].numberInSurah;
  const lastNum = rangeAyahs[rangeAyahs.length - 1].numberInSurah;
  box.hidden = false;
  box.innerHTML = `
    <div><b>أحكام التجويد للنطاق (من الآية ${Number(firstNum).toLocaleString("ar-EG")} إلى ${Number(lastNum).toLocaleString("ar-EG")}):</b></div>
    ${info.observations.map(o => `<div class="tajweed-item">${o}</div>`).join("")}
  `;
}

function startDualRecitation(mode) {
  const targetMode = mode === "tajweed" ? "tajweed" : "hadr";
  const rangeAyahs = getSelectedReciteRangeAyahs();
  if (!rangeAyahs.length) {
    toast("اختر السورة ونطاق الآيات أولاً");
    return;
  }
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    toast("المتصفح أو الجهاز الحالي لا يدعم التعرّف الصوتي للتسميع");
    return;
  }

  const activeBtn = targetMode === "tajweed" ? $("tajweedStartBtn") : $("hadrStartBtn");
  const feedbackBox = targetMode === "tajweed" ? $("tajweedFeedback") : $("hadrFeedback");

  if (isDualReciting && activeReciteMode === targetMode) {
    stopDualRecitation();
    return;
  }

  stopDualRecitation();
  activeReciteMode = targetMode;

  const firstNum = rangeAyahs[0].numberInSurah;
  const lastNum = rangeAyahs[rangeAyahs.length - 1].numberInSurah;

  try {
    dualSpeechRec = new SpeechRec();
    dualSpeechRec.lang = "ar-SA";
    dualSpeechRec.interimResults = true;
    dualSpeechRec.continuous = true;
    dualSpeechRec.maxAlternatives = 3;

    isDualReciting = true;
    if (activeBtn) activeBtn.textContent = "⏹ إيقاف التسميع";
    if (feedbackBox) {
      feedbackBox.hidden = false;
      feedbackBox.innerHTML = `<div class="recite-summary">جارٍ الاستماع بتركيز للنطاق (${Number(firstNum).toLocaleString("ar-EG")} - ${Number(lastNum).toLocaleString("ar-EG")})...</div><div class="recite-heard">انطق الآيات بوضوح الآن</div>`;
    }

    dualSpeechRec.onresult = event => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += " " + (event.results[i][0]?.transcript || "");
      }
      const cleanTranscript = transcript.trim();
      const wordRes = evaluateHadrOnly(rangeAyahs, cleanTranscript);

      if (targetMode === "hadr") {
        const hadrStatus = wordRes.issues.length === 0 && wordRes.okCount > 0
          ? `<div class="tajweed-status-ok">✅ ممتاز! الكلام والحروف في الحدر صحيحة (${wordRes.accuracy}%).</div>`
          : `<div class="tajweed-status-alert">⚠️ مواضع تحتاج تصحيح في الحدر (${wordRes.accuracy}% — ${wordRes.okCount} من ${wordRes.total} كلمة):</div>`;

        const issuesHtml = wordRes.issues.length
          ? `<div class="tajweed-notes-box"><b>ما يحتاج تصحيحًا (كلمات أو حروف):</b>${wordRes.issues.map(it => `<div class="tajweed-item">${it}</div>`).join("")}</div>`
          : "";

        if (feedbackBox) {
          feedbackBox.hidden = false;
          feedbackBox.innerHTML = `
            ${hadrStatus}
            <div>${wordRes.markedHtml}</div>
            ${issuesHtml}
            <div class="recite-heard">ما تم سماعه: ${escapeHtml(cleanTranscript || "—")}</div>
          `;
        }
      } else {
        const tajRes = inspectRangeTajweedRules(rangeAyahs, cleanTranscript);
        const allGood = wordRes.issues.length === 0 && tajRes.issues.length === 0 && wordRes.okCount > 0;

        const statusBanner = allGood
          ? `<div class="tajweed-status-ok">✅ تلاوتك وتجويدك في هذا النطاق صحيح تمامًا!</div>`
          : `<div class="tajweed-status-alert">🔍 نتيجة التصحيح والتجويد (${wordRes.accuracy}% مطابقة للكلمات):</div>`;

        const combinedNotes = [
          ...wordRes.issues.map(w => `<b>خطأ كلام/حرف:</b> ${w}`),
          ...tajRes.issues.map(t => `<b>ملاحظة تجويد/حركات:</b> ${t}`),
          ...tajRes.observations
        ];

        if (feedbackBox) {
          feedbackBox.hidden = false;
          feedbackBox.innerHTML = `
            ${statusBanner}
            <div>${wordRes.markedHtml}</div>
            <div class="tajweed-notes-box">
              <b>تفاصيل التجويد والحركات والغنة والتنوين:</b>
              ${combinedNotes.map(n => `<div class="tajweed-item">${n}</div>`).join("")}
            </div>
            <div class="recite-heard">ما تم سماعه: ${escapeHtml(cleanTranscript || "—")}</div>
          `;
        }
      }
    };

    dualSpeechRec.onerror = err => {
      console.warn("Dual speech error:", err);
      stopDualRecitation();
      toast("تعذر الاستماع؛ تأكد من إذن الميكروفون وتشغيله والاتصال بالإنترنت");
    };

    dualSpeechRec.onend = () => {
      isDualReciting = false;
      if (activeBtn) activeBtn.textContent = targetMode === "tajweed" ? "🎤 ابدأ التسميع (تجويد)" : "🎤 ابدأ التسميع (حدر)";
    };

    dualSpeechRec.start();
  } catch (err) {
    console.warn("Dual recitation start error:", err);
    stopDualRecitation();
    toast("تعذر بدء التسميع على هذا الجهاز");
  }
}

if ($("modeHadrBtn")) {
  $("modeHadrBtn").addEventListener("click", () => setReciteMode("hadr"));
}
if ($("modeTajweedBtn")) {
  $("modeTajweedBtn").addEventListener("click", () => setReciteMode("tajweed"));
}
if ($("hadrStartBtn")) {
  $("hadrStartBtn").addEventListener("click", () => startDualRecitation("hadr"));
}
if ($("tajweedStartBtn")) {
  $("tajweedStartBtn").addEventListener("click", () => startDualRecitation("tajweed"));
}
if ($("tajweedInspectBtn")) {
  $("tajweedInspectBtn").addEventListener("click", renderTajweedBoxOnly);
}


// محاولة دعم تنبيه وأذان العشاء عند انطفاء الشاشة أو رجوع الصفحة للواجهة
let pendingScreenOffAdhan = null;
let keepAwakeAudio = null;

function ensureScreenOffAdhanSupport() {
  try {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  } catch (_) {}

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({
            type: "APP_VISIBILITY",
            state: "hidden",
            prayer: "Isha"
          });
        }
      } catch (_) {}
    } else if (document.visibilityState === "visible") {
      if (pendingScreenOffAdhan && settings.adhanEnabled !== false) {
        const info = pendingScreenOffAdhan;
        pendingScreenOffAdhan = null;
        playConfiguredAdhan(false).catch(() => {});
        toast(`حان الآن وقت أذان ${info.label || "العشاء"}`);
      }
    }
  });
}

const _origPlayConfiguredAdhan = typeof playConfiguredAdhan === "function" ? playConfiguredAdhan : null;
if (_origPlayConfiguredAdhan) {
  playConfiguredAdhan = async function(isPreview = false) {
    if (!isPreview && document.visibilityState === "hidden") {
      pendingScreenOffAdhan = { label: "العشاء", at: Date.now() };
      try {
        if ("Notification" in window && Notification.permission === "granted" && navigator.serviceWorker?.ready) {
          const reg = await navigator.serviceWorker.ready;
          await reg.showNotification("سكينة الرحمن — أذان العشاء", {
            body: "حان الآن موعد أذان العشاء. افتح التطبيق لسماع الأذان.",
            icon: "logo.webp",
            badge: "logo.webp",
            tag: "sakinat-isha-adhan",
            renotify: true
          });
        }
      } catch (_) {}
    }
    return await _origPlayConfiguredAdhan(isPreview);
  };
}

ensureScreenOffAdhanSupport();


// تصحيح التجويد فقط بدقة عالية
let tajweedOnlyRec = null;
let isTajweedOnlyListening = false;

function normalizeTajweedText(str) {
  return String(str || "")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[إأآاٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0621-\u064A0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function editDistanceScore(a, b) {
  a = String(a || "");
  b = String(b || "");
  if (!a || !b) return 0;
  if (a === b) return 1;
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  const dist = dp[m][n];
  return Math.max(0, 1 - dist / Math.max(m, n));
}

function evaluateTajweedRecitation(rangeAyahs, spokenText) {
  const expectedWords = rangeAyahs
    .map(a => String(a.text || "").trim())
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);

  const expectedNorm = expectedWords.map(w => normalizeTajweedText(w));
  const spokenWords = String(spokenText || "").trim().split(/\s+/).filter(Boolean);
  const spokenNorm = spokenWords.map(w => normalizeTajweedText(w)).filter(Boolean);

  let okCount = 0;
  let cursor = 0;
  const wordMistakes = [];

  const markedHtml = expectedWords.map((rawWord, idx) => {
    const target = expectedNorm[idx] || "";
    if (!target) return escapeHtml(rawWord);

    let bestIdx = -1;
    let bestSim = 0;
    const searchEnd = Math.min(spokenNorm.length, cursor + 5);
    for (let j = cursor; j < searchEnd; j++) {
      const sim = editDistanceScore(target, spokenNorm[j]);
      if (sim > bestSim) {
        bestSim = sim;
        bestIdx = j;
      }
    }

    if (bestIdx !== -1 && (spokenNorm[bestIdx] === target || bestSim >= 0.75)) {
      okCount++;
      cursor = bestIdx + 1;
      return `<span class="recite-word-ok" title="مطابق">${escapeHtml(rawWord)}</span>`;
    }

    if (cursor < spokenNorm.length) {
      const heard = spokenWords[cursor] || spokenNorm[cursor];
      wordMistakes.push(`كلمة "${escapeHtml(rawWord)}" — سُمع: "${escapeHtml(heard)}"`);
      cursor++;
      return `<span class="recite-word-diff" title="يحتاج مراجعة">${escapeHtml(rawWord)}</span>`;
    }

    wordMistakes.push(`كلمة لم تُسمع أو ناقصة: "${escapeHtml(rawWord)}"`);
    return `<span class="recite-word-miss" title="لم يُسمع بعد">${escapeHtml(rawWord)}</span>`;
  }).join(" ");

  const total = Math.max(1, expectedNorm.filter(Boolean).length);
  const accuracy = Math.min(100, Math.round((okCount / total) * 100));
  return { okCount, total, accuracy, markedHtml, wordMistakes };
}

function stopTajweedOnlyRecitation() {
  isTajweedOnlyListening = false;
  const btn = $("tajweedOnlyStartBtn");
  if (btn) btn.textContent = "🎤 ابدأ التسميع بالتجويد";
  if (tajweedOnlyRec) {
    try { tajweedOnlyRec.stop(); } catch (_) {}
  }
}

function startTajweedOnlyRecitation() {
  const rangeAyahs = getSelectedReciteRangeAyahs();
  if (!rangeAyahs.length) {
    toast("اختر السورة ونطاق الآيات أولاً");
    return;
  }
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    toast("المتصفح أو الجهاز الحالي لا يدعم التعرّف الصوتي للتسميع");
    return;
  }

  const btn = $("tajweedOnlyStartBtn");
  const box = $("tajweedOnlyFeedback");

  if (isTajweedOnlyListening) {
    stopTajweedOnlyRecitation();
    return;
  }

  const firstNum = rangeAyahs[0].numberInSurah;
  const lastNum = rangeAyahs[rangeAyahs.length - 1].numberInSurah;

  try {
    tajweedOnlyRec = new SpeechRec();
    tajweedOnlyRec.lang = "ar-SA";
    tajweedOnlyRec.interimResults = true;
    tajweedOnlyRec.continuous = true;
    tajweedOnlyRec.maxAlternatives = 3;

    isTajweedOnlyListening = true;
    if (btn) btn.textContent = "⏹ إيقاف التسميع";
    if (box) {
      box.hidden = false;
      box.innerHTML = `<div class="recite-summary">جارٍ الاستماع وتصحيح التجويد للنطاق (${Number(firstNum).toLocaleString("ar-EG")} - ${Number(lastNum).toLocaleString("ar-EG")})...</div><div class="recite-heard">اقرأ بتجويد واضح الآن</div>`;
    }

    tajweedOnlyRec.onresult = event => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += " " + (event.results[i][0]?.transcript || "");
      }
      const cleanTranscript = transcript.trim();
      const res = evaluateTajweedRecitation(rangeAyahs, cleanTranscript);
      const taj = typeof inspectRangeTajweedRules === "function"
        ? inspectRangeTajweedRules(rangeAyahs, cleanTranscript)
        : { issues: [], observations: [] };

      const hasNoErrors = res.wordMistakes.length === 0 && taj.issues.length === 0 && res.okCount > 0;
      const banner = hasNoErrors
        ? `<div class="tajweed-status-ok">✅ أحسنت! التلاوة والتجويد في هذا النطاق صحيحان (${res.accuracy}%).</div>`
        : `<div class="tajweed-status-alert">🔍 نتيجة تصحيح التجويد (${res.accuracy}% مطابقة — ${res.okCount} من ${res.total} كلمة):</div>`;

      const notes = [
        ...res.wordMistakes.map(m => `<b>موضع تصحيح نصي:</b> ${m}`),
        ...taj.issues.map(t => `<b>تنبيه حركة/حكم تجويد:</b> ${t}`),
        ...taj.observations
      ];

      if (box) {
        box.hidden = false;
        box.innerHTML = `
          ${banner}
          <div>${res.markedHtml}</div>
          <div class="tajweed-notes-box">
            <b>ملاحظات التجويد (المدود والحركات 2/4/5 والغنة والتنوين):</b>
            ${notes.map(n => `<div class="tajweed-item">${n}</div>`).join("")}
          </div>
          <div class="recite-heard">ما تم سماعه: ${escapeHtml(cleanTranscript || "—")}</div>
        `;
      }
    };

    tajweedOnlyRec.onerror = err => {
      console.warn("Tajweed recitation error:", err);
      stopTajweedOnlyRecitation();
      toast("تعذر الاستماع؛ تأكد من إذن الميكروفون وتشغيله والاتصال بالإنترنت");
    };

    tajweedOnlyRec.onend = () => {
      isTajweedOnlyListening = false;
      if (btn) btn.textContent = "🎤 ابدأ التسميع بالتجويد";
    };

    tajweedOnlyRec.start();
  } catch (err) {
    console.warn("Tajweed recitation start error:", err);
    stopTajweedOnlyRecitation();
    toast("تعذر بدء التسميع على هذا الجهاز");
  }
}

if ($("tajweedOnlyStartBtn")) {
  $("tajweedOnlyStartBtn").addEventListener("click", startTajweedOnlyRecitation);
}
if ($("tajweedOnlyInspectBtn") && typeof renderTajweedBoxOnly === "function") {
  $("tajweedOnlyInspectBtn").addEventListener("click", renderTajweedBoxOnly);
}
