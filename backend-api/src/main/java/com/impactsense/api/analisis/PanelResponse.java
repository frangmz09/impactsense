package com.impactsense.api.analisis;

import com.impactsense.api.dominio.CargaSemanal;
import com.impactsense.api.dominio.ComparacionSemanal;
import com.impactsense.api.dominio.Consejo;
import com.impactsense.api.dominio.ProgresoPlan;
import java.util.List;

/**
 * Todo lo que necesita la pantalla de resumen de la app o del portal, en una sola llamada.
 * plan es null si el atleta nunca hizo la evaluación inicial del plan de reentrenamiento.
 */
public record PanelResponse(
        ComparacionSemanal comparacion,
        CargaSemanal carga,
        ProgresoPlan plan,
        List<Consejo> consejos,
        String aviso) {
}
