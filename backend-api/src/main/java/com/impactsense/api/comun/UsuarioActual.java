package com.impactsense.api.comun;

import org.springframework.security.oauth2.jwt.Jwt;

/** El "subject" del token es el id del usuario. */
public final class UsuarioActual {

    private UsuarioActual() {
    }

    public static Long id(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
