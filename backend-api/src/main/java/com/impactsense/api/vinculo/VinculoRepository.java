package com.impactsense.api.vinculo;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VinculoRepository extends JpaRepository<Vinculo, Long> {

    @EntityGraph(attributePaths = "profesional")
    List<Vinculo> findByAtletaIdOrderByCreadoEnDesc(Long atletaId);

    @EntityGraph(attributePaths = "atleta")
    List<Vinculo> findByProfesionalIdOrderByCreadoEnDesc(Long profesionalId);

    boolean existsByAtletaIdAndProfesionalId(Long atletaId, Long profesionalId);

    Optional<Vinculo> findByAtletaIdAndProfesionalId(Long atletaId, Long profesionalId);

    Optional<Vinculo> findByIdAndAtletaId(Long id, Long atletaId);
}
