package com.impactsense.api.vinculo;

import com.impactsense.api.usuario.UsuarioResponse;
import java.time.Instant;

/** Lado del atleta: con quién comparte y, si el profesional dejó una, su indicación vigente (o null). */
public record VinculoResponse(Long id, UsuarioResponse profesional, Instant creadoEn, IndicacionResponse indicacion) {

    public static VinculoResponse de(Vinculo vinculo) {
        return new VinculoResponse(vinculo.getId(), UsuarioResponse.de(vinculo.getProfesional()), vinculo.getCreadoEn(),
                IndicacionResponse.vigente(vinculo));
    }
}
