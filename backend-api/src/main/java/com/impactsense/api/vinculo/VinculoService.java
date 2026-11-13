package com.impactsense.api.vinculo;

import com.impactsense.api.dominio.Rol;
import com.impactsense.api.usuario.Usuario;
import com.impactsense.api.usuario.UsuarioRepository;
import com.impactsense.api.usuario.UsuarioResponse;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class VinculoService {

    private final VinculoRepository vinculos;
    private final UsuarioRepository usuarios;
    private final Clock reloj;

    public VinculoService(VinculoRepository vinculos, UsuarioRepository usuarios, Clock reloj) {
        this.vinculos = vinculos;
        this.usuarios = usuarios;
        this.reloj = reloj;
    }

    @Transactional
    public VinculoResponse vincular(Long atletaId, String emailProfesional) {
        Usuario profesional = usuarios.findByEmail(emailProfesional.trim().toLowerCase(Locale.ROOT))
                .filter(u -> u.getRol() == Rol.PROFESIONAL)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No hay un profesional registrado con ese email."));
        if (profesional.getId().equals(atletaId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No te podés vincular con vos mismo.");
        }
        if (vinculos.existsByAtletaIdAndProfesionalId(atletaId, profesional.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya estás vinculado con ese profesional.");
        }
        Usuario atleta = usuarios.findById(atletaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario inexistente."));
        return VinculoResponse.de(vinculos.save(new Vinculo(atleta, profesional, Instant.now(reloj))));
    }

    @Transactional(readOnly = true)
    public List<VinculoResponse> profesionalesDe(Long atletaId) {
        return vinculos.findByAtletaIdOrderByCreadoEnDesc(atletaId).stream().map(VinculoResponse::de).toList();
    }

    @Transactional
    public void desvincular(Long atletaId, Long vinculoId) {
        Vinculo vinculo = vinculos.findByIdAndAtletaId(vinculoId, atletaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vínculo no encontrado."));
        vinculos.delete(vinculo);
    }

    @Transactional(readOnly = true)
    public List<UsuarioResponse> atletasDe(Long profesionalId) {
        return vinculos.findByProfesionalIdOrderByCreadoEnDesc(profesionalId).stream()
                .map(v -> UsuarioResponse.de(v.getAtleta()))
                .toList();
    }

    /** 404 (no 403) si no hay vínculo, para no revelar qué ids de atleta existen. */
    @Transactional(readOnly = true)
    public void verificarAcceso(Long profesionalId, Long atletaId) {
        if (!vinculos.existsByAtletaIdAndProfesionalId(atletaId, profesionalId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Atleta no encontrado.");
        }
    }
}
