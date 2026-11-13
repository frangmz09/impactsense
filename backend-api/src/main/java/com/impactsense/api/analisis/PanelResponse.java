package com.impactsense.api.analisis;

import com.impactsense.api.dominio.ComparacionSemanal;
import com.impactsense.api.dominio.Consejo;
import java.util.List;

/** Todo lo que necesita la pantalla de resumen de la app o del portal, en una sola llamada. */
public record PanelResponse(ComparacionSemanal comparacion, List<Consejo> consejos, String aviso) {
}
