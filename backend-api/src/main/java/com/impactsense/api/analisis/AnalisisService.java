package com.impactsense.api.analisis;

import com.impactsense.api.dominio.AnalizadorCarga;
import com.impactsense.api.dominio.AnalizadorSemanal;
import com.impactsense.api.dominio.ComparacionSemanal;
import com.impactsense.api.dominio.Lado;
import com.impactsense.api.dominio.MetricasCalculadas;
import com.impactsense.api.dominio.MotorConsejos;
import com.impactsense.api.dominio.ProgresoPlan;
import com.impactsense.api.dominio.ResumenSesion;
import com.impactsense.api.dominio.SesionPlan;
import com.impactsense.api.sesion.Sesion;
import com.impactsense.api.sesion.SesionRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Adaptador entre JPA y la lógica pura del paquete dominio. */
@Service
public class AnalisisService {

    static final String AVISO = "Indicadores orientativos generados en el marco de un Trabajo Final de Grado; "
            + "no constituyen un diagnóstico clínico.";

    /** Cubre las ventanas de 7 + 7 días, la de 14 días de la regla de una sola pierna y las 4 semanas de la carga. */
    private static final int DIAS_DE_HISTORIA = 28;

    private final SesionRepository sesiones;
    private final Clock reloj;

    public AnalisisService(SesionRepository sesiones, Clock reloj) {
        this.sesiones = sesiones;
        this.reloj = reloj;
    }

    @Transactional(readOnly = true)
    public PanelResponse panel(Long usuarioId) {
        ZoneId zona = reloj.getZone();
        LocalDate hoy = LocalDate.now(reloj);
        Instant desde = hoy.minusDays(DIAS_DE_HISTORIA - 1L).atStartOfDay(zona).toInstant();

        List<ResumenSesion> resumenes = sesiones
                .findByUsuarioIdAndInicioGreaterThanEqualOrderByInicioDesc(usuarioId, desde)
                .stream()
                .map(AnalisisService::aResumen)
                .toList();

        ComparacionSemanal comparacion = AnalizadorSemanal.comparar(resumenes, hoy, zona);
        List<SesionPlan> sesionesPlan = sesiones
                .findTop20ByUsuarioIdAndPlanSesionIsNotNullOrderByInicioDesc(usuarioId)
                .stream()
                .map(s -> new SesionPlan(s.getInicio(), s.getPlanSesion(), s.getPtaPromedio()))
                .toList();
        return new PanelResponse(
                comparacion,
                AnalizadorCarga.calcular(resumenes, hoy, zona),
                ProgresoPlan.desde(sesionesPlan),
                MotorConsejos.evaluar(resumenes, comparacion, hoy, zona),
                AVISO);
    }

    static ResumenSesion aResumen(Sesion sesion) {
        Map<Lado, MetricasCalculadas> porLado = new EnumMap<>(Lado.class);
        sesion.getMetricas().forEach(m -> porLado.put(m.getLado(), m.aMetricas()));
        return new ResumenSesion(sesion.getInicio(), sesion.getModo(), porLado, sesion.getIndiceSimetriaPct(),
                sesion.getCadenciaPpm());
    }
}
