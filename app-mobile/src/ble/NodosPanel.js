import React from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { nombreCorto } from './nodos';

// Sección "Sensores" de la pantalla en reposo: qué nodo está en cada pierna,
// asignar los lados con un golpe, invertirlos y recalibrar la gravedad.
export function NodosPanel({
  colors,
  bilateral,
  nombres, // { IZQ: 'ImpactSense-3F2A', DER: 'ImpactSense-91C0' }
  faltaAsignar,
  calibrando,
  estados = {}, // por nombre: 'conectado' | 'reconectando' | 'perdido'
  onReintentar,
  onAsignar,
  onInvertir,
  onRecalibrar,
}) {
  const filas = bilateral ? ['IZQ', 'DER'] : [nombres.IZQ ? 'IZQ' : 'DER'];
  const etiqueta = { IZQ: 'Izquierda', DER: 'Derecha' };

  return (
    <View style={[styles.caja, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.titulo, { color: colors.textSecondary }]}>Sensores</Text>

      {filas.map((lado) => (
        <View key={lado} style={styles.fila}>
          <Text style={[styles.lado, { color: colors.textPrimary }]}>
            {bilateral ? etiqueta[lado] : 'Sensor'}
          </Text>
          <View style={styles.filaDerecha}>
            <EstadoNodo estado={estados[nombres[lado]]} colors={colors} />
            <Text style={[styles.nombre, { color: colors.textSecondary }]}>
              {nombreCorto(nombres[lado]) || '—'}
            </Text>
          </View>
        </View>
      ))}

      {bilateral && faltaAsignar && (
        <Text style={[styles.aviso, { color: colors.dangerText }]}>
          Todavía no se sabe cuál sensor está en cada pierna. Tocá «Asignar lados».
        </Text>
      )}

      <View style={styles.botones}>
        {bilateral && (
          <>
            <Boton texto="Asignar lados" onPress={onAsignar} colors={colors} primario={faltaAsignar} />
            <Boton texto="Invertir" onPress={onInvertir} colors={colors} />
          </>
        )}
        <Boton
          texto={calibrando ? 'Calibrando…' : 'Recalibrar'}
          onPress={onRecalibrar}
          colors={colors}
          deshabilitado={calibrando}
        />
      </View>
    </View>
  );
}

// Punto de color + texto corto con el estado de la conexión de un nodo.
function EstadoNodo({ estado, colors }) {
  if (!estado) return null;
  const conectado = estado === 'conectado';
  const color = conectado ? colors.successText : colors.dangerText;
  const texto = conectado ? 'Conectado' : estado === 'reconectando' ? 'Reconectando…' : 'Sin señal';
  return (
    <View style={styles.estado}>
      {estado === 'reconectando' ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <View style={[styles.punto, { backgroundColor: color }]} />
      )}
      <Text style={[styles.estadoTexto, { color }]}>{texto}</Text>
    </View>
  );
}

// Banda roja arriba de la pantalla (en reposo y durante el ensayo) mientras algún
// nodo está cortado. Con "Sin señal" ofrece reintentar.
export function AvisoConexion({ colors, bilateral, nombres, estados = {}, onReintentar }) {
  const caidos = ['IZQ', 'DER'].filter((lado) => {
    const estado = estados[nombres[lado]];
    return nombres[lado] && estado && estado !== 'conectado';
  });
  if (caidos.length === 0) return null;

  return (
    <View style={[styles.aviso2, { backgroundColor: colors.dangerSoftBg, borderColor: colors.dangerText }]}>
      {caidos.map((lado) => {
        const nombre = nombres[lado];
        const quien = bilateral ? `Sensor ${lado === 'IZQ' ? 'izquierdo' : 'derecho'}` : 'Sensor';
        const perdido = estados[nombre] === 'perdido';
        return (
          <View key={lado} style={styles.avisoFila}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.avisoTitulo, { color: colors.dangerText }]}>
                {quien} desconectado ({nombreCorto(nombre)})
              </Text>
              <Text style={[styles.avisoTexto, { color: colors.textPrimary }]}>
                {perdido
                  ? 'No responde. Revisá que esté encendido y cerca, y reintentá.'
                  : 'Reconectando solo… Revisá que esté encendido y cerca del teléfono.'}
              </Text>
            </View>
            {perdido ? (
              <TouchableOpacity
                style={[styles.boton, { flexGrow: 0, backgroundColor: colors.accent, borderColor: colors.accent }]}
                onPress={() => onReintentar(nombre)}
              >
                <Text style={[styles.botonTexto, { color: '#FFFFFF' }]}>Reintentar</Text>
              </TouchableOpacity>
            ) : (
              <ActivityIndicator color={colors.dangerText} />
            )}
          </View>
        );
      })}
    </View>
  );
}

function Boton({ texto, onPress, colors, primario, deshabilitado }) {
  return (
    <TouchableOpacity
      style={[
        styles.boton,
        primario
          ? { backgroundColor: colors.accent, borderColor: colors.accent }
          : { backgroundColor: 'transparent', borderColor: colors.border },
        deshabilitado && { opacity: 0.5 },
      ]}
      onPress={onPress}
      disabled={deshabilitado}
    >
      <Text style={[styles.botonTexto, { color: primario ? '#FFFFFF' : colors.textPrimary }]}>{texto}</Text>
    </TouchableOpacity>
  );
}

// Espera el golpe en el sensor izquierdo. El primer impacto que llega decide.
export function AsignacionModal({ visible, colors, onCancelar }) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onCancelar}>
      <View style={styles.overlay}>
        <View style={[styles.modal, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.modalTitulo, { color: colors.textPrimary }]}>¿Cuál es el izquierdo?</Text>
          <Text style={[styles.modalTexto, { color: colors.textSecondary }]}>
            Con los dos sensores puestos y quieto, golpeá el piso con el talón IZQUIERDO, o dale un par de
            golpecitos firmes con el dedo al sensor de esa pierna.
          </Text>
          <Text style={[styles.modalTexto, { color: colors.textSecondary }]}>
            El otro sensor queda como derecho. El teléfono lo recuerda para las próximas veces.
          </Text>
          <View style={styles.esperando}>
            <ActivityIndicator color={colors.accent} />
            <Text style={[styles.modalTexto, { color: colors.textPrimary }]}>Esperando el golpe…</Text>
          </View>
          <TouchableOpacity style={[styles.cancelar, { backgroundColor: colors.border }]} onPress={onCancelar}>
            <Text style={[styles.botonTexto, { color: colors.textPrimary }]}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  caja: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  titulo: { fontSize: 11, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  fila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lado: { fontSize: 14, fontWeight: '700' },
  nombre: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  filaDerecha: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  punto: { width: 8, height: 8, borderRadius: 4 },
  estadoTexto: { fontSize: 12, fontWeight: '700' },
  aviso2: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  avisoFila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avisoTitulo: { fontSize: 14, fontWeight: '800' },
  avisoTexto: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  aviso: { fontSize: 12, fontWeight: '600' },
  botones: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 },
  boton: { flexGrow: 1, borderWidth: 1, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center' },
  botonTexto: { fontSize: 13, fontWeight: '700' },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modal: { width: '100%', borderRadius: 20, borderWidth: 1, padding: 24, gap: 12 },
  modalTitulo: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  modalTexto: { fontSize: 14, lineHeight: 20 },
  esperando: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginVertical: 6 },
  cancelar: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
});
