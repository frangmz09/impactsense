package com.impactsense.api.vinculo;

import com.impactsense.api.dominio.Rol;
import com.impactsense.api.usuario.Usuario;

/** Atleta en la lista del portal: sus datos y cuántas sesiones el profesional todavía no revisó. */
public record AtletaResponse(Long id, String email, String nombre, Rol rol, long sesionesSinRevisar) {

    public static AtletaResponse de(Usuario atleta, long sesionesSinRevisar) {
        return new AtletaResponse(atleta.getId(), atleta.getEmail(), atleta.getNombre(), atleta.getRol(),
                sesionesSinRevisar);
    }
}
