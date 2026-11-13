package com.impactsense.api.auth;

import com.impactsense.api.usuario.UsuarioResponse;

/** Se manda como "Authorization: Bearer {token}" en cada request. */
public record TokenResponse(String token, String tipo, long expiraEnSegundos, UsuarioResponse usuario) {
}
