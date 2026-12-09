import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Api from './api';

const ETIQUETA_SEMAFORO = { VERDE: 'En rango', AMARILLO: 'Sobre el rango normal', ROJO: 'Zona de riesgo' };

function fmt(valor, decimales = 1) {
  return valor === null || valor === undefined ? '—' : Number(valor).toFixed(decimales);
}

// Carga de impacto: miles de g, ej. 14.800 -> "14,8 mil".
function fmtMiles(valor) {
  if (valor === null || valor === undefined) return '—';
  return `${(valor / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} mil`;
}

function fmtVariacion(valor) {
  if (valor === null || valor === undefined) return 'sin semana anterior';
  return `${valor > 0 ? '+' : ''}${valor.toFixed(0)}% vs. semana anterior`;
}

// "Mi progreso": GET /api/analisis/panel (últimos 7 días vs. 7 anteriores + consejos).
export function ResumenModal({ visible, onClose, cuenta, onSesionVencida, colors }) {
  const [panel, setPanel] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible || !cuenta) return;
    let activo = true;
    setCargando(true);
    setError('');
    Api.obtenerPanel(cuenta.token)
      .then((datos) => activo && setPanel(datos))
      .catch((e) => {
        if (!activo) return;
        setError(e.message);
        if (e.requiereLogin) onSesionVencida();
      })
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [visible, cuenta]);

  const colorSemaforo = (s) =>
    s === 'ROJO' ? colors.danger : s === 'AMARILLO' ? '#F59E0B' : s === 'VERDE' ? colors.success : colors.border;

  const colorNivel = (nivel) =>
    nivel === 'ALERTA'
      ? { bg: colors.dangerSoftBg, fg: colors.dangerText }
      : nivel === 'ATENCION'
      ? { bg: colors.accentSoftBg, fg: colors.accent }
      : { bg: colors.successSoftBg, fg: colors.successText };

  const actual = panel && panel.comparacion.actual;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.titulo, { color: colors.textPrimary }]}>Mi progreso</Text>

          {cargando && <ActivityIndicator color={colors.accent} />}
          {!!error && <Text style={[styles.texto, { color: colors.dangerText }]}>{error}</Text>}

          {panel && !cargando && (
            <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
              <View style={[styles.bloque, { borderColor: colors.border }]}>
                <Text style={[styles.etiqueta, { color: colors.textSecondary }]}>ÚLTIMOS 7 DÍAS</Text>
                <View style={styles.fila}>
                  <View style={[styles.punto, { backgroundColor: colorSemaforo(actual.semaforo) }]} />
                  <Text style={[styles.valor, { color: colors.textPrimary }]}>
                    {fmt(actual.ptaPromedio)} g
                  </Text>
                </View>
                <Text style={[styles.texto, { color: colors.textSecondary }]}>
                  PTA promedio · {actual.semaforo ? ETIQUETA_SEMAFORO[actual.semaforo] : 'sin sesiones'}
                </Text>
                <Text style={[styles.texto, { color: colors.textSecondary }]}>
                  {actual.sesiones} sesión(es) · {fmtVariacion(panel.comparacion.variacionPtaPct)}
                </Text>
                <Text style={[styles.texto, { color: colors.textSecondary }]}>
                  VILR {fmt(actual.vilrPromedio, 4)} g/ms · {fmtVariacion(panel.comparacion.variacionVilrPct)}
                </Text>
                <Text style={[styles.texto, { color: colors.textSecondary }]}>
                  Zancadas en zona de riesgo: {fmt(actual.pctZancadasRiesgo, 0)}%
                </Text>
                {actual.cadenciaPpm != null && (
                  <Text style={[styles.texto, { color: colors.textSecondary }]}>
                    Cadencia: {fmt(actual.cadenciaPpm, 0)} pasos/min
                  </Text>
                )}
              </View>

              {panel.carga && (
                <View style={[styles.bloque, { borderColor: colors.border }]}>
                  <Text style={[styles.etiqueta, { color: colors.textSecondary }]}>CARGA DE IMPACTO</Text>
                  <Text style={[styles.texto, { color: colors.textPrimary, fontWeight: '700' }]}>
                    Últimos 7 días: {fmtMiles(panel.carga.ultimos7Dias)}
                  </Text>
                  <Text style={[styles.texto, { color: colors.textSecondary }]}>
                    {panel.carga.ratioAgudaCronica != null
                      ? `${fmt(panel.carga.ratioAgudaCronica, 2)} veces tu promedio semanal del último mes`
                      : 'Con 3 semanas de mediciones se compara con tu promedio del mes.'}
                  </Text>
                  <Text style={[styles.aviso, { color: colors.textSecondary }]}>
                    Suma del PTA de todas tus zancadas: combina cuánto corriste y qué tan fuerte impactaste.
                  </Text>
                </View>
              )}

              {panel.plan && (
                <View style={[styles.bloque, { borderColor: colors.border }]}>
                  <Text style={[styles.etiqueta, { color: colors.textSecondary }]}>PLAN DE REENTRENAMIENTO</Text>
                  <Text style={[styles.texto, { color: colors.textPrimary, fontWeight: '700' }]}>
                    {panel.plan.sesionesCompletadas} de 8 sesiones · objetivo {fmt(panel.plan.objetivoG)} g
                  </Text>
                  <Text style={[styles.texto, { color: colors.textSecondary }]}>
                    PTA inicial {fmt(panel.plan.ptaInicial)} g
                    {panel.plan.reduccionPct != null
                      ? ` · última sesión ${panel.plan.reduccionPct >= 0 ? '−' : '+'}${fmt(Math.abs(panel.plan.reduccionPct), 0)} %`
                      : ''}
                  </Text>
                </View>
              )}

              {panel.consejos.map((c) => {
                const col = colorNivel(c.nivel);
                return (
                  <View key={c.codigo} style={[styles.consejo, { backgroundColor: col.bg }]}>
                    <Text style={[styles.consejoTexto, { color: col.fg }]}>{c.mensaje}</Text>
                  </View>
                );
              })}

              <Text style={[styles.aviso, { color: colors.textSecondary }]}>{panel.aviso}</Text>
            </ScrollView>
          )}

          <TouchableOpacity style={[styles.boton, { backgroundColor: colors.border }]} onPress={onClose}>
            <Text style={[styles.botonTexto, { color: colors.textPrimary }]}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: { borderRadius: 20, borderWidth: 1, padding: 24, gap: 12 },
  titulo: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  texto: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  bloque: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 4, marginBottom: 12, alignItems: 'center' },
  etiqueta: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  punto: { width: 12, height: 12, borderRadius: 6 },
  valor: { fontSize: 36, fontWeight: '800' },
  consejo: { borderRadius: 12, padding: 12, marginBottom: 8 },
  consejoTexto: { fontSize: 13, lineHeight: 19, fontWeight: '600' },
  aviso: { fontSize: 10, fontStyle: 'italic', textAlign: 'center', marginTop: 4 },
  boton: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  botonTexto: { fontWeight: '700', fontSize: 14 },
});
