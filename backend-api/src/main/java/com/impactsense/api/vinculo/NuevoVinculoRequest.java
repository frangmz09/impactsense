package com.impactsense.api.vinculo;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

/** El atleta indica el profesional por su email o por su código de invitación (uno de los dos). */
public record NuevoVinculoRequest(@Email @Size(max = 254) String emailProfesional, @Size(max = 20) String codigo) {
}
