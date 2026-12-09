package com.impactsense.api.dominio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class ProgresoPlanTest {

    static final Instant AHORA = Instant.parse("2026-11-24T22:00:00Z");

    static SesionPlan s(int diasAtras, int numero, double pta) {
        return new SesionPlan(AHORA.minus(Duration.ofDays(diasAtras)), numero, pta);
    }

    @Test
    void sinEvaluacionInicialNoHayPlan() {
        assertThat(ProgresoPlan.desde(List.of(s(1, 1, 7.0)))).isNull();
    }

    @Test
    void comparaLaUltimaSesionConLaEvaluacion() {
        ProgresoPlan plan = ProgresoPlan.desde(List.of(s(6, 0, 10.0), s(5, 1, 9.0), s(3, 2, 7.0), s(1, 3, 6.0)));

        assertThat(plan.ptaInicial()).isEqualTo(10.0);
        assertThat(plan.objetivoG()).isEqualTo(5.0);
        assertThat(plan.sesionesCompletadas()).isEqualTo(3);
        assertThat(plan.ptaUltimaSesion()).isEqualTo(6.0);
        assertThat(plan.reduccionPct()).isCloseTo(40.0, within(1e-9));
        assertThat(plan.sesiones()).hasSize(4);
    }

    @Test
    void unaEvaluacionNuevaReiniciaElPlan() {
        ProgresoPlan plan = ProgresoPlan.desde(List.of(
                s(20, 0, 10.0), s(18, 1, 9.0), s(16, 2, 8.0),
                s(2, 0, 8.5)));

        assertThat(plan.ptaInicial()).isEqualTo(8.5);
        assertThat(plan.sesionesCompletadas()).isZero();
        assertThat(plan.reduccionPct()).isNull();
    }
}
