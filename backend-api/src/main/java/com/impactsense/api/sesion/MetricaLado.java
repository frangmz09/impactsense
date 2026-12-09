package com.impactsense.api.sesion;

import com.impactsense.api.dominio.Lado;
import com.impactsense.api.dominio.MetricasCalculadas;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

/** Métricas de una pierna en una sesión, más las muestras crudas (para CSV y re-análisis). */
@Entity
@Table(name = "metricas_lado")
public class MetricaLado {

    private static final String SEPARADOR = ";";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sesion_id", nullable = false)
    private Sesion sesion;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 3)
    private Lado lado;

    @Column(name = "pta_max", nullable = false)
    private double ptaMax;

    @Column(name = "pta_promedio", nullable = false)
    private double ptaPromedio;

    @Column(name = "vilr_gms", nullable = false)
    private double vilrGms;

    @Column(nullable = false)
    private int zancadas;

    @Column(name = "pct_zancadas_riesgo", nullable = false)
    private double pctZancadasRiesgo;

    @Column(name = "supero_umbral", nullable = false)
    private boolean superoUmbral;

    /** PTA de cada zancada, separados por ";" (alcanza para más de 2 h de carrera). */
    @Column(nullable = false, length = 500_000)
    private String muestras;

    /** Momento de cada zancada (ms desde el inicio), separados por ";". null en sesiones sin tiempos. */
    @Column(length = 500_000)
    private String tiempos;

    /** Contactos por minuto de esta pierna (mediana de los intervalos). null si no hay tiempos. */
    @Column(name = "contactos_por_minuto")
    private Double contactosPorMinuto;

    protected MetricaLado() {
    }

    public MetricaLado(Sesion sesion, Lado lado, MetricasCalculadas metricas, List<Double> muestras) {
        this.sesion = sesion;
        this.lado = lado;
        this.ptaMax = metricas.ptaMax();
        this.ptaPromedio = metricas.ptaPromedio();
        this.vilrGms = metricas.vilrGms();
        this.zancadas = metricas.zancadas();
        this.pctZancadasRiesgo = metricas.pctZancadasRiesgo();
        this.superoUmbral = metricas.superoUmbral();
        this.muestras = muestras.stream().map(String::valueOf).collect(Collectors.joining(SEPARADOR));
    }

    public MetricaLado(Sesion sesion, Lado lado, MetricasCalculadas metricas, List<Double> muestras,
                       List<Long> tiemposMs, Double contactosPorMinuto) {
        this(sesion, lado, metricas, muestras);
        this.tiempos = tiemposMs == null
                ? null
                : tiemposMs.stream().map(String::valueOf).collect(Collectors.joining(SEPARADOR));
        this.contactosPorMinuto = contactosPorMinuto;
    }

    public Double getContactosPorMinuto() {
        return contactosPorMinuto;
    }

    public MetricasCalculadas aMetricas() {
        return new MetricasCalculadas(ptaMax, ptaPromedio, vilrGms, zancadas, pctZancadasRiesgo, superoUmbral);
    }

    public List<Double> muestrasComoLista() {
        return Arrays.stream(muestras.split(SEPARADOR)).map(Double::valueOf).toList();
    }

    public Long getId() {
        return id;
    }

    public Lado getLado() {
        return lado;
    }
}
