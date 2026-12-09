package com.impactsense.api.vinculo;

import com.impactsense.api.usuario.Usuario;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

/** El atleta habilita a un profesional (fisioterapeuta/entrenador) a ver sus sesiones. */
@Entity
@Table(name = "vinculos", uniqueConstraints = @UniqueConstraint(columnNames = {"atleta_id", "profesional_id"}))
public class Vinculo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "atleta_id", nullable = false)
    private Usuario atleta;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "profesional_id", nullable = false)
    private Usuario profesional;

    @Column(name = "creado_en", nullable = false)
    private Instant creadoEn;

    /** Indicación del profesional para este atleta: texto libre y límite de PTA para las alertas de la app. */
    @Column(name = "nota", length = 1000)
    private String nota;

    @Column(name = "limite_pta_g")
    private Double limitePtaG;

    @Column(name = "indicacion_actualizada_en")
    private Instant indicacionActualizadaEn;

    protected Vinculo() {
    }

    public Vinculo(Usuario atleta, Usuario profesional, Instant creadoEn) {
        this.atleta = atleta;
        this.profesional = profesional;
        this.creadoEn = creadoEn;
    }

    public Long getId() {
        return id;
    }

    public Usuario getAtleta() {
        return atleta;
    }

    public Usuario getProfesional() {
        return profesional;
    }

    public Instant getCreadoEn() {
        return creadoEn;
    }

    public String getNota() {
        return nota;
    }

    public Double getLimitePtaG() {
        return limitePtaG;
    }

    public Instant getIndicacionActualizadaEn() {
        return indicacionActualizadaEn;
    }

    public void actualizarIndicacion(String nota, Double limitePtaG, Instant ahora) {
        this.nota = nota;
        this.limitePtaG = limitePtaG;
        this.indicacionActualizadaEn = ahora;
    }
}
