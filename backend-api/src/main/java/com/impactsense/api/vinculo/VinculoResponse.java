package com.impactsense.api.vinculo;

import com.impactsense.api.usuario.UsuarioResponse;
import java.time.Instant;

public record VinculoResponse(Long id, UsuarioResponse profesional, Instant creadoEn) {

    public static VinculoResponse de(Vinculo vinculo) {
        return new VinculoResponse(vinculo.getId(), UsuarioResponse.de(vinculo.getProfesional()), vinculo.getCreadoEn());
    }
}
