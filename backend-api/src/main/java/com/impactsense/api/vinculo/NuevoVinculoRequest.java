package com.impactsense.api.vinculo;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record NuevoVinculoRequest(@NotBlank @Email String emailProfesional) {
}
