package com.impactsense.api.sesion;

import com.impactsense.api.dominio.Lado;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Muestras crudas de una pierna: un PTA (g) por zancada, en el orden en que llegaron por BLE. */
public record LadoRequest(
        @NotNull Lado lado,
        @NotEmpty @Size(max = 50_000)
        List<@NotNull @DecimalMin("0.0") @DecimalMax("40.0") Double> muestras) {
}
