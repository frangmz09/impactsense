package com.impactsense.api.usuario;

import com.impactsense.api.dominio.Rol;

public record UsuarioResponse(Long id, String email, String nombre, Rol rol) {

    public static UsuarioResponse de(Usuario usuario) {
        return new UsuarioResponse(usuario.getId(), usuario.getEmail(), usuario.getNombre(), usuario.getRol());
    }
}
