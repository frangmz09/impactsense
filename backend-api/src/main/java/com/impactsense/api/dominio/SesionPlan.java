package com.impactsense.api.dominio;

import java.time.Instant;

/**
 * Una sesión del plan de reentrenamiento de la marcha. numero 0 = evaluación inicial (sin feedback);
 * 1 a 8 = sesiones del plan (Crowell y Davis, Clin Biomech 2011;26(1):78-83).
 */
public record SesionPlan(Instant inicio, int numero, double ptaPromedio) {
}
