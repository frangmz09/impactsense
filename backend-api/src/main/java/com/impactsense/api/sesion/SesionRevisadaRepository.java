package com.impactsense.api.sesion;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SesionRevisadaRepository extends JpaRepository<SesionRevisada, Long> {

    boolean existsByProfesionalIdAndSesionId(Long profesionalId, Long sesionId);

    List<SesionRevisada> findByProfesionalIdAndSesionIdIn(Long profesionalId, Collection<Long> sesionIds);

    @Modifying
    @Query("delete from SesionRevisada r where r.profesionalId = :profesionalId and r.sesionId = :sesionId")
    int borrar(@Param("profesionalId") Long profesionalId, @Param("sesionId") Long sesionId);

    @Modifying
    @Query("delete from SesionRevisada r where r.sesionId = :sesionId")
    int borrarDeSesion(@Param("sesionId") Long sesionId);
}
