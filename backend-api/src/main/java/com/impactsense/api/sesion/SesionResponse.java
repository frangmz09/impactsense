package com.impactsense.api.sesion;

import com.impactsense.api.dominio.Modo;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;

/**
 * Sin las muestras crudas (pesadas): esas se bajan con /api/sesiones/{id}/csv.
 * cadenciaPpm: pasos por minuto (null si la app no mandó tiempos). cargaImpacto: suma del PTA de todas las
 * zancadas. planSesion: 0 = evaluación inicial del plan de reentrenamiento, 1 a 8 = sesión del plan.
 * revisada: solo en los endpoints del profesional (si él ya la marcó como revisada); null para el atleta.
 */
public record SesionResponse(
        Long id,
        Instant inicio,
        Integer duracionSegundos,
        Modo modo,
        double umbralG,
        Double indiceSimetriaPct,
        String etiqueta,
        Double cadenciaPpm,
        double cargaImpacto,
        Integer planSesion,
        List<MetricaLadoResponse> lados,
        Boolean revisada) {

    public static SesionResponse de(Sesion sesion) {
        List<MetricaLadoResponse> lados = sesion.getMetricas().stream()
                .sorted(Comparator.comparing(MetricaLado::getLado))
                .map(MetricaLadoResponse::de)
                .toList();
        return new SesionResponse(sesion.getId(), sesion.getInicio(), sesion.getDuracionSegundos(), sesion.getModo(),
                sesion.getUmbralG(), sesion.getIndiceSimetriaPct(), sesion.getEtiqueta(), sesion.getCadenciaPpm(),
                sesion.getCargaImpacto(), sesion.getPlanSesion(), lados, null);
    }

    public SesionResponse conRevisada(boolean valor) {
        return new SesionResponse(id, inicio, duracionSegundos, modo, umbralG, indiceSimetriaPct, etiqueta, cadenciaPpm,
                cargaImpacto, planSesion, lados, valor);
    }
}
