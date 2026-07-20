package com.pawsmatch.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record LoginRequest(
            @Email @NotBlank String correo,
            @NotBlank String password
    ) {
    }

    public record LoginResponse(
            boolean ok,
            Integer idUsuario,
            String nombre,
            String correo,
            String rol,
            String redirect
    ) {
    }
}
