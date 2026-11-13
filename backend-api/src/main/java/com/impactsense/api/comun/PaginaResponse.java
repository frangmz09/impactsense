package com.impactsense.api.comun;

import java.util.List;
import org.springframework.data.domain.Page;

/** Página serializable de forma estable (Spring desaconseja devolver Page directamente). */
public record PaginaResponse<T>(List<T> contenido, int pagina, int tamanio, long totalElementos, int totalPaginas) {

    public static <T> PaginaResponse<T> de(Page<T> page) {
        return new PaginaResponse<>(page.getContent(), page.getNumber(), page.getSize(),
                page.getTotalElements(), page.getTotalPages());
    }
}
