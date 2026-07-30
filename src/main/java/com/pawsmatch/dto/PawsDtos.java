package com.pawsmatch.dto;

import com.pawsmatch.model.RolUsuario;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalTime;

public final class PawsDtos {

    private PawsDtos() {
    }

    public record CitaExpressRequest(
            @NotBlank @Size(max = 100) String propietario,
            @NotBlank @Size(max = 20) String telefono,
            @NotBlank @Size(max = 100) String mascota,
            @NotBlank @Size(max = 50) String especie,
            @Size(max = 50) String raza,
            @PositiveOrZero Integer edad,
            @NotNull LocalDate fecha,
            @NotNull LocalTime hora,
            @NotBlank @Size(max = 255) String motivo
    ) {
    }

    public record MascotaRequest(
            @NotBlank String nombre,
            @NotBlank String especie,
            String raza,
            @PositiveOrZero Integer edad
    ) {
    }

    public record RecepcionRegistrarPacienteRequest(
            @NotBlank String nombreDueno,
            @NotBlank String telefono,
            @Email @NotBlank String correo,
            @NotBlank String nombreMascota,
            @NotBlank String especie,
            String raza,
            @PositiveOrZero Integer edad,
            String observaciones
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
            Integer idVeterinario,
            @FutureOrPresent LocalDate fecha,
            LocalTime hora,
            @Size(max = 500) String comentario
    ) {
    }

    public record ConfirmarCitaRequest(
            Integer idVeterinarioAsignado,
            @Size(max = 500) String comentarioRecepcion
    ) {
    }

    public record ProgramarCitaRequest(
            @NotNull Integer idVeterinario,
            @NotNull @FutureOrPresent LocalDate fecha,
            @NotNull LocalTime hora,
            @NotBlank @Size(max = 500) String comentarioRecepcion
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
            @NotBlank @Size(min = 6) String password,
            @NotNull RolUsuario rol
    ) {
    }

    public record ReporteRequest(
            @NotBlank String tipo
    ) {
    }
}
