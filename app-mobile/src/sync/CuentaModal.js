import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Api from './api';
import { CompartirProfesional } from './CompartirProfesional';

// Iniciar sesión / crear cuenta. La cuenta es opcional: sin ella la app mide
// igual y las sesiones quedan guardadas en el teléfono hasta que se inicie sesión.
export function CuentaModal({ visible, onClose, cuenta, onCuentaCambiada, colors }) {
  const [modo, setModo] = useState('login'); // 'login' | 'registro'
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [pendientes, setPendientes] = useState(0);
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    if (!visible) return;
    setError('');
    setMensaje('');
    Api.cantidadPendientes().then(setPendientes).catch(() => setPendientes(0));
  }, [visible, cuenta]);

  const enviar = async () => {
    setError('');
    setCargando(true);
    try {
      const nueva =
        modo === 'login'
          ? await Api.login(email, password)
          : await Api.registrar(nombre, email, password);
      setPassword('');
      onCuentaCambiada(nueva);
      const r = await Api.sincronizarPendientes(nueva.token);
      if (r.enviadas > 0) {
        setMensaje(`Se subieron ${r.enviadas} sesión(es) que estaban guardadas en el teléfono.`);
      }
      setPendientes(r.pendientes);
    } catch (e) {
      setError(e.message || 'Error inesperado.');
    } finally {
      setCargando(false);
    }
  };

  const sincronizarAhora = async () => {
    setCargando(true);
    setMensaje('');
    try {
      const r = await Api.sincronizarPendientes(cuenta.token);
      setPendientes(r.pendientes);
      if (r.requiereLogin) setError('Tu sesión venció. Cerrá sesión y volvé a entrar.');
      else if (r.sinConexion) setError('Sin conexión con el servidor. Se reintenta solo más tarde.');
      else setMensaje(`Listo: ${r.enviadas} subida(s)${r.descartadas ? `, ${r.descartadas} rechazada(s) por datos inválidos` : ''}.`);
    } finally {
      setCargando(false);
    }
  };

  const salir = async () => {
    await Api.cerrarSesion();
    onCuentaCambiada(null);
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: colors.background, borderColor: colors.border, color: colors.textPrimary },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ScrollView
            contentContainerStyle={styles.contenido}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.titulo, { color: colors.textPrimary }]}>Cuenta</Text>

            {cuenta ? (
              <>
                <Text style={[styles.texto, { color: colors.textSecondary }]}>
                  Sesión iniciada como{'\n'}
                  <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{cuenta.usuario.email}</Text>
                </Text>
                <Text style={[styles.texto, { color: colors.textSecondary }]}>
                  {pendientes > 0
                    ? `${pendientes} sesión(es) esperando para subirse.`
                    : 'Todas tus sesiones están en tu historial.'}
                </Text>
                {pendientes > 0 && (
                  <TouchableOpacity
                    style={[styles.boton, { backgroundColor: colors.accent }]}
                    onPress={sincronizarAhora}
                    disabled={cargando}
                  >
                    <Text style={styles.botonTexto}>Subir ahora</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={[styles.botonSecundario, { borderColor: colors.border }]} onPress={salir}>
                  <Text style={[styles.botonSecundarioTexto, { color: colors.textPrimary }]}>Cerrar sesión</Text>
                </TouchableOpacity>
                {cuenta.usuario.rol === 'PROFESIONAL' ? (
                  <Text style={[styles.texto, { color: colors.textSecondary }]}>
                    Tu cuenta es de profesional: los datos de tus atletas se ven en el portal web.
                  </Text>
                ) : (
                  <CompartirProfesional cuenta={cuenta} colors={colors} />
                )}
              </>
            ) : (
              <>
                <Text style={[styles.texto, { color: colors.textSecondary }]}>
                  Con una cuenta, cada ensayo se guarda en tu historial y ves tu progreso semanal.
                </Text>
                {modo === 'registro' && (
                  <TextInput
                    style={inputStyle}
                    placeholder="Nombre"
                    placeholderTextColor={colors.textSecondary}
                    value={nombre}
                    onChangeText={setNombre}
                  />
                )}
                <TextInput
                  style={inputStyle}
                  placeholder="Email"
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
                <TextInput
                  style={inputStyle}
                  placeholder={modo === 'registro' ? 'Contraseña (mínimo 8 caracteres)' : 'Contraseña'}
                  placeholderTextColor={colors.textSecondary}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity
                  style={[styles.boton, { backgroundColor: colors.accent }]}
                  onPress={enviar}
                  disabled={cargando}
                >
                  <Text style={styles.botonTexto}>{modo === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setModo(modo === 'login' ? 'registro' : 'login')}>
                  <Text style={[styles.link, { color: colors.accent }]}>
                    {modo === 'login' ? '¿No tenés cuenta? Crear una' : 'Ya tengo cuenta'}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {cargando && <ActivityIndicator color={colors.accent} />}
            {!!error && <Text style={[styles.texto, { color: colors.dangerText }]}>{error}</Text>}
            {!!mensaje && <Text style={[styles.texto, { color: colors.successText }]}>{mensaje}</Text>}
          </ScrollView>

          <TouchableOpacity style={[styles.botonSecundario, { backgroundColor: colors.border }]} onPress={onClose}>
            <Text style={[styles.botonSecundarioTexto, { color: colors.textPrimary }]}>Cerrar</Text>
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
  card: { borderRadius: 20, borderWidth: 1, padding: 24, gap: 12, maxHeight: '88%' },
  contenido: { gap: 12 },
  titulo: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  texto: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  boton: { paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  botonTexto: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  botonSecundario: { paddingVertical: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: 'transparent' },
  botonSecundarioTexto: { fontWeight: '700', fontSize: 14 },
  link: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
