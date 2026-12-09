package com.impactsense.api.sesion;

import com.impactsense.api.dominio.Modo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

/**
 * Lo que manda la app al terminar un ensayo. El servidor calcula todas las
 * métricas a partir de las muestras; la app no manda métricas calculadas.
 * SINGLE: un elemento en "lados", con la pierna que el usuario eligió en la app.
 * BILATERAL: dos elementos, IZQ y DER.
 * planSesion (opcional): 0 = evaluación inicial del plan de reentrenamiento; 1 a 8 = sesión del plan.
 */
public record NuevaSesionRequest(
        @NotNull Instant inicio,
        @PositiveOrZero Integer duracionSegundos,
        @NotNull Modo modo,
        @NotNull @DecimalMin("0.1") @DecimalMax("40.0") Double umbralG,
        @Size(max = 200) String etiqueta,
        @NotEmpty @Size(max = 2) List<@Valid @NotNull LadoRequest> lados,
        @Min(0) @Max(8) Integer planSesion) {
}
