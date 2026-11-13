package com.impactsense.api.sesion;

import com.impactsense.api.dominio.Modo;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;

/** Sin las muestras crudas (pesadas): esas se bajan con /api/sesiones/{id}/csv. */
public record SesionResponse(
        Long id,
        Instant inicio,
        Integer duracionSegundos,
        Modo modo,
        double umbralG,
        Double indiceSimetriaPct,
        String etiqueta,
        List<MetricaLadoResponse> lados) {

    public static SesionResponse de(Sesion sesion) {
        List<MetricaLadoResponse> lados = sesion.getMetricas().stream()
                .sorted(Comparator.comparing(MetricaLado::getLado))
                .map(MetricaLadoResponse::de)
                .toList();
        return new SesionResponse(sesion.getId(), sesion.getInicio(), sesion.getDuracionSegundos(), sesion.getModo(),
                sesion.getUmbralG(), sesion.getIndiceSimetriaPct(), sesion.getEtiqueta(), lados);
    }
}
