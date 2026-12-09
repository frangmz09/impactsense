package com.impactsense.api.vinculo;

import com.impactsense.api.dominio.Rol;
import com.impactsense.api.sesion.SesionService;
import com.impactsense.api.usuario.Usuario;
import com.impactsense.api.usuario.UsuarioRepository;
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
    private final SesionService sesiones;
    private final Clock reloj;

    public VinculoService(VinculoRepository vinculos, UsuarioRepository usuarios, SesionService sesiones, Clock reloj) {
        this.vinculos = vinculos;
        this.usuarios = usuarios;
        this.sesiones = sesiones;
        this.reloj = reloj;
    }

    /** Vincula por código de invitación (si viene) o por email del profesional. */
    @Transactional
    public VinculoResponse vincular(Long atletaId, NuevoVinculoRequest req) {
        String codigo = CodigoInvitacion.normalizar(req.codigo());
        if (codigo != null) {
            Usuario profesional = usuarios.findByCodigoInvitacion(codigo)
                    .filter(u -> u.getRol() == Rol.PROFESIONAL)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Ese código no corresponde a ningún profesional. Revisalo o pedile uno nuevo."));
            return crear(atletaId, profesional);
        }
        if (req.emailProfesional() == null || req.emailProfesional().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Ingresá el código de tu profesional o su email.");
        }
        return vincular(atletaId, req.emailProfesional());
    }

    @Transactional
    public VinculoResponse vincular(Long atletaId, String emailProfesional) {
        Usuario profesional = usuarios.findByEmail(emailProfesional.trim().toLowerCase(Locale.ROOT))
                .filter(u -> u.getRol() == Rol.PROFESIONAL)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No hay un profesional registrado con ese email."));
        return crear(atletaId, profesional);
    }

    private VinculoResponse crear(Long atletaId, Usuario profesional) {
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

    /** Atletas del profesional, cada uno con cuántas sesiones le faltan revisar. */
    @Transactional(readOnly = true)
    public List<AtletaResponse> atletasDe(Long profesionalId) {
        return vinculos.findByProfesionalIdOrderByCreadoEnDesc(profesionalId).stream()
                .map(v -> AtletaResponse.de(v.getAtleta(),
                        sesiones.contarSinRevisar(v.getAtleta().getId(), profesionalId)))
                .toList();
    }

    // ---------- código de invitación del profesional ----------

    /** El código actual del profesional; si todavía no tiene, se le crea uno. */
    @Transactional
    public CodigoResponse codigoDe(Long profesionalId) {
        Usuario profesional = profesional(profesionalId);
        if (profesional.getCodigoInvitacion() == null) {
            profesional.setCodigoInvitacion(codigoLibre());
        }
        return new CodigoResponse(CodigoInvitacion.formatear(profesional.getCodigoInvitacion()));
    }

    /** Reemplaza el código (por ejemplo si se difundió de más). Los vínculos ya hechos no cambian. */
    @Transactional
    public CodigoResponse nuevoCodigo(Long profesionalId) {
        Usuario profesional = profesional(profesionalId);
        profesional.setCodigoInvitacion(codigoLibre());
        return new CodigoResponse(CodigoInvitacion.formatear(profesional.getCodigoInvitacion()));
    }

    private String codigoLibre() {
        // 31^6 ≈ 887 millones de combinaciones: chocar es improbable, pero se verifica igual.
        for (int intento = 0; intento < 20; intento++) {
            String codigo = CodigoInvitacion.generar();
            if (!usuarios.existsByCodigoInvitacion(codigo)) {
                return codigo;
            }
        }
        throw new IllegalStateException("No se pudo generar un código de invitación libre.");
    }

    private Usuario profesional(Long profesionalId) {
        return usuarios.findById(profesionalId)
                .filter(u -> u.getRol() == Rol.PROFESIONAL)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo para profesionales."));
    }

    // ---------- indicación del profesional para un atleta ----------

    @Transactional(readOnly = true)
    public IndicacionResponse indicacion(Long profesionalId, Long atletaId) {
        return IndicacionResponse.de(vinculo(profesionalId, atletaId));
    }

    @Transactional
    public IndicacionResponse actualizarIndicacion(Long profesionalId, Long atletaId, IndicacionRequest req) {
        Vinculo vinculo = vinculo(profesionalId, atletaId);
        String nota = req.nota() == null || req.nota().isBlank() ? null : req.nota().trim();
        vinculo.actualizarIndicacion(nota, req.limitePtaG(), Instant.now(reloj));
        return IndicacionResponse.de(vinculo);
    }

    private Vinculo vinculo(Long profesionalId, Long atletaId) {
        return vinculos.findByAtletaIdAndProfesionalId(atletaId, profesionalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Atleta no encontrado."));
    }

    /** 404 (no 403) si no hay vínculo, para no revelar qué ids de atleta existen. */
    @Transactional(readOnly = true)
    public void verificarAcceso(Long profesionalId, Long atletaId) {
        if (!vinculos.existsByAtletaIdAndProfesionalId(atletaId, profesionalId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Atleta no encontrado.");
        }
    }
}
