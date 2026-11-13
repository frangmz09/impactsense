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
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SesionService {

    private final SesionRepository sesiones;
    private final UsuarioRepository usuarios;
    private final Clock reloj;

    public SesionService(SesionRepository sesiones, UsuarioRepository usuarios, Clock reloj) {
        this.sesiones = sesiones;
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
        for (LadoRequest lado : req.lados()) {
            MetricasCalculadas metricas;
            try {
                metricas = CalculadoraMetricas.calcular(lado.muestras(), req.umbralG());
            } catch (IllegalArgumentException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
            }
            porLado.put(lado.lado(), metricas);
            sesion.agregarMetrica(new MetricaLado(sesion, lado.lado(), metricas, lado.muestras()));
        }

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
        sesiones.delete(buscar(usuarioId, sesionId));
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
