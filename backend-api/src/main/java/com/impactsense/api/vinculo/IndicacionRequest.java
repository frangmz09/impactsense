package com.impactsense.api.vinculo;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Size;

/**
 * Lo que el profesional le indica al atleta. Los dos campos son opcionales: con los dos vacíos se borra la
 * indicación. El límite usa el mismo rango que el slider de la app (y nunca por debajo de 2 g, que dispararía
 * una alerta en cada zancada).
 */
public record IndicacionRequest(
        @Size(max = 1000) String nota,
        @DecimalMin("2.0") @DecimalMax("20.0") Double limitePtaG) {
}
