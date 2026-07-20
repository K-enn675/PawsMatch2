package com.pawsmatch.dto;

import com.pawsmatch.model.RolUsuario;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalTime;

public final class PawsDtos {

    private PawsDtos() {
    }

    public record CitaExpressRequest(
            @NotBlank String propietario,
            @NotBlank String telefono,
            @NotBlank String mascota,
            @NotBlank String especie,
            String raza,
            @PositiveOrZero Integer edad,
            @NotNull LocalDate fecha,
            @NotNull LocalTime hora,
            @NotBlank String motivo
    ) {
    }

    public record MascotaRequest(
            @NotBlank String nombre,
            @NotBlank String especie,
            String raza,
            @PositiveOrZero Integer edad
    ) {
    }

    public record CitaClienteRequest(
            @NotNull Integer idMascota,
            @NotNull LocalDate fecha,
            @NotNull LocalTime hora,
            @NotBlank String motivo
    ) {
    }

    public record ActualizarCitaRequest(
            @NotBlank String estado,
            Integer idVeterinario
    ) {
    }

    public record ExpedienteRequest(
            String historial,
            String diagnostico,
            String tratamiento
    ) {
    }

    public record VacunaRequest(
            @NotBlank String nombre,
            @NotNull LocalDate fechaAplicacion,
            LocalDate proximaAplicacion
    ) {
    }

    public record UsuarioRequest(
            @NotBlank String nombre,
            @Email @NotBlank String correo,
            @NotBlank String password,
            @NotNull RolUsuario rol
    ) {
    }

    public record ReporteRequest(
            @NotBlank String tipo
    ) {
    }
}
