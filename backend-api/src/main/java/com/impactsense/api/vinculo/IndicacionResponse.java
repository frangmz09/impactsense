package com.impactsense.api.vinculo;

import java.time.Instant;

/** Indicación vigente del profesional. actualizadaEn es null si nunca dejó una. */
public record IndicacionResponse(String nota, Double limitePtaG, Instant actualizadaEn) {

    public static IndicacionResponse de(Vinculo vinculo) {
        return new IndicacionResponse(vinculo.getNota(), vinculo.getLimitePtaG(), vinculo.getIndicacionActualizadaEn());
    }

    /** Null cuando no hay nada que mostrar (así la app no dibuja una tarjeta vacía). */
    public static IndicacionResponse vigente(Vinculo vinculo) {
        boolean hayNota = vinculo.getNota() != null && !vinculo.getNota().isBlank();
        return hayNota || vinculo.getLimitePtaG() != null ? de(vinculo) : null;
    }
}
