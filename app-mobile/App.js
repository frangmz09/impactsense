import React, { useState, useEffect, useRef } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Modal,
  useColorScheme,
  Share,
  Platform,
  PermissionsAndroid,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Slider from '@react-native-community/slider';
import { LineChart } from 'react-native-chart-kit';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Notifications from 'expo-notifications';
import { BleManager } from 'react-native-ble-plx';
import { Buffer } from 'buffer';
import * as Api from './src/sync/api';
import { construirPayloadSesion } from './src/sync/colaSesiones';
import { CuentaModal } from './src/sync/CuentaModal';
import { ResumenModal } from './src/sync/ResumenModal';

// --- Configuración global de notificaciones ---
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const screenWidth = Dimensions.get('window').width;
const CHART_WIDTH = screenWidth - 80;
const MAX_POINTS = 10;
// Intervalo de muestreo BLE (ms). Crucial para el cálculo temporal del VILR (g/ms).
const SAMPLE_INTERVAL_MS = 500;
const ABRUPT_RISE_THRESHOLD = 0.5; // g — umbral mínimo para "subida abrupta"
const NOTIFICATION_COOLDOWN_MS = 15000; // 15s anti-spam

// --- Configuración BLE ---
// TARGET_DEVICE_NAME es el PREFIJO del nombre anunciado por los nodos: el
// firmware agrega "_IZQ" o "_DER" según el nodo (ver firmware-nodo/config.h).
// Por eso acá se usa startsWith() al escanear, nunca comparación exacta.
const TARGET_DEVICE_NAME = process.env.EXPO_PUBLIC_TARGET_DEVICE_NAME;
const SERVICE_UUID = process.env.EXPO_PUBLIC_SERVICE_UUID;
const CHARACTERISTIC_UUID = process.env.EXPO_PUBLIC_CHARACTERISTIC_UUID;

// Ventana de escaneo: suficiente para encontrar 1 o 2 nodos cercanos.
const SCAN_WINDOW_MS = 4000;
const SIDES = ['IZQ', 'DER'];
const SIDE_LABELS = { IZQ: 'Pierna izquierda', DER: 'Pierna derecha' };
// Umbral orientativo (no clínicamente validado) para marcar el índice de
// simetría como "a revisar" en el reporte. Ajustable a futuro con más datos.
const SYMMETRY_ALERT_THRESHOLD_PCT = 15;

// Instancia global del manager BLE (debe ser única en toda la app)
const bleManager = new BleManager();

// --- Máquina de estados de la aplicación ---
const APP_STATE = {
  DISCONNECTED: 'disconnected',
  IDLE: 'idle',
  TRIAL: 'trial',
};

// --- Paleta de colores por tema ---
const THEME_PALETTE = {
  light: {
    background: '#F8FAFC',
    card: '#FFFFFF',
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
    border: '#E2E8F0',
    accent: '#2563EB',
    accentSoftBg: '#EFF6FF',
    dangerSoftBg: '#FEE2E2',
    dangerText: '#B91C1C',
    danger: '#EF4444',
    successSoftBg: '#DCFCE7',
    successText: '#15803D',
    success: '#22C55E',
    chartLine: '#3B82F6',
    chartLineDer: '#EF4444',
  },
  dark: {
    background: '#0F172A',
    card: '#1E293B',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    border: '#334155',
    accent: '#3B82F6',
    accentSoftBg: '#1E3A5F',
    dangerSoftBg: '#450A0A',
    dangerText: '#FCA5A5',
    danger: '#F87171',
    successSoftBg: '#052E16',
    successText: '#86EFAC',
    success: '#4ADE80',
    chartLine: '#60A5FA',
    chartLineDer: '#F87171',
  },
};

const THEME_OPTIONS = [
  { key: 'system', label: 'Sistema' },
  { key: 'light', label: 'Claro' },
  { key: 'dark', label: 'Oscuro' },
];

const LEG_OPTIONS = [
  { key: 'IZQ', label: 'Izquierda' },
  { key: 'DER', label: 'Derecha' },
];

function EduSection({ title, colors, children }) {
  return (
    <View style={styles.eduSection}>
      <View style={styles.eduSectionHeader}>
        <View style={[styles.eduAccentBar, { backgroundColor: colors.accent }]} />
        <Text style={[styles.eduSectionTitle, { color: colors.textPrimary }]}>
          {title}
        </Text>
      </View>
      <Text style={[styles.eduSectionText, { color: colors.textSecondary }]}>
        {children}
      </Text>
    </View>
  );
}

