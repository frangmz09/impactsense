import { useState } from 'react';
import * as Api from '../api.js';

export function Login({ onEntrar }) {
  const [modo, setModo] = useState('login'); // 'login' | 'registro'
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (evento) => {
    evento.preventDefault();
    setError('');
    setEnviando(true);
    try {
      const sesion =
        modo === 'login'
          ? await Api.iniciarSesion(email, password)
          : await Api.registrarProfesional(nombre, email, password);
      onEntrar(sesion);
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="login-fondo">
      <form className="login" onSubmit={enviar}>
        <div className="marca marca-grande">
          <span className="logo" aria-hidden="true">◆</span> ImpactSense
        </div>
        <p className="login-sub">
          Portal para kinesiólogos y entrenadores: el progreso de tus corredores, con semáforo y alertas de
          sobrecarga tibial.
        </p>

        {modo === 'registro' && (
          <label>
            Nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={100} />
          </label>
        )}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={modo === 'registro' ? 8 : undefined}
            autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
          />
        </label>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <button className="boton" type="submit" disabled={enviando}>
          {enviando ? 'Un momento…' : modo === 'login' ? 'Entrar' : 'Crear cuenta de profesional'}
        </button>
        <button
          type="button"
          className="boton-texto"
          onClick={() => {
            setModo(modo === 'login' ? 'registro' : 'login');
            setError('');
          }}
        >
          {modo === 'login' ? '¿Primera vez? Crear cuenta de profesional' : 'Ya tengo cuenta'}
        </button>
        <p className="login-servidor">Servidor: {Api.urlApi()}</p>
      </form>
    </div>
  );
}
