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
const TARGET_DEVICE_NAME = process.env.EXPO_PUBLIC_TARGET_DEVICE_NAME;
const SERVICE_UUID = process.env.EXPO_PUBLIC_SERVICE_UUID;
const CHARACTERISTIC_UUID = process.env.EXPO_PUBLIC_CHARACTERISTIC_UUID;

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
  },
};

const THEME_OPTIONS = [
  { key: 'system', label: 'Sistema' },
  { key: 'light', label: 'Claro' },
  { key: 'dark', label: 'Oscuro' },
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
  const [value, setValue] = useState(0);
  const [threshold, setThreshold] = useState(10);
  const [history, setHistory] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showEduModal, setShowEduModal] = useState(false);
  const [athleteName, setAthleteName] = useState('');
  const [isScanning, setIsScanning] = useState(false);

  const fullDataRef = useRef([]);
  const risingSlopesRef = useRef([]);
  const prevValueRef = useRef(null);
  const lastNotificationTimeRef = useRef(0);
  
  // Refs para evitar stale closures en el listener asíncrono de BLE.
  const deviceRef = useRef(null);
  const subscriptionRef = useRef(null);
  const appStateRef = useRef(appState);
  const thresholdRef = useRef(threshold);

  useEffect(() => {
    appStateRef.current = appState;
  }, [appState]);

  useEffect(() => {
    thresholdRef.current = threshold;
  }, [threshold]);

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
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
      }
      bleManager.destroy();
    };
  }, []);

  const triggerCriticalImpactNotification = async (impactValue) => {
    const now = Date.now();
    const elapsed = now - lastNotificationTimeRef.current;

    if (elapsed < NOTIFICATION_COOLDOWN_MS) {
      return;
    }

    lastNotificationTimeRef.current = now;

    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Alerta de Impacto Crítico',
          body: `Se registró un PTA de ${impactValue.toFixed(1)} g, por encima del umbral.`,
          sound: Platform.OS === 'ios' ? 'alerta_ios.caf' : 'alerta.wav',
        },
        trigger: null,
      });
    } catch (error) {
      console.error('Error al enviar la notificación local:', error);
    }
  };

  // --- Lógica de procesamiento de cada lectura real recibida por BLE ---
  // Procesa la lectura BLE: actualiza gráficos, calcula VILR y evalúa umbrales.
  const procesarImpactoReal = (nuevoValor) => {
    setValue(nuevoValor);
    setHistory((prev) => [...prev, nuevoValor].slice(-MAX_POINTS));

    if (appStateRef.current === APP_STATE.TRIAL) {
      fullDataRef.current.push(nuevoValor);

      const prevValue = prevValueRef.current;
      if (prevValue !== null) {
        const diff = nuevoValor - prevValue;
        if (diff > ABRUPT_RISE_THRESHOLD) {
          risingSlopesRef.current.push(diff);
        }
      }
      prevValueRef.current = nuevoValor;

      if (nuevoValor > thresholdRef.current) {
        triggerCriticalImpactNotification(nuevoValor);
      }
    }
  };

  // --- Permisos de Android requeridos para escanear BLE ---
  const requestBlePermissions = async () => {
    if (Platform.OS !== 'android') {
      return true;
    }

    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Permiso de Ubicación',
          message:
            'Esta app necesita acceso a tu ubicación para poder escanear dispositivos Bluetooth cercanos.',
          buttonNeutral: 'Preguntar luego',
          buttonNegative: 'Cancelar',
          buttonPositive: 'Aceptar',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (error) {
      console.error('Error solicitando permisos BLE:', error);
      return false;
    }
  };

  // --- Escaneo, conexión y suscripción a notificaciones BLE ---
  const connectDevice = async () => {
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

      setAppState(APP_STATE.IDLE);
      console.log('Buscando TFG_Impacto_MTSS...');

      // 3. Iniciar el escaneo
      bleManager.startDeviceScan(null, null, (error, scannedDevice) => {
        if (error) {
          console.warn('Error escaneando:', error);
          alert('Ocurrió un error durante el escaneo. Revisá el GPS y Bluetooth.');
          return;
        }

        // 4. Filtrar por el nombre exacto de tu ESP32
        if (scannedDevice && scannedDevice.name === 'TFG_Impacto_MTSS') {
          bleManager.stopDeviceScan();
          console.log('¡Dispositivo encontrado! Conectando...');

          scannedDevice.connect()
            .then((device) => {
              console.log('Conectado. Descubriendo servicios...');
              return device.discoverAllServicesAndCharacteristics();
            })
            .then((device) => {
              console.log('Servicios listos. Escuchando impactos...');
              setAppState(APP_STATE.IDLE); 
              
              // 5. Suscribirse a las notificaciones
              device.monitorCharacteristicForService(
                  SERVICE_UUID,
                  CHARACTERISTIC_UUID, 
                (error, characteristic) => {
                  if (error) {
                    console.log('Error en la lectura:', error);
                    return;
                  }
                  
                  const impactoDecodificado = Buffer.from(characteristic.value, 'base64').toString('ascii');
                  const nuevoValor = parseFloat(impactoDecodificado);

                  console.log('Impacto recibido:', nuevoValor);
                  procesarImpactoReal(nuevoValor);
                }
              );
            })
            .catch((error) => {
              console.log('Error de conexión:', error);
              alert('Se perdió la conexión con el sensor.');
              setAppState(APP_STATE.DISCONNECTED);
            });
        }
      });
    } catch (error) {
      console.error(error);
      alert('Error: ' + (error.message || JSON.stringify(error))); 
    }
  };

  const startTrial = () => {
    fullDataRef.current = [];
    risingSlopesRef.current = [];
    prevValueRef.current = null;
    lastNotificationTimeRef.current = 0;
    setMetrics(null);
    setHistory([]);
    setAppState(APP_STATE.TRIAL);
  };

  const finalizeTrial = () => {
    const data = fullDataRef.current;

    if (data.length === 0) {
      setAppState(APP_STATE.IDLE);
      return;
    }

    const ptaMax = Math.max(...data);
    const ptaAvg = data.reduce((a, b) => a + b, 0) / data.length;

    const slopes = risingSlopesRef.current;
    const avgSlope =
      slopes.length > 0 ? slopes.reduce((a, b) => a + b, 0) / slopes.length : 0;
    const vilrGms = avgSlope / SAMPLE_INTERVAL_MS;

    setMetrics({
      ptaMax: ptaMax.toFixed(2),
      ptaAvg: ptaAvg.toFixed(2),
      vilr: vilrGms.toFixed(4),
      samples: data.length,
      exceededThreshold: ptaMax > threshold,
      thresholdUsed: threshold.toFixed(1),
    });

    setAppState(APP_STATE.IDLE);
    setShowReportModal(true);
  };

  const closeReportModal = () => {
    setShowReportModal(false);
  };

  const handleExportCSV = async () => {
    if (!fullDataRef.current || fullDataRef.current.length === 0) {
      alert('No hay datos de ensayo para exportar.');
      return;
    }

    try {
      const header = 'Muestra,PTA_Aceleracion_g,VILR_Instantaneo_g_ms\n';

      const rows = fullDataRef.current
        .map((sample, index) => {
          let instantVilr = 0;
          if (index > 0) {
            const prevSample = fullDataRef.current[index - 1];
            instantVilr = (sample - prevSample) / SAMPLE_INTERVAL_MS;
          }
          return `${index + 1},${sample},${instantVilr.toFixed(4)}`;
        })
        .join('\n');

      const athleteLine = athleteName.trim() ? `Atleta: ${athleteName.trim()}\n` : '';
      const csvContent = athleteLine + header + rows;

      const sanitizedName = athleteName
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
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

    const summaryMessage =
      `📊 REPORTE DE MEDICIÓN\n` +
      athleteLine +
      `-----------------------------------\n` +
      `• PTA Máximo: ${metrics.ptaMax} g\n` +
      `• PTA Promedio: ${metrics.ptaAvg} g\n` +
      `• Tasa de Carga (VILR): ${metrics.vilr} g/ms\n` +
      `• Muestras registradas: ${metrics.samples}\n` +
      `• Estado del umbral: ${
        metrics.exceededThreshold ? 'Superó' : 'Dentro del rango'
      }\n` +
      `-----------------------------------\n` +
      `Generado automáticamente por Plataforma PTA - TFG.`;

    try {
      await Share.share({ message: summaryMessage });
    } catch (error) {
      console.error('Error al compartir el resumen:', error);
    }
  };

  const disconnectDevice = () => {
    bleManager.stopDeviceScan();
    setIsScanning(false);

    if (subscriptionRef.current) {
      subscriptionRef.current.remove();
      subscriptionRef.current = null;
    }

    if (deviceRef.current) {
      bleManager.cancelDeviceConnection(deviceRef.current.id).catch((error) => {
        console.warn('Error al desconectar el dispositivo BLE:', error);
      });
      deviceRef.current = null;
    }

    setAppState(APP_STATE.DISCONNECTED);
    setHistory([]);
    setValue(0);
    setMetrics(null);
    setShowReportModal(false);
  };

  const isAlert = value > threshold;
  const chartData = history.length > 0 ? history : [0];
  const ceilingData = Array(chartData.length).fill(20);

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
          </View>

          <TouchableOpacity
            style={[styles.connectButton, { backgroundColor: colors.accent }]}
            onPress={connectDevice}
            disabled={isScanning}
          >
            <Text style={styles.buttonText}>
              {isScanning ? 'Buscando dispositivo...' : 'Conectar Dispositivo'}
            </Text>
          </TouchableOpacity>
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
              </Text>
            </View>

            <View style={styles.headerActions}>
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
              {value.toFixed(1)}
            </Text>
          </View>

          <View
            style={[
              styles.chartCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <LineChart
              data={{
                labels: chartData.map(() => ''),
                datasets: [
                  {
                    data: chartData,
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

            <View
              style={[
                styles.modalHighlightBox,
                {
                  backgroundColor: metrics?.exceededThreshold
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
                  { color: metrics?.exceededThreshold ? colors.dangerText : colors.accent },
                ]}
              >
                {metrics?.ptaMax} g
              </Text>
              {metrics?.exceededThreshold && (
                <Text style={[styles.modalAlertText, { color: colors.dangerText }]}>
                  Superó el umbral configurado ({metrics?.thresholdUsed} g)
                </Text>
              )}
            </View>

            <View style={styles.modalMetricsRow}>
              <View style={styles.modalMetricItem}>
                <Text style={[styles.modalMetricValue, { color: colors.accent }]}>
                  {metrics?.ptaAvg} g
                </Text>
                <Text style={[styles.modalMetricLabel, { color: colors.textSecondary }]}>
                  PTA Promedio
                </Text>
              </View>
              <View style={styles.modalMetricItem}>
                <Text style={[styles.modalMetricValue, { color: colors.accent }]}>
                  {metrics?.vilr}
                </Text>
                <Text style={[styles.modalMetricLabel, { color: colors.textSecondary }]}>
                  VILR (g/ms)
                </Text>
              </View>
            </View>

            <Text style={[styles.modalFootnote, { color: colors.textSecondary }]}>
              n = {metrics?.samples} muestras registradas
            </Text>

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
  chartCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  chart: { borderRadius: 16 },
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