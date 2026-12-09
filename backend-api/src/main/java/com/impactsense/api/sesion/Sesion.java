package com.impactsense.api.sesion;

import com.impactsense.api.dominio.Modo;
import com.impactsense.api.usuario.Usuario;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Un ensayo de carrera. Tiene una MetricaLado (SINGLE) o dos (BILATERAL). */
@Entity
@Table(name = "sesiones", indexes = @Index(name = "idx_sesiones_usuario_inicio", columnList = "usuario_id, inicio"))
public class Sesion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Column(nullable = false)
    private Instant inicio;

    @Column(name = "duracion_segundos")
    private Integer duracionSegundos;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Modo modo;

    @Column(name = "umbral_g", nullable = false)
    private double umbralG;

    /** Solo en BILATERAL: (DER - IZQ) / promedio x 100, sobre el PTA promedio. */
    @Column(name = "indice_simetria_pct")
    private Double indiceSimetriaPct;

    /** Pasos por minuto (las dos piernas). null si la app no mandó los tiempos de cada zancada. */
    @Column(name = "cadencia_ppm")
    private Double cadenciaPpm;

    /** Plan de reentrenamiento: 0 = evaluación inicial, 1 a 8 = sesión del plan; null = sesión común. */
    @Column(name = "plan_sesion")
    private Integer planSesion;

    /** Texto libre, ej. el "Nombre del atleta" opcional de la app o una nota. */
    @Column(length = 200)
    private String etiqueta;

    @Column(name = "creado_en", nullable = false)
    private Instant creadoEn;

    @OneToMany(mappedBy = "sesion", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<MetricaLado> metricas = new ArrayList<>();

    protected Sesion() {
    }

    public Sesion(Usuario usuario, Instant inicio, Integer duracionSegundos, Modo modo, double umbralG,
                  String etiqueta, Instant creadoEn) {
        this.usuario = usuario;
        this.inicio = inicio;
        this.duracionSegundos = duracionSegundos;
        this.modo = modo;
        this.umbralG = umbralG;
        this.etiqueta = etiqueta;
        this.creadoEn = creadoEn;
    }

    public void agregarMetrica(MetricaLado metrica) {
        metricas.add(metrica);
    }

    public void setIndiceSimetriaPct(Double indiceSimetriaPct) {
        this.indiceSimetriaPct = indiceSimetriaPct;
    }

    public void setCadenciaPpm(Double cadenciaPpm) {
        this.cadenciaPpm = cadenciaPpm;
    }

    public void setPlanSesion(Integer planSesion) {
        this.planSesion = planSesion;
    }

    public Double getCadenciaPpm() {
        return cadenciaPpm;
    }

    public Integer getPlanSesion() {
        return planSesion;
    }

    /** Suma del PTA de todas las zancadas de la sesión (las dos piernas si hay dos sensores). */
    public double getCargaImpacto() {
        return metricas.stream().mapToDouble(m -> m.aMetricas().cargaImpacto()).sum();
    }

    /** PTA promedio de la sesión, ponderado por zancadas si hay dos piernas. */
    public double getPtaPromedio() {
        int zancadas = metricas.stream().mapToInt(m -> m.aMetricas().zancadas()).sum();
        return zancadas == 0 ? 0.0 : getCargaImpacto() / zancadas;
    }

    public Long getId() {
        return id;
    }

    public Usuario getUsuario() {
        return usuario;
    }

    public Instant getInicio() {
        return inicio;
    }

    public Integer getDuracionSegundos() {
        return duracionSegundos;
    }

    public Modo getModo() {
        return modo;
    }

    public double getUmbralG() {
        return umbralG;
    }

    public Double getIndiceSimetriaPct() {
        return indiceSimetriaPct;
    }

    public String getEtiqueta() {
        return etiqueta;
    }

    public Instant getCreadoEn() {
        return creadoEn;
    }

    public List<MetricaLado> getMetricas() {
        return metricas;
    }
}
