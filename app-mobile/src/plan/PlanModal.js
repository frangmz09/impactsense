import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Plan from './planReentrenamiento';

// Pantalla del plan de reentrenamiento: estado, próxima sesión y botón para empezarla.
export function PlanModal({ visible, onClose, estado, onEmpezar, onReiniciar, colors }) {
  const proxima = Plan.proximaSesion(estado);
  const hechas = new Set(Plan.completadas(estado));
  const reduccion = Plan.reduccionPct(estado);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ScrollView contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false}>
            <Text style={[styles.titulo, { color: colors.textPrimary }]}>Plan de reentrenamiento</Text>
            <Text style={[styles.texto, { color: colors.textSecondary }]}>
              8 sesiones en unas 2 semanas para aprender a correr con menos impacto. Mientras hay feedback, el
              teléfono vibra en cada zancada que pasa el objetivo: buscá correr más suave para que no vibre. En
              las últimas sesiones el feedback se va retirando para que la técnica quede sin ayuda.
            </Text>
            <Text style={[styles.fuente, { color: colors.textSecondary }]}>
              Basado en Crowell y Davis (2011): con un protocolo así, la aceleración tibial bajó cerca de un 48 %.
            </Text>

            {!estado ? (
              <View style={[styles.caja, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.subtitulo, { color: colors.textPrimary }]}>Primero: evaluación inicial</Text>
                <Text style={[styles.texto, { color: colors.textSecondary }]}>
                  5 minutos corriendo cómodo, sin feedback, para medir tu PTA de referencia. El objetivo del plan
                  es la mitad de ese valor.
                </Text>
              </View>
            ) : (
              <>
                <View style={[styles.caja, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Text style={[styles.dato, { color: colors.textPrimary }]}>
                    PTA inicial: {estado.ptaInicial.toFixed(1)} g · Objetivo: {estado.objetivoG.toFixed(1)} g
                  </Text>
                  {reduccion != null && (
                    <Text style={[styles.dato, { color: reduccion > 0 ? colors.successText : colors.dangerText }]}>
                      Última sesión: {reduccion > 0 ? '−' : '+'}
                      {Math.abs(reduccion).toFixed(0)} % respecto de la evaluación
                    </Text>
                  )}
                  {estado.ptaInicial < Plan.PTA_SUGERIDO_PARA_EL_PLAN && (
                    <Text style={[styles.nota, { color: colors.textSecondary }]}>
                      Tu PTA ya está en el rango normal. El plan está pensado para PTA altos (más de 8 g), pero
                      podés hacerlo igual.
                    </Text>
                  )}
                </View>

                {Plan.SESIONES.map((s) => {
                  const hecha = hechas.has(s.numero);
                  const esProxima = proxima && proxima.numero === s.numero;
                  return (
                    <View
                      key={s.numero}
                      style={[
                        styles.fila,
                        { borderColor: esProxima ? colors.accent : colors.border },
                        esProxima && { backgroundColor: colors.accentSoftBg },
                      ]}
                    >
                      <Text style={[styles.marca, { color: hecha ? colors.successText : colors.textSecondary }]}>
                        {hecha ? '✓' : s.numero}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.filaTitulo, { color: colors.textPrimary }]}>
                          Sesión {s.numero} · {s.minutos} min
                        </Text>
                        <Text style={[styles.filaDetalle, { color: colors.textSecondary }]}>
                          {Plan.describirFeedback(s)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </>
            )}
          </ScrollView>

          {proxima ? (
            <TouchableOpacity style={[styles.boton, { backgroundColor: colors.accent }]} onPress={() => onEmpezar(proxima)}>
              <Text style={styles.botonTexto}>
                {proxima.numero === 0
                  ? 'Empezar evaluación (5 min)'
                  : `Empezar sesión ${proxima.numero} (${proxima.minutos} min)`}
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={[styles.dato, { color: colors.successText, textAlign: 'center' }]}>
              ¡Terminaste las 8 sesiones! Hacé una evaluación nueva para medir cómo quedó tu técnica.
            </Text>
          )}
          {estado && (
            <TouchableOpacity style={[styles.botonSecundario, { borderColor: colors.border }]} onPress={onReiniciar}>
              <Text style={[styles.botonSecundarioTexto, { color: colors.textPrimary }]}>
                Volver a evaluar (reinicia el plan)
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.botonSecundario, { backgroundColor: colors.border }]} onPress={onClose}>
            <Text style={[styles.botonSecundarioTexto, { color: colors.textPrimary }]}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'center', paddingHorizontal: 20 },
  card: { borderRadius: 20, borderWidth: 1, padding: 20, gap: 10, maxHeight: '90%' },
  contenido: { gap: 10 },
  titulo: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  subtitulo: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  texto: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
  fuente: { fontSize: 11, textAlign: 'center', fontStyle: 'italic' },
  caja: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 6 },
  dato: { fontSize: 13, fontWeight: '700' },
  nota: { fontSize: 12, lineHeight: 17 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 12, padding: 10 },
  marca: { width: 22, textAlign: 'center', fontSize: 15, fontWeight: '800' },
  filaTitulo: { fontSize: 13, fontWeight: '700' },
  filaDetalle: { fontSize: 12 },
  boton: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  botonTexto: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  botonSecundario: { paddingVertical: 12, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: 'transparent' },
  botonSecundarioTexto: { fontWeight: '700', fontSize: 14 },
});
