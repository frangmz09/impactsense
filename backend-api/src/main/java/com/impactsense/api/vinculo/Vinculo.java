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
}
