package com.impactsense.api.sesion;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

/**
 * Un profesional marcó una sesión de un atleta como revisada. Cada profesional lleva su propia cuenta:
 * si el atleta comparte con dos, lo que revisa uno no cambia lo que ve el otro.
 */
@Entity
@Table(name = "sesiones_revisadas",
        uniqueConstraints = @UniqueConstraint(columnNames = {"profesional_id", "sesion_id"}),
        indexes = @Index(columnList = "profesional_id, atleta_id"))
public class SesionRevisada {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "profesional_id", nullable = false)
    private Long profesionalId;

    @Column(name = "atleta_id", nullable = false)
    private Long atletaId;

    @Column(name = "sesion_id", nullable = false)
    private Long sesionId;

    @Column(name = "revisada_en", nullable = false)
    private Instant revisadaEn;

    protected SesionRevisada() {
    }

    public SesionRevisada(Long profesionalId, Long atletaId, Long sesionId, Instant revisadaEn) {
        this.profesionalId = profesionalId;
        this.atletaId = atletaId;
        this.sesionId = sesionId;
        this.revisadaEn = revisadaEn;
    }

    public Long getSesionId() {
        return sesionId;
    }
}
