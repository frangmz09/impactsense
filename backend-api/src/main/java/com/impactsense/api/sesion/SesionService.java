package com.impactsense.api.sesion;

import static com.impactsense.api.dominio.UmbralesBiomecanicos.INTERVALO_MUESTREO_MS;

import com.impactsense.api.comun.PaginaResponse;
import com.impactsense.api.dominio.CalculadoraMetricas;
import com.impactsense.api.dominio.Lado;
import com.impactsense.api.dominio.MetricasCalculadas;
import com.impactsense.api.dominio.Modo;
import com.impactsense.api.usuario.Usuario;
import com.impactsense.api.usuario.UsuarioRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SesionService {

    private final SesionRepository sesiones;
    private final SesionRevisadaRepository revisadas;
    private final UsuarioRepository usuarios;
    private final Clock reloj;

    public SesionService(SesionRepository sesiones, SesionRevisadaRepository revisadas, UsuarioRepository usuarios,
                         Clock reloj) {
        this.sesiones = sesiones;
        this.revisadas = revisadas;
        this.usuarios = usuarios;
        this.reloj = reloj;
    }

    @Transactional
    public SesionResponse registrar(Long usuarioId, NuevaSesionRequest req) {
        validarLados(req);
        Usuario usuario = usuarios.findById(usuarioId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario inexistente."));

        String etiqueta = req.etiqueta() == null || req.etiqueta().isBlank() ? null : req.etiqueta().trim();
        Sesion sesion = new Sesion(usuario, req.inicio(), req.duracionSegundos(), req.modo(), req.umbralG(),
                etiqueta, Instant.now(reloj));

        Map<Lado, MetricasCalculadas> porLado = new EnumMap<>(Lado.class);
        Map<Lado, Double> contactos = new EnumMap<>(Lado.class);
        for (LadoRequest lado : req.lados()) {
            MetricasCalculadas metricas;
            try {
                metricas = CalculadoraMetricas.calcular(lado.muestras(), req.umbralG());
            } catch (IllegalArgumentException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
            }
            porLado.put(lado.lado(), metricas);
            // Los tiempos solo sirven si hay uno por zancada; si no, la sesión se guarda igual, sin cadencia.
            List<Long> tiempos = lado.tiemposMs() != null && lado.tiemposMs().size() == lado.muestras().size()
                    ? lado.tiemposMs()
                    : null;
            Double contactosPorMinuto = CalculadoraMetricas.contactosPorMinuto(tiempos);
            if (contactosPorMinuto != null) {
                contactos.put(lado.lado(), contactosPorMinuto);
            }
            sesion.agregarMetrica(new MetricaLado(sesion, lado.lado(), metricas, lado.muestras(), tiempos,
                    contactosPorMinuto));
        }
        sesion.setCadenciaPpm(CalculadoraMetricas.cadenciaPpm(contactos.get(Lado.IZQ), contactos.get(Lado.DER)));
        sesion.setPlanSesion(req.planSesion());

        if (req.modo() == Modo.BILATERAL) {
            sesion.setIndiceSimetriaPct(CalculadoraMetricas.indiceSimetriaPct(
                    porLado.get(Lado.IZQ).ptaPromedio(), porLado.get(Lado.DER).ptaPromedio()));
        }

        return SesionResponse.de(sesiones.save(sesion));
    }

    @Transactional(readOnly = true)
    public PaginaResponse<SesionResponse> listar(Long usuarioId, Pageable pageable) {
        return PaginaResponse.de(sesiones.findByUsuarioIdOrderByInicioDesc(usuarioId, pageable).map(SesionResponse::de));
    }

    @Transactional(readOnly = true)
    public SesionResponse obtener(Long usuarioId, Long sesionId) {
        return SesionResponse.de(buscar(usuarioId, sesionId));
    }

    @Transactional
    public void eliminar(Long usuarioId, Long sesionId) {
        Sesion sesion = buscar(usuarioId, sesionId);
        revisadas.borrarDeSesion(sesion.getId());
        sesiones.delete(sesion);
    }

    // ---------- revisión por parte del profesional (el acceso al atleta se verifica antes) ----------

    /** Como listar(), pero cada sesión dice si ese profesional ya la revisó. */
    @Transactional(readOnly = true)
    public PaginaResponse<SesionResponse> listarParaProfesional(Long atletaId, Long profesionalId, Pageable pageable) {
        PaginaResponse<SesionResponse> pagina = listar(atletaId, pageable);
        List<Long> ids = pagina.contenido().stream().map(SesionResponse::id).toList();
        Set<Long> vistas = ids.isEmpty() ? Set.of()
                : revisadas.findByProfesionalIdAndSesionIdIn(profesionalId, ids).stream()
                        .map(SesionRevisada::getSesionId)
                        .collect(Collectors.toSet());
        List<SesionResponse> contenido = pagina.contenido().stream()
                .map(s -> s.conRevisada(vistas.contains(s.id())))
                .toList();
        return new PaginaResponse<>(contenido, pagina.pagina(), pagina.tamanio(), pagina.totalElementos(),
                pagina.totalPaginas());
    }

    @Transactional
    public void marcarRevisada(Long atletaId, Long profesionalId, Long sesionId, boolean revisada) {
        buscar(atletaId, sesionId); // 404 si la sesión no es de ese atleta
        if (!revisada) {
            revisadas.borrar(profesionalId, sesionId);
        } else if (!revisadas.existsByProfesionalIdAndSesionId(profesionalId, sesionId)) {
            revisadas.save(new SesionRevisada(profesionalId, atletaId, sesionId, Instant.now(reloj)));
        }
    }

    /** Marca como revisadas todas las sesiones pendientes del atleta. Devuelve cuántas marcó. */
    @Transactional
    public int marcarTodasRevisadas(Long atletaId, Long profesionalId) {
        Instant ahora = Instant.now(reloj);
        List<SesionRevisada> nuevas = sesiones.idsSinRevisar(atletaId, profesionalId).stream()
                .map(id -> new SesionRevisada(profesionalId, atletaId, id, ahora))
                .toList();
        revisadas.saveAll(nuevas);
        return nuevas.size();
    }

    @Transactional(readOnly = true)
    public long contarSinRevisar(Long atletaId, Long profesionalId) {
        return sesiones.contarSinRevisar(atletaId, profesionalId);
    }

    /** Mismo formato que el CSV que exporta la app (más la columna Lado). */
    @Transactional(readOnly = true)
    public String csv(Long usuarioId, Long sesionId) {
        Sesion sesion = buscar(usuarioId, sesionId);
        StringBuilder sb = new StringBuilder();
        if (sesion.getIndiceSimetriaPct() != null) {
            sb.append(String.format(Locale.ROOT, "Indice de simetria (DER vs IZQ): %.1f%%\n", sesion.getIndiceSimetriaPct()));
        }
        sb.append("Lado,Muestra,PTA_Aceleracion_g,VILR_Instantaneo_g_ms\n");
        List<MetricaLado> metricas = sesion.getMetricas().stream()
                .sorted(Comparator.comparing(MetricaLado::getLado))
                .toList();
        for (MetricaLado metrica : metricas) {
            List<Double> valores = metrica.muestrasComoLista();
            for (int i = 0; i < valores.size(); i++) {
                double vilrInstantaneo = i == 0 ? 0.0 : (valores.get(i) - valores.get(i - 1)) / INTERVALO_MUESTREO_MS;
                sb.append(metrica.getLado()).append(',')
                        .append(i + 1).append(',')
                        .append(valores.get(i)).append(',')
                        .append(String.format(Locale.ROOT, "%.4f", vilrInstantaneo)).append('\n');
            }
        }
        return sb.toString();
    }

    private Sesion buscar(Long usuarioId, Long sesionId) {
        return sesiones.findByIdAndUsuarioId(sesionId, usuarioId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sesión no encontrada."));
    }

    private static void validarLados(NuevaSesionRequest req) {
        Set<Lado> lados = EnumSet.noneOf(Lado.class);
        for (LadoRequest lado : req.lados()) {
            if (!lados.add(lado.lado())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lado repetido: " + lado.lado());
            }
        }
        if (req.modo() == Modo.SINGLE && lados.size() != 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Una sesión SINGLE lleva exactamente un lado: la pierna en la que se usó el sensor.");
        }
        if (req.modo() == Modo.BILATERAL && lados.size() != 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Una sesión BILATERAL lleva los dos lados, IZQ y DER.");
        }
    }
}
