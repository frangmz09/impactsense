package com.impactsense.api.dominio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import java.util.List;
import org.junit.jupiter.api.Test;

class CalculadoraMetricasTest {

    @Test
    void calculaLasMetricasConLaMismaLogicaQueLaApp() {
        MetricasCalculadas m = CalculadoraMetricas.calcular(List.of(4.0, 5.0, 9.0, 6.0), 8.0);

        assertThat(m.ptaMax()).isEqualTo(9.0);
        assertThat(m.ptaPromedio()).isEqualTo(6.0);
        // Subidas mayores a 0,5 g: 1,0 y 4,0 -> promedio 2,5 / 500 ms
        assertThat(m.vilrGms()).isCloseTo(0.005, within(1e-12));
        assertThat(m.zancadas()).isEqualTo(4);
        assertThat(m.pctZancadasRiesgo()).isEqualTo(25.0);
        assertThat(m.superoUmbral()).isTrue();
        assertThat(m.semaforo()).isEqualTo(Semaforo.VERDE);
    }

    @Test
    void sinSubidasAbruptasElVilrEsCero() {
        MetricasCalculadas m = CalculadoraMetricas.calcular(List.of(5.0, 5.2, 5.1), 10.0);

        assertThat(m.vilrGms()).isZero();
        assertThat(m.superoUmbral()).isFalse();
    }

    @Test
    void rechazaListasVaciasYMuestrasFueraDeRango() {
        assertThatThrownBy(() -> CalculadoraMetricas.calcular(List.of(), 8.0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> CalculadoraMetricas.calcular(List.of(5.0, 45.0), 8.0))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void indiceDeSimetriaPositivoSiDominaLaDerecha() {
        assertThat(CalculadoraMetricas.indiceSimetriaPct(5.0, 6.0)).isCloseTo(18.18, within(0.01));
        assertThat(CalculadoraMetricas.indiceSimetriaPct(6.0, 5.0)).isNegative();
        assertThat(CalculadoraMetricas.indiceSimetriaPct(0.0, 0.0)).isZero();
    }

    @Test
    void semaforoSegunLosRangosDelPaper() {
        assertThat(UmbralesBiomecanicos.semaforoPara(7.5)).isEqualTo(Semaforo.VERDE);
        assertThat(UmbralesBiomecanicos.semaforoPara(7.8)).isEqualTo(Semaforo.AMARILLO);
        assertThat(UmbralesBiomecanicos.semaforoPara(8.0)).isEqualTo(Semaforo.ROJO);
    }
}