// --- Selector de tema reutilizable (se usa en Disconnected e Idle) ---
function ThemeSelector({ themePreference, onChange, colors }) {
  return (
    <View style={styles.themeSection}>
      <Text style={[styles.themeSectionLabel, { color: colors.textSecondary }]}>
        Apariencia
      </Text>
      <View style={[styles.themeSelectorRow, { borderColor: colors.border }]}>
        {THEME_OPTIONS.map((opt) => {
          const isActive = themePreference === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[
                styles.themePill,
                { backgroundColor: isActive ? colors.accent : 'transparent' },
              ]}
              onPress={() => onChange(opt.key)}
            >
              <Text
                style={[
                  styles.themePillText,
                  { color: isActive ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// --- Selector de pierna (solo modo con 1 nodo conectado) ---
function LegToggle({ singleLeg, onChange, colors }) {
  return (
    <View style={styles.themeSection}>
      <Text style={[styles.themeSectionLabel, { color: colors.textSecondary }]}>
        ¿En qué pierna lo llevás hoy?
      </Text>
      <View style={[styles.themeSelectorRow, { borderColor: colors.border }]}>
        {LEG_OPTIONS.map((opt) => {
          const isActive = singleLeg === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[
                styles.themePill,
                { backgroundColor: isActive ? colors.accent : 'transparent' },
              ]}
              onPress={() => onChange(opt.key)}
            >
              <Text
                style={[
                  styles.themePillText,
                  { color: isActive ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

export default function App() {
  // --- Tema ---
  const deviceColorScheme = useColorScheme();
  const [themePreference, setThemePreference] = useState('system');

  const activeTheme =
    themePreference === 'system'
      ? deviceColorScheme === 'dark'
        ? 'dark'
        : 'light'
      : themePreference;

  const colors = THEME_PALETTE[activeTheme];

  // --- Estado de la máquina del ensayo ---
  const [appState, setAppState] = useState(APP_STATE.DISCONNECTED);
  const [threshold, setThreshold] = useState(10);
  const [metrics, setMetrics] = useState(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showEduModal, setShowEduModal] = useState(false);
  const [athleteName, setAthleteName] = useState('');
  const [isScanning, setIsScanning] = useState(false);

  // --- Cuenta y sincronización con el backend (opcional) ---
  const syncHabilitada = Api.apiConfigurada();
  const [cuenta, setCuenta] = useState(null);
  const [showCuentaModal, setShowCuentaModal] = useState(false);
  const [showResumenModal, setShowResumenModal] = useState(false);
  // null | 'enviando' | 'ok' | 'sin-cuenta' | 'sin-conexion' | 'rechazada'
  const [estadoSync, setEstadoSync] = useState(null);
  const cuentaRef = useRef(null);
  const trialStartRef = useRef(null);

  // --- Nodos conectados (1 = modo single, 2 = modo bilateral) ---
  const [connectedSides, setConnectedSides] = useState([]); // ej. ['IZQ'] o ['IZQ','DER']
  const [mode, setMode] = useState(null); // 'single' | 'bilateral' | null
  // En modo single, singleLeg es SOLO la etiqueta anatómica que elige el
  // usuario ("¿en qué pierna lo llevás hoy?"). Los datos siempre se guardan
  // bajo la clave del nodo (su sufijo de nombre BLE), que puede no coincidir.
  const [singleLeg, setSingleLeg] = useState(null);
  // Conexiones BLE iniciadas que todavía no terminaron (ok o error). Evita
  // decidir el modo antes de que terminen de conectarse los 2 nodos.
  const [pendingConnections, setPendingConnections] = useState(0);

  // --- Valores en vivo, por lado ---
  const [liveValues, setLiveValues] = useState({ IZQ: 0, DER: 0 });
  const [liveHistories, setLiveHistories] = useState({ IZQ: [], DER: [] });

  const fullDataRef = useRef({ IZQ: [], DER: [] });
  const risingSlopesRef = useRef({ IZQ: [], DER: [] });
  const prevValueRef = useRef({ IZQ: null, DER: null });
  const lastNotificationTimeRef = useRef({ IZQ: 0, DER: 0 });

  // Refs para evitar stale closures en el listener asíncrono de BLE.
  // nodesRef guarda, por lado, el Device y la Subscription de BLE activos.
  const nodesRef = useRef({
    IZQ: { device: null, subscription: null },
    DER: { device: null, subscription: null },
  });
  const scanTimeoutRef = useRef(null);
  const appStateRef = useRef(appState);
  const thresholdRef = useRef(threshold);
  const connectedSidesRef = useRef(connectedSides);
  const modeRef = useRef(mode);
  const singleLegRef = useRef(singleLeg);

  useEffect(() => {
    appStateRef.current = appState;
  }, [appState]);

  useEffect(() => {
    thresholdRef.current = threshold;
  }, [threshold]);

  useEffect(() => {
    connectedSidesRef.current = connectedSides;
  }, [connectedSides]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    singleLegRef.current = singleLeg;
  }, [singleLeg]);

  // Cuando termina el escaneo, ya no quedan conexiones en curso y hay al
  // menos un nodo conectado, pasamos de DISCONNECTED a IDLE y definimos el
  // modo (single o bilateral) según cuántos nodos quedaron conectados.
  useEffect(() => {
    if (isScanning) return;
    if (pendingConnections > 0) return;
    if (connectedSides.length === 0) return;
    if (appStateRef.current !== APP_STATE.DISCONNECTED) return;

    if (connectedSides.length >= 2) {
      setMode('bilateral');
    } else {
      setMode('single');
      setSingleLeg((prev) => prev || connectedSides[0]);
    }
    setAppState(APP_STATE.IDLE);
  }, [connectedSides, isScanning, pendingConnections]);

  useEffect(() => {
    const setupNotifications = async () => {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Alertas de Medición',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 250, 250],
            sound: 'alerta.wav', // sonido personalizado
          });
        }

        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== 'granted') {
          console.warn('El usuario no concedió permisos de notificación.');
        }
      } catch (error) {
        console.error('Error configurando notificaciones:', error);
      }
    };

    setupNotifications();
  }, []);

  // Limpieza del BleManager al desmontar la app por completo.
  useEffect(() => {
    return () => {
      SIDES.forEach((side) => {
        if (nodesRef.current[side].subscription) {
          nodesRef.current[side].subscription.remove();
        }
      });
      bleManager.destroy();
    };
  }, []);

  useEffect(() => {
    cuentaRef.current = cuenta;
  }, [cuenta]);

  // Al abrir la app: recuperar la cuenta guardada y subir lo que haya quedado pendiente.
  useEffect(() => {
    if (!syncHabilitada) return;
    Api.cargarCuenta()
      .then((guardada) => {
        setCuenta(guardada);
        if (guardada) {
          Api.sincronizarPendientes(guardada.token).catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const subirSesion = async (payload) => {
    if (!syncHabilitada || !payload) return;
    setEstadoSync('enviando');
    try {
      const token = cuentaRef.current ? cuentaRef.current.token : null;
      const r = await Api.encolarYSincronizar(payload, token);
      if (r.requiereLogin) setEstadoSync('sin-cuenta');
      else if (r.sinConexion || r.pendientes > 0) setEstadoSync('sin-conexion');
      else if (r.descartadas > 0 && r.enviadas === 0) setEstadoSync('rechazada');
      else setEstadoSync('ok');
    } catch (error) {
      console.warn('No se pudo guardar la sesión para sincronizar:', error);
      setEstadoSync('sin-conexion');
    }
  };

  const MENSAJES_SYNC = {
    enviando: 'Subiendo a tu historial...',
    ok: '✓ Guardada en tu historial',
    'sin-cuenta': 'Guardada en el teléfono: iniciá sesión para subirla a tu historial.',
    'sin-conexion': 'Sin conexión: quedó guardada y se sube sola más tarde.',
    rechazada: 'El servidor rechazó esta sesión (datos inválidos).',
  };

  const triggerCriticalImpactNotification = async (side, impactValue) => {
    const now = Date.now();
    const elapsed = now - lastNotificationTimeRef.current[side];

    if (elapsed < NOTIFICATION_COOLDOWN_MS) {
      return;
    }

    lastNotificationTimeRef.current[side] = now;

    const sideLabel =
      connectedSidesRef.current.length > 1
        ? ` (${side === 'IZQ' ? 'pierna izquierda' : 'pierna derecha'})`
        : '';

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Alerta de Impacto Crítico',
          body: `Se registró un PTA de ${impactValue.toFixed(1)} g${sideLabel}, por encima del umbral.`,
          sound: Platform.OS === 'ios' ? 'alerta_ios.caf' : 'alerta.wav',
        },
        trigger: null,
      });
    } catch (error) {
      console.error('Error al enviar la notificación local:', error);
    }
  };

  // --- Lógica de procesamiento de cada lectura real recibida por BLE ---
  // Procesa la lectura BLE de un nodo (identificado por "side"): actualiza
  // gráficos, calcula VILR y evalúa umbrales para ESE lado en particular.
  const procesarImpactoReal = (side, nuevoValor) => {
    if (!Number.isFinite(nuevoValor)) {
      console.warn(`Lectura BLE no numérica descartada (${side}).`);
      return;
    }
    setLiveValues((prev) => ({ ...prev, [side]: nuevoValor }));
    setLiveHistories((prev) => ({
      ...prev,
      [side]: [...prev[side], nuevoValor].slice(-MAX_POINTS),
    }));

    if (appStateRef.current === APP_STATE.TRIAL) {
      fullDataRef.current[side].push(nuevoValor);

      const prevValue = prevValueRef.current[side];
      if (prevValue !== null) {
        const diff = nuevoValor - prevValue;
        if (diff > ABRUPT_RISE_THRESHOLD) {
          risingSlopesRef.current[side].push(diff);
        }
      }
      prevValueRef.current[side] = nuevoValor;

      if (nuevoValor > thresholdRef.current) {
        triggerCriticalImpactNotification(side, nuevoValor);
      }
    }
  };

  // --- Conexión a un dispositivo ya encontrado durante el escaneo ---
  const connectToScannedDevice = async (scannedDevice, side) => {
    setPendingConnections((n) => n + 1);
    try {
      const device = await scannedDevice.connect();
      await device.discoverAllServicesAndCharacteristics();
      nodesRef.current[side].device = device;

      const subscription = device.monitorCharacteristicForService(
        SERVICE_UUID,
        CHARACTERISTIC_UUID,
        (error, characteristic) => {
          if (error) {
            console.log(`Error en la lectura (${side}):`, error);
            return;
          }

          const impactoDecodificado = Buffer.from(characteristic.value, 'base64').toString('ascii');
          const nuevoValor = parseFloat(impactoDecodificado);

          console.log(`Impacto recibido (${side}):`, nuevoValor);
          procesarImpactoReal(side, nuevoValor);
        }
      );
      nodesRef.current[side].subscription = subscription;

      setConnectedSides((prev) => (prev.includes(side) ? prev : [...prev, side]));
    } catch (error) {
      console.log(`Error de conexión (${side}):`, error);
      alert(`Se perdió la conexión con el sensor${side === 'DER' ? ' (derecho)' : ''}.`);
    } finally {
      setPendingConnections((n) => Math.max(0, n - 1));
    }
  };

  // --- Escaneo de 1 o 2 nodos ImpactSense y conexión automática ---
  const scanAndConnect = async () => {
    try {
      // 1. Validar Permisos de Android (Soporta Android viejo y Android 12+)
      if (Platform.OS === 'android') {
        if (Platform.Version >= 31) {
          const result = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          ]);

          if (
            result['android.permission.BLUETOOTH_CONNECT'] !== PermissionsAndroid.RESULTS.GRANTED ||
            result['android.permission.BLUETOOTH_SCAN'] !== PermissionsAndroid.RESULTS.GRANTED
          ) {
            alert('Se requieren permisos de Bluetooth para buscar el sensor.');
            return;
          }
        } else {
          const status = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
          );
          if (status !== PermissionsAndroid.RESULTS.GRANTED) {
            alert('Se requiere ubicación para usar el Bluetooth');
            return;
          }
        }
      }

      // 2. Verificar que la antena Bluetooth esté encendida
      const btState = await bleManager.state();
      if (btState === 'PoweredOff') {
        alert('Por favor, encendé el Bluetooth de tu celular.');
        return;
      }

      setIsScanning(true);
      console.log(`Buscando nodos ${TARGET_DEVICE_NAME}_IZQ / _DER (hasta ${SCAN_WINDOW_MS / 1000}s)...`);

      const foundSides = new Set();

      // 3. Iniciar el escaneo
      bleManager.startDeviceScan(null, null, (error, scannedDevice) => {
        if (error) {
          console.warn('Error escaneando:', error);
          bleManager.stopDeviceScan();
          setIsScanning(false);
          alert('Ocurrió un error durante el escaneo. Revisá el GPS y Bluetooth.');
          return;
        }

        // 4. Filtrar por el prefijo de nombre de los nodos ImpactSense
        if (!scannedDevice || !scannedDevice.name || !scannedDevice.name.startsWith(TARGET_DEVICE_NAME)) {
          return;
        }

        // El sufijo (_IZQ / _DER) identifica el lado; un nodo con firmware
        // viejo (sin sufijo) se trata como IZQ por compatibilidad.
        const suffix = scannedDevice.name.slice(TARGET_DEVICE_NAME.length).replace(/^_/, '');
        const side = suffix === 'DER' ? 'DER' : 'IZQ';

        if (foundSides.has(side)) {
          return;
        }
        foundSides.add(side);

        console.log(`¡Nodo ${side} encontrado! Conectando...`);
        connectToScannedDevice(scannedDevice, side);

        if (foundSides.size >= 2) {
          bleManager.stopDeviceScan();
          setIsScanning(false);
        }
      });

      // 5. Cerrar el escaneo a los SCAN_WINDOW_MS aunque no se hayan
      // encontrado los 2 nodos (alcanza con 1 para el modo single).
      if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
      scanTimeoutRef.current = setTimeout(() => {
        scanTimeoutRef.current = null;
        bleManager.stopDeviceScan();
        setIsScanning(false);
        if (foundSides.size === 0) {
          alert('No se encontró ningún sensor ImpactSense cerca. Verificá que esté encendido.');
        }
      }, SCAN_WINDOW_MS);
    } catch (error) {
      console.error(error);
      setIsScanning(false);
      alert('Error: ' + (error.message || JSON.stringify(error)));
    }
  };

  const startTrial = () => {
    fullDataRef.current = { IZQ: [], DER: [] };
    risingSlopesRef.current = { IZQ: [], DER: [] };
    prevValueRef.current = { IZQ: null, DER: null };
    lastNotificationTimeRef.current = { IZQ: 0, DER: 0 };
    setMetrics(null);
    setEstadoSync(null);
    trialStartRef.current = Date.now();
    setLiveHistories({ IZQ: [], DER: [] });
    setAppState(APP_STATE.TRIAL);
  };

  const computeSideMetrics = (data) => {
    if (!data || data.length === 0) return null;

    const ptaMax = Math.max(...data);
    const ptaAvg = data.reduce((a, b) => a + b, 0) / data.length;
    return { ptaMax, ptaAvg, samples: data.length };
  };

  const finalizeTrial = () => {
    // Pares [clave de datos (nodo), pierna anatómica (etiqueta del reporte)].
    // En bilateral coinciden; en single, el nodo puede llamarse _IZQ pero el
    // usuario puede haber indicado que hoy lo lleva en la pierna derecha.
    const singleDataKey = connectedSidesRef.current[0] || 'IZQ';
    const sidePairs =
      modeRef.current === 'bilateral'
        ? SIDES.map((s) => [s, s])
        : [[singleDataKey, singleLegRef.current || singleDataKey]];

    const perSide = {};
    sidePairs.forEach(([dataKey, legLabel]) => {
      const data = fullDataRef.current[dataKey] || [];
      const baseMetrics = computeSideMetrics(data);
      if (!baseMetrics) return;

      const slopes = risingSlopesRef.current[dataKey] || [];
      const avgSlope = slopes.length > 0 ? slopes.reduce((a, b) => a + b, 0) / slopes.length : 0;
      const vilrGms = avgSlope / SAMPLE_INTERVAL_MS;

      perSide[legLabel] = {
        ptaMax: baseMetrics.ptaMax,
        ptaAvg: baseMetrics.ptaAvg,
        vilr: vilrGms,
        samples: baseMetrics.samples,
        exceededThreshold: baseMetrics.ptaMax > threshold,
        muestras: data.slice(), // copia: la usan el CSV y (a futuro) la sync al backend
      };
    });

    if (Object.keys(perSide).length === 0) {
      setAppState(APP_STATE.IDLE);
      return;
    }

    let symmetryIndexPct = null;
    if (perSide.IZQ && perSide.DER) {
      // Sobre el PTA PROMEDIO (no el máximo, que es una sola zancada y puede
      // ser atípica). Misma fórmula que CalculadoraMetricas en el backend.
      const avgPta = (perSide.IZQ.ptaAvg + perSide.DER.ptaAvg) / 2;
      symmetryIndexPct = avgPta > 0 ? ((perSide.DER.ptaAvg - perSide.IZQ.ptaAvg) / avgPta) * 100 : 0;
    }

    setMetrics({
      mode: modeRef.current,
      perSide,
      thresholdUsed: threshold.toFixed(1),
      symmetryIndexPct,
    });

    setAppState(APP_STATE.IDLE);
    setShowReportModal(true);

    // El servidor recalcula todas las métricas a partir de estas muestras.
    subirSesion(
      construirPayloadSesion({
        perSide,
        inicioMs: trialStartRef.current || Date.now(),
        finMs: Date.now(),
        umbralG: threshold,
        etiqueta: athleteName,
      })
    );
  };

  const closeReportModal = () => {
    setShowReportModal(false);
  };

  const handleExportCSV = async () => {
    const activeSides = metrics ? Object.keys(metrics.perSide) : [];
    if (activeSides.length === 0) {
      alert('No hay datos de ensayo para exportar.');
      return;
    }

    try {
      const header = 'Lado,Muestra,PTA_Aceleracion_g,VILR_Instantaneo_g_ms\n';

      const rows = activeSides
        .map((side) => {
          const data = metrics.perSide[side].muestras || [];
          return data
            .map((sample, index) => {
              let instantVilr = 0;
              if (index > 0) {
                const prevSample = data[index - 1];
                instantVilr = (sample - prevSample) / SAMPLE_INTERVAL_MS;
              }
              return `${side},${index + 1},${sample},${instantVilr.toFixed(4)}`;
            })
            .join('\n');
        })
        .join('\n');

      const athleteLine = athleteName.trim() ? `Atleta: ${athleteName.trim()}\n` : '';
      const symmetryLine =
        metrics && metrics.symmetryIndexPct !== null && metrics.symmetryIndexPct !== undefined
          ? `Indice de simetria (DER vs IZQ): ${metrics.symmetryIndexPct.toFixed(1)}%\n`
          : '';
      const csvContent = athleteLine + symmetryLine + header + rows;

      const sanitizedName = athleteName
        .trim()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-zA-Z0-9]/g, '');

      const fileName = sanitizedName ? `ensayo_${sanitizedName}_TFG.csv` : 'ensayo_TFG.csv';
      const fileUri = FileSystem.cacheDirectory + fileName;

      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      const isAvailable = await Sharing.isAvailableAsync();
      if (!isAvailable) {
        alert('La función de compartir no está disponible en este dispositivo.');
        return;
      }

      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: 'Exportar Reporte Completo del Ensayo',
        UTI: 'public.comma-separated-values-text',
      });
    } catch (error) {
      console.error('Error al exportar el archivo CSV:', error);
      alert('Ocurrió un error al generar el archivo CSV.');
    }
  };

  const handleShareSummary = async () => {
    if (!metrics) return;

    const athleteLine = athleteName.trim() ? `👤 Atleta: ${athleteName.trim()}\n` : '';

    const sideBlocks = Object.entries(metrics.perSide)
      .map(([side, m]) => {
        const label = `${SIDE_LABELS[side]}:\n`;
        return (
          label +
          `• PTA Máximo: ${m.ptaMax.toFixed(2)} g\n` +
          `• PTA Promedio: ${m.ptaAvg.toFixed(2)} g\n` +
          `• Tasa de Carga (VILR): ${m.vilr.toFixed(4)} g/ms\n` +
          `• Muestras registradas: ${m.samples}\n` +
          `• Estado del umbral: ${m.exceededThreshold ? 'Superó' : 'Dentro del rango'}`
        );
      })
      .join('\n\n');

    const symmetryLine =
      metrics.symmetryIndexPct !== null && metrics.symmetryIndexPct !== undefined
        ? `\n\n⚖️ Índice de simetría (DER vs IZQ): ${metrics.symmetryIndexPct > 0 ? '+' : ''}${metrics.symmetryIndexPct.toFixed(1)}%`
        : '';

    const summaryMessage =
      `📊 REPORTE DE MEDICIÓN\n` +
      athleteLine +
      `-----------------------------------\n` +
      sideBlocks +
      symmetryLine +
      `\n-----------------------------------\n` +
      `Generado automáticamente por Plataforma PTA - TFG.`;

    try {
      await Share.share({ message: summaryMessage });
    } catch (error) {
      console.error('Error al compartir el resumen:', error);
    }
  };

  const disconnectDevice = () => {
    bleManager.stopDeviceScan();
    if (scanTimeoutRef.current) {
      clearTimeout(scanTimeoutRef.current);
      scanTimeoutRef.current = null;
    }
    setIsScanning(false);

    SIDES.forEach((side) => {
      const node = nodesRef.current[side];
      if (node.subscription) {
        node.subscription.remove();
        node.subscription = null;
      }
      if (node.device) {
        bleManager.cancelDeviceConnection(node.device.id).catch((error) => {
          console.warn(`Error al desconectar el dispositivo BLE (${side}):`, error);
        });
        node.device = null;
      }
    });

    setConnectedSides([]);
    setMode(null);
    setSingleLeg(null);
    setAppState(APP_STATE.DISCONNECTED);
    setLiveValues({ IZQ: 0, DER: 0 });
    setLiveHistories({ IZQ: [], DER: [] });
    setMetrics(null);
    setShowReportModal(false);
  };

  // --- Datos derivados para la pantalla en vivo ---
  const isBilateral = mode === 'bilateral';
  // Clave de DATOS del único nodo conectado (no la pierna elegida en el toggle).
  const activeLegForSingle = connectedSides[0] || 'IZQ';

  const izqHistoryRaw = liveHistories.IZQ.length > 0 ? liveHistories.IZQ : [0];
  const derHistoryRaw = liveHistories.DER.length > 0 ? liveHistories.DER : [0];
  const singleHistoryRaw =
    liveHistories[activeLegForSingle] && liveHistories[activeLegForSingle].length > 0
      ? liveHistories[activeLegForSingle]
      : [0];

  const chartLength = isBilateral
    ? Math.max(izqHistoryRaw.length, derHistoryRaw.length)
    : singleHistoryRaw.length;

  const padHistory = (arr, len) => {
    if (arr.length >= len) return arr;
    return [...Array(len - arr.length).fill(0), ...arr];
  };

  const ceilingData = Array(chartLength).fill(20);

  const isAlert = isBilateral
    ? liveValues.IZQ > threshold || liveValues.DER > threshold
    : liveValues[activeLegForSingle] > threshold;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar style={activeTheme === 'dark' ? 'light' : 'dark'} />

      {appState === APP_STATE.DISCONNECTED ? (
        <View style={styles.centeredContainer}>
          <Text style={[styles.disconnectedTitle, { color: colors.textPrimary }]}>
            Medición
          </Text>
          <Text style={[styles.disconnectedSubtitle, { color: colors.textSecondary }]}>
            Plataforma de medición de PTA (g)
          </Text>

          <View style={styles.preConnectActions}>
            <ThemeSelector
              themePreference={themePreference}
              onChange={setThemePreference}
              colors={colors}
            />

            <TouchableOpacity
              style={[styles.helpButton, { borderColor: colors.border }]}
              onPress={() => setShowEduModal(true)}
            >
              <Text style={[styles.helpButtonText, { color: colors.accent }]}>
                Guía
              </Text>
            </TouchableOpacity>

            {syncHabilitada && (
              <View style={styles.accountRow}>
                <TouchableOpacity
                  style={[styles.helpButton, { borderColor: colors.border }]}
                  onPress={() => setShowCuentaModal(true)}
                >
                  <Text style={[styles.helpButtonText, { color: colors.accent }]}>
                    {cuenta ? cuenta.usuario.nombre : 'Iniciar sesión'}
                  </Text>
                </TouchableOpacity>
                {cuenta && (
                  <TouchableOpacity
                    style={[styles.helpButton, { borderColor: colors.border }]}
                    onPress={() => setShowResumenModal(true)}
                  >
                    <Text style={[styles.helpButtonText, { color: colors.accent }]}>
                      Mi progreso
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[styles.connectButton, { backgroundColor: colors.accent }]}
            onPress={scanAndConnect}
            disabled={isScanning}
          >
            <Text style={styles.buttonText}>
              {isScanning ? 'Buscando dispositivo(s)...' : 'Conectar Dispositivo'}
            </Text>
          </TouchableOpacity>
          <Text style={[styles.scanHint, { color: colors.textSecondary }]}>
            Con 1 nodo cerca mide una pierna por vez; con 2 nodos encendidos
            arma el índice de simetría automáticamente.
          </Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.statusBadge}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      appState === APP_STATE.TRIAL ? colors.danger : colors.success,
                  },
                ]}
              />
              <Text style={[styles.statusText, { color: colors.textSecondary }]}>
                {appState === APP_STATE.TRIAL ? 'EN ENSAYO' : 'EN REPOSO'}
                {isBilateral ? ' · BILATERAL' : ''}
              </Text>
            </View>

            <View style={styles.headerActions}>
              {appState === APP_STATE.IDLE && syncHabilitada && cuenta && (
                <TouchableOpacity
                  style={[styles.helpButton, { borderColor: colors.border }]}
                  onPress={() => setShowResumenModal(true)}
                >
                  <Text style={[styles.helpButtonText, { color: colors.accent }]}>
                    Progreso
                  </Text>
                </TouchableOpacity>
              )}
              {appState === APP_STATE.IDLE && syncHabilitada && !cuenta && (
                <TouchableOpacity
                  style={[styles.helpButton, { borderColor: colors.border }]}
                  onPress={() => setShowCuentaModal(true)}
                >
                  <Text style={[styles.helpButtonText, { color: colors.accent }]}>
                    Cuenta
                  </Text>
                </TouchableOpacity>
              )}
              {appState === APP_STATE.IDLE && (
                <TouchableOpacity
                  style={[styles.helpButton, { borderColor: colors.border }]}
                  onPress={() => setShowEduModal(true)}
                >
                  <Text style={[styles.helpButtonText, { color: colors.accent }]}>
                    Guía
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={disconnectDevice}>
                <Text style={[styles.disconnectLink, { color: colors.textSecondary }]}>
                  Desconectar
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {appState === APP_STATE.IDLE && (
            <ThemeSelector
              themePreference={themePreference}
              onChange={setThemePreference}
              colors={colors}
            />
          )}

          {appState === APP_STATE.IDLE && mode === 'single' && (
            <LegToggle singleLeg={singleLeg} onChange={setSingleLeg} colors={colors} />
          )}

          {appState === APP_STATE.IDLE && (
            <View style={styles.athleteSection}>
              <Text style={[styles.themeSectionLabel, { color: colors.textSecondary }]}>
                Identificación
              </Text>
              <TextInput
                style={[
                  styles.athleteInput,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    color: colors.textPrimary,
                  },
                ]}
                placeholder="Nombre del Atleta (Opcional)"
                placeholderTextColor={colors.textSecondary}
                value={athleteName}
                onChangeText={setAthleteName}
              />
            </View>
          )}

          {isBilateral ? (
            <View style={styles.valueBlockRow}>
              <View style={styles.valueBlockHalf}>
                <Text style={[styles.valueSideLabel, { color: colors.textSecondary }]}>
                  IZQUIERDA
                </Text>
                <Text
                  style={[
                    styles.bigValueHalf,
                    { color: liveValues.IZQ > threshold ? colors.danger : colors.textPrimary },
                  ]}
                >
                  {liveValues.IZQ.toFixed(1)}
                </Text>
              </View>
              <View style={styles.valueBlockHalf}>
                <Text style={[styles.valueSideLabel, { color: colors.textSecondary }]}>
                  DERECHA
                </Text>
                <Text
                  style={[
                    styles.bigValueHalf,
                    { color: liveValues.DER > threshold ? colors.danger : colors.textPrimary },
                  ]}
                >
                  {liveValues.DER.toFixed(1)}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.valueBlock}>
              <Text style={[styles.valueLabel, { color: colors.textSecondary }]}>
                PTA (g)
              </Text>
              <Text
                style={[
                  styles.bigValue,
                  { color: isAlert ? colors.danger : colors.textPrimary },
                ]}
              >
                {liveValues[activeLegForSingle].toFixed(1)}
              </Text>
            </View>
          )}

          <View
            style={[
              styles.chartCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <LineChart
              data={{
                labels: Array(chartLength).fill(''),
                datasets: isBilateral
                  ? [
                      {
                        data: padHistory(izqHistoryRaw, chartLength),
                        color: (opacity = 1) => `rgba(59, 130, 246, ${opacity})`,
                        strokeWidth: 2,
                      },
                      {
                        data: padHistory(derHistoryRaw, chartLength),
                        color: (opacity = 1) => `rgba(239, 68, 68, ${opacity})`,
                        strokeWidth: 2,
                      },
                      {
                        data: ceilingData,
                        color: () => 'rgba(255, 255, 255, 0)',
                        strokeWidth: 0,
                        withDots: false,
                      },
                    ]
                  : [
                      {
                        data: padHistory(singleHistoryRaw, chartLength),
                        color: (opacity = 1) =>
                          activeTheme === 'dark'
                            ? `rgba(96, 165, 250, ${opacity})`
                            : `rgba(59, 130, 246, ${opacity})`,
                        strokeWidth: 2,
                      },
                      {
                        data: ceilingData,
                        color: () => 'rgba(255, 255, 255, 0)',
                        strokeWidth: 0,
                        withDots: false,
                      },
                    ],
              }}
              width={CHART_WIDTH}
              height={180}
              fromZero
              segments={4}
              withVerticalLines={false}
              withHorizontalLines={false}
              withVerticalLabels={false}
              withOuterLines={false}
              chartConfig={{
                backgroundColor: colors.card,
                backgroundGradientFrom: colors.card,
                backgroundGradientTo: colors.card,
                decimalPlaces: 1,
                color: (opacity = 1) =>
                  activeTheme === 'dark'
                    ? `rgba(96, 165, 250, ${opacity})`
                    : `rgba(59, 130, 246, ${opacity})`,
                labelColor: (opacity = 1) =>
                  activeTheme === 'dark'
                    ? `rgba(148, 163, 184, ${opacity})`
                    : `rgba(100, 116, 139, ${opacity})`,
                propsForDots: {
                  r: '4',
                  strokeWidth: '2',
                  stroke: colors.chartLine,
                  fill: colors.card,
                },
              }}
              style={styles.chart}
            />
            {isBilateral && (
              <View style={styles.chartLegendRow}>
                <View style={styles.chartLegendItem}>
                  <View style={[styles.chartLegendDot, { backgroundColor: '#3B82F6' }]} />
                  <Text style={[styles.chartLegendText, { color: colors.textSecondary }]}>
                    Izquierda
                  </Text>
                </View>
                <View style={styles.chartLegendItem}>
                  <View style={[styles.chartLegendDot, { backgroundColor: '#EF4444' }]} />
                  <Text style={[styles.chartLegendText, { color: colors.textSecondary }]}>
                    Derecha
                  </Text>
                </View>
              </View>
            )}
          </View>

          <View style={styles.sliderContainer}>
            <Text style={[styles.sliderLabel, { color: colors.textSecondary }]}>
              Límite: {threshold.toFixed(1)} g
            </Text>
            <Slider
              style={{ width: '100%', height: 40 }}
              minimumValue={0}
              maximumValue={20}
              step={0.1}
              value={threshold}
              onValueChange={setThreshold}
              minimumTrackTintColor={colors.accent}
              maximumTrackTintColor={colors.border}
              thumbTintColor={colors.accent}
            />
          </View>

          <View
            style={[
              styles.alertBox,
              { backgroundColor: isAlert ? colors.dangerSoftBg : colors.successSoftBg },
            ]}
          >
            <Text
              style={[
                styles.alertText,
                { color: isAlert ? colors.dangerText : colors.successText },
              ]}
            >
              {isAlert ? 'Impacto por encima del límite' : 'Dentro del rango'}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.actionButton,
              { backgroundColor: appState === APP_STATE.TRIAL ? colors.danger : colors.accent },
            ]}
            onPress={appState === APP_STATE.TRIAL ? finalizeTrial : startTrial}
          >
            <Text style={styles.buttonText}>
              {appState === APP_STATE.TRIAL
                ? 'Finalizar Ensayo'
                : 'Iniciar Medición'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      <Modal
        visible={showReportModal}
        animationType="slide"
        transparent={true}
        onRequestClose={closeReportModal}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
              Reporte de Medición
            </Text>

            {estadoSync && (
              <TouchableOpacity
                disabled={estadoSync !== 'sin-cuenta'}
                onPress={() => {
                  setShowReportModal(false);
                  setShowCuentaModal(true);
                }}
              >
                <Text
                  style={[
                    styles.syncStatus,
                    {
                      color:
                        estadoSync === 'ok'
                          ? colors.successText
                          : estadoSync === 'rechazada'
                          ? colors.dangerText
                          : colors.textSecondary,
                    },
                  ]}
                >
                  {MENSAJES_SYNC[estadoSync]}
                </Text>
              </TouchableOpacity>
            )}

            <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
              {metrics &&
                Object.entries(metrics.perSide).map(([side, m]) => (
                  <View key={side} style={styles.reportSideBlock}>
                    <Text
                      style={[
                        styles.themeSectionLabel,
                        { color: colors.textSecondary, textAlign: 'center', marginBottom: 6 },
                      ]}
                    >
                      {SIDE_LABELS[side].toUpperCase()}
                    </Text>

                    <View
                      style={[
                        styles.modalHighlightBox,
                        {
                          backgroundColor: m.exceededThreshold
                            ? colors.dangerSoftBg
                            : colors.accentSoftBg,
                        },
                      ]}
                    >
                      <Text style={[styles.modalHighlightLabel, { color: colors.textSecondary }]}>
                        PTA MÁXIMO
                      </Text>
                      <Text
                        style={[
                          styles.modalHighlightValue,
                          { color: m.exceededThreshold ? colors.dangerText : colors.accent },
                        ]}
                      >
                        {m.ptaMax.toFixed(2)} g
                      </Text>
                      {m.exceededThreshold && (
                        <Text style={[styles.modalAlertText, { color: colors.dangerText }]}>
                          Superó el umbral configurado ({metrics.thresholdUsed} g)
                        </Text>
                      )}
                    </View>

                    <View style={styles.modalMetricsRow}>
                      <View style={styles.modalMetricItem}>
                        <Text style={[styles.modalMetricValue, { color: colors.accent }]}>
                          {m.ptaAvg.toFixed(2)} g
                        </Text>
                        <Text style={[styles.modalMetricLabel, { color: colors.textSecondary }]}>
                          PTA Promedio
                        </Text>
                      </View>
                      <View style={styles.modalMetricItem}>
                        <Text style={[styles.modalMetricValue, { color: colors.accent }]}>
                          {m.vilr.toFixed(4)}
                        </Text>
                        <Text style={[styles.modalMetricLabel, { color: colors.textSecondary }]}>
                          VILR (g/ms)
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.modalFootnote, { color: colors.textSecondary }]}>
                      n = {m.samples} muestras registradas
                    </Text>
                  </View>
                ))}

              {metrics && metrics.symmetryIndexPct !== null && metrics.symmetryIndexPct !== undefined && (
                <View
                  style={[
                    styles.modalHighlightBox,
                    {
                      backgroundColor:
                        Math.abs(metrics.symmetryIndexPct) > SYMMETRY_ALERT_THRESHOLD_PCT
                          ? colors.dangerSoftBg
                          : colors.successSoftBg,
                      marginTop: 4,
                    },
                  ]}
                >
                  <Text style={[styles.modalHighlightLabel, { color: colors.textSecondary }]}>
                    ÍNDICE DE SIMETRÍA
                  </Text>
                  <Text
                    style={[
                      styles.modalHighlightValue,
                      {
                        fontSize: 32,
                        color:
                          Math.abs(metrics.symmetryIndexPct) > SYMMETRY_ALERT_THRESHOLD_PCT
                            ? colors.dangerText
                            : colors.successText,
                      },
                    ]}
                  >
                    {metrics.symmetryIndexPct > 0 ? '+' : ''}
                    {metrics.symmetryIndexPct.toFixed(1)}%
                  </Text>
                  <Text style={[styles.modalAlertText, { color: colors.textSecondary }]}>
                    {metrics.symmetryIndexPct > 0
                      ? 'Pierna derecha con más impacto'
                      : metrics.symmetryIndexPct < 0
                      ? 'Pierna izquierda con más impacto'
                      : 'Balance parejo'}
                  </Text>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.exportButton, { backgroundColor: colors.accent }]}
              onPress={handleExportCSV}
            >
              <Text style={styles.exportButtonText}>
                Guardar Reporte Completo (CSV)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.shareSummaryButton,
                { borderColor: colors.accent, backgroundColor: 'transparent' },
              ]}
              onPress={handleShareSummary}
            >
              <Text style={[styles.shareSummaryButtonText, { color: colors.accent }]}>
                Compartir Resumen Rápido
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: colors.border }]}
              onPress={closeReportModal}
            >
              <Text style={[styles.closeButtonText, { color: colors.textPrimary }]}>
                Cerrar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showEduModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowEduModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.eduModalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
              Guía Biomecánica
            </Text>

            <ScrollView style={styles.eduScroll} showsVerticalScrollIndicator={false}>
              <EduSection title="¿Qué medimos?" colors={colors}>
                El PTA (Pico de Aceleración Axial Tibial) es el valor máximo de
                aceleración que recibe la tibia en el instante del contacto con el
                suelo durante la carrera. Se expresa en unidades de gravedad (g,
                donde 1 g ≈ 9.8 m/s²) y funciona como un indicador no invasivo de
                la carga mecánica que absorbe el miembro inferior en cada zancada.
              </EduSection>

              <EduSection title="Indicadores Avanzados: VILR" colors={colors}>
                La Tasa de Carga Vertical (VILR) mide qué tan rápido sube la
                aceleración desde el contacto inicial hasta el pico, es decir, la
                pendiente de la curva (g/ms). Un PTA alto pero con una pendiente
                suave reparte el impacto en el tiempo; en cambio, una subida muy
                empinada concentra esa misma energía en una ventana mucho más
                corta. La literatura en biomecánica deportiva asocia las
                pendientes abruptas y repetidas con mayor riesgo de lesiones por
                sobreuso, incluyendo fracturas por estrés tibiales.
              </EduSection>

              <EduSection title="Modo bilateral: índice de simetría" colors={colors}>
                Con dos nodos conectados (uno por pierna) la app compara el PTA
                promedio de cada lado y calcula un índice de simetría porcentual:
                positivo si la pierna derecha absorbió más impacto, negativo si
                fue la izquierda. Un desbalance marcado puede reflejar
                compensación tras una lesión unilateral. El umbral usado para
                destacarlo en el reporte es orientativo, no un valor clínicamente
                validado — sirve como punto de partida para la conversación con
                un profesional, no como diagnóstico.
              </EduSection>

              <EduSection title="Interpretación de Resultados" colors={colors}>
                En el reporte post-medición, el "PTA Máximo" representa el impacto
                más severo de toda la sesión; el "PTA Promedio" refleja la
                tendencia general de carga a lo largo de la carrera; y el "VILR"
                describe la dinámica de esa carga (qué tan brusca fue, en
                promedio, la subida en los impactos más fuertes). El indicador de
                "Estado del umbral" simplemente señala si algún impacto superó el
                límite que configuraste en el slider.
              </EduSection>

              <EduSection title="Guía de Umbrales (orientativa)" colors={colors}>
                Como referencia general y no normativa: valores entre 8g y 10g
                suelen considerarse razonables como límite de alerta para
                corredores recreativos, mientras que entrenamientos de alta
                intensidad o atletas de mayor masa corporal pueden requerir
                umbrales superiores a 12g. La calibración ideal depende del peso
                del atleta, su historial de lesiones y el tipo de superficie, por
                lo que se recomienda ajustar este valor junto a un profesional en
                biomecánica deportiva o medicina del deporte.
              </EduSection>

              <Text style={[styles.eduDisclaimer, { color: colors.textSecondary }]}>
                Esta guía tiene fines educativos en el marco de un Trabajo Final
                de Grado y no constituye un diagnóstico clínico.
              </Text>
            </ScrollView>

            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: colors.border }]}
              onPress={() => setShowEduModal(false)}
            >
              <Text style={[styles.closeButtonText, { color: colors.textPrimary }]}>
                Cerrar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {syncHabilitada && (
        <CuentaModal
          visible={showCuentaModal}
          onClose={() => setShowCuentaModal(false)}
          cuenta={cuenta}
          onCuentaCambiada={setCuenta}
          colors={colors}
        />
      )}

      {syncHabilitada && (
        <ResumenModal
          visible={showResumenModal}
          onClose={() => setShowResumenModal(false)}
          cuenta={cuenta}
          onSesionVencida={() => {
            Api.cerrarSesion().catch(() => {});
            setCuenta(null);
          }}
          colors={colors}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 16,
  },
  centeredContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  disconnectedTitle: { fontSize: 24, fontWeight: '800' },
  disconnectedSubtitle: { fontSize: 14, marginBottom: 8 },
  preConnectActions: {
    alignItems: 'center',
    gap: 16,
    marginBottom: 8,
  },
  connectButton: { paddingVertical: 14, paddingHorizontal: 36, borderRadius: 12 },
  accountRow: { flexDirection: 'row', gap: 8 },
  syncStatus: { fontSize: 12, fontWeight: '600', textAlign: 'center', marginTop: -4 },
  scanHint: {
    fontSize: 11,
    textAlign: 'center',
    maxWidth: 260,
    marginTop: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  helpButton: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  helpButtonText: { fontSize: 12, fontWeight: '600' },
  disconnectLink: { fontSize: 13, fontWeight: '500' },
  themeSection: { alignItems: 'center', gap: 6 },
  themeSectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  themeSelectorRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  themePill: { paddingVertical: 6, paddingHorizontal: 16, borderRadius: 999 },
  themePillText: { fontSize: 12, fontWeight: '600' },
  athleteSection: { gap: 6 },
  athleteInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  valueBlock: { alignItems: 'center' },
  valueLabel: { fontSize: 13, fontWeight: '600', letterSpacing: 1 },
  bigValue: { fontSize: 72, fontWeight: '800' },
  valueBlockRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  valueBlockHalf: { alignItems: 'center' },
  valueSideLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  bigValueHalf: { fontSize: 48, fontWeight: '800' },
  chartCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  chart: { borderRadius: 16 },
  chartLegendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 4,
    marginBottom: 4,
  },
  chartLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chartLegendDot: { width: 8, height: 8, borderRadius: 4 },
  chartLegendText: { fontSize: 11, fontWeight: '600' },
  sliderContainer: { width: '100%' },
  sliderLabel: { fontSize: 13, marginBottom: 2, textAlign: 'center' },
  alertBox: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  alertText: { fontSize: 15, fontWeight: '700' },
  actionButton: { paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  reportSideBlock: { marginBottom: 14, gap: 10 },
  modalHighlightBox: { borderRadius: 16, paddingVertical: 18, alignItems: 'center' },
  modalHighlightLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  modalHighlightValue: { fontSize: 42, fontWeight: '800', marginTop: 4 },
  modalAlertText: { fontSize: 12, fontWeight: '600', marginTop: 6 },
  modalMetricsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  modalMetricItem: { alignItems: 'center' },
  modalMetricValue: { fontSize: 20, fontWeight: '800' },
  modalMetricLabel: { fontSize: 11, marginTop: 2 },
  modalFootnote: { fontSize: 10, textAlign: 'center', marginBottom: 4 },
  exportButton: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  exportButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  shareSummaryButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  shareSummaryButtonText: { fontWeight: '700', fontSize: 14 },
  closeButton: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  closeButtonText: { fontWeight: '700', fontSize: 14 },
  eduModalCard: {
    width: '100%',
    maxHeight: '85%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    gap: 12,
  },
  eduScroll: { marginBottom: 8 },
  eduSection: { marginBottom: 18 },
  eduSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  eduAccentBar: { width: 4, height: 16, borderRadius: 2 },
  eduSectionTitle: { fontSize: 14, fontWeight: '800' },
  eduSectionText: { fontSize: 13, lineHeight: 20 },
  eduDisclaimer: { fontSize: 10, fontStyle: 'italic', textAlign: 'center', marginTop: 4 },
});
