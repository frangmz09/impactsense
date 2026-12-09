package com.impactsense.api.sesion;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SesionRepository extends JpaRepository<Sesion, Long> {

    Page<Sesion> findByUsuarioIdOrderByInicioDesc(Long usuarioId, Pageable pageable);

    @EntityGraph(attributePaths = "metricas")
    List<Sesion> findByUsuarioIdAndInicioGreaterThanEqualOrderByInicioDesc(Long usuarioId, Instant desde);

    @EntityGraph(attributePaths = "metricas")
    Optional<Sesion> findByIdAndUsuarioId(Long id, Long usuarioId);

    /** Sesiones del atleta que ese profesional todavía no marcó como revisadas. */
    @Query("select count(s) from Sesion s where s.usuario.id = :atletaId and not exists "
            + "(select r.id from SesionRevisada r where r.sesionId = s.id and r.profesionalId = :profesionalId)")
    long contarSinRevisar(@Param("atletaId") Long atletaId, @Param("profesionalId") Long profesionalId);

    /** Ids de las sesiones del atleta que ese profesional todavía no revisó (para "marcar todas"). */
    @Query("select s.id from Sesion s where s.usuario.id = :atletaId and not exists "
            + "(select r.id from SesionRevisada r where r.sesionId = s.id and r.profesionalId = :profesionalId)")
    List<Long> idsSinRevisar(@Param("atletaId") Long atletaId, @Param("profesionalId") Long profesionalId);

    /** Sesiones del plan de reentrenamiento (evaluación y sesiones 1 a 8), las más recientes primero. */
    @EntityGraph(attributePaths = "metricas")
    List<Sesion> findTop20ByUsuarioIdAndPlanSesionIsNotNullOrderByInicioDesc(Long usuarioId);
}
