package com.pawsmatch.controller;

import com.pawsmatch.dto.PawsDtos.ExpedienteRequest;
import com.pawsmatch.dto.PawsDtos.MascotaRequest;
import com.pawsmatch.dto.PawsDtos.RecepcionRegistrarPacienteRequest;
import com.pawsmatch.dto.PawsDtos.VacunaRequest;
import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.model.Usuario;
import com.pawsmatch.service.ClinicaService;
import com.pawsmatch.service.SessionGuard;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ClinicaController {

    private final ClinicaService clinicaService;
    private final SessionGuard sessionGuard;

    public ClinicaController(ClinicaService clinicaService, SessionGuard sessionGuard) {
        this.clinicaService = clinicaService;
        this.sessionGuard = sessionGuard;
    }

    @GetMapping("/cliente/mascotas")
    public List<Map<String, Object>> mascotasCliente(HttpSession session) {
        Usuario cliente = sessionGuard.requireRole(session, RolUsuario.Cliente);
        return clinicaService.mascotasCliente(cliente.getIdUsuario());
    }

    @PostMapping("/cliente/mascotas")
    public Map<String, Object> crearMascota(
            @Valid @RequestBody MascotaRequest request,
            HttpSession session
    ) {
        Usuario cliente = sessionGuard.requireRole(session, RolUsuario.Cliente);
        return clinicaService.crearMascota(cliente, request);
    }

    @GetMapping("/cliente/mascotas/{idMascota}/expediente")
    public Map<String, Object> expedienteCliente(
            @PathVariable Integer idMascota,
            HttpSession session
    ) {
        Usuario cliente = sessionGuard.requireRole(session, RolUsuario.Cliente);
        return clinicaService.expedienteCliente(cliente.getIdUsuario(), idMascota);
    }

    @PostMapping("/recepcion/registrar-paciente")
    public Map<String, Object> registrarPacienteRecepcion(
            @Valid @RequestBody RecepcionRegistrarPacienteRequest request,
            HttpSession session
    ) {
        sessionGuard.requireRole(session, RolUsuario.Administrador, RolUsuario.Recepcionista);
        return clinicaService.registrarPacienteRecepcion(request);
    }

    @GetMapping("/veterinario/pacientes")
    public List<Map<String, Object>> pacientesVeterinario(HttpSession session) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.pacientesVeterinario(veterinario.getIdUsuario());
    }

    @GetMapping("/veterinario/pacientes/{idMascota}/expediente")
    public Map<String, Object> expedienteVeterinario(
            @PathVariable Integer idMascota, HttpSession session
    ) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.expedienteVeterinario(veterinario.getIdUsuario(), idMascota);
    }

    @PutMapping("/veterinario/pacientes/{idMascota}/expediente")
    public Map<String, Object> actualizarExpedienteVeterinario(
            @PathVariable Integer idMascota,
            @RequestBody ExpedienteRequest request,
            HttpSession session
    ) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.actualizarExpedienteVeterinario(
                veterinario.getIdUsuario(), idMascota, request
        );
    }

    @PostMapping("/veterinario/pacientes/{idMascota}/vacunas")
    public Map<String, Object> agregarVacunaVeterinario(
            @PathVariable Integer idMascota,
            @Valid @RequestBody VacunaRequest request,
            HttpSession session
    ) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.agregarVacunaVeterinario(
                veterinario.getIdUsuario(), idMascota, request
        );
    }

    @GetMapping("/admin/pacientes")
    public List<Map<String, Object>> pacientesAdministrador(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return clinicaService.pacientesVeterinario();
    }

    @GetMapping("/admin/expedientes/mascota/{idMascota}")
    public Map<String, Object> expedienteAdministrador(
            @PathVariable Integer idMascota,
            HttpSession session
    ) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return clinicaService.expedienteSoloLectura(idMascota);
    }

    @GetMapping("/veterinario/dashboard")
    public Map<String, Object> dashboardVeterinario(HttpSession session) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.dashboardVeterinario(veterinario.getIdUsuario());
    }

    @GetMapping("/veterinario/agenda/hoy")
    public List<Map<String, Object>> agendaVeterinarioHoy(HttpSession session) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.agendaVeterinarioHoy(veterinario.getIdUsuario());
    }

    @PutMapping("/veterinario/citas/{idCita}/iniciar-consulta")
    public Map<String, Object> iniciarConsulta(@PathVariable Integer idCita, HttpSession session) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.cambiarEstadoCita(
                idCita, veterinario.getIdUsuario(), "EN_ESPERA", "EN_CONSULTA"
        );
    }

    @PutMapping("/veterinario/citas/{idCita}/finalizar-consulta")
    public Map<String, Object> finalizarConsulta(@PathVariable Integer idCita, HttpSession session) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.cambiarEstadoCita(
                idCita, veterinario.getIdUsuario(), "EN_CONSULTA", "COMPLETADA"
        );
    }

    @GetMapping("/expedientes/mascota/{idMascota}")
    public Map<String, Object> expediente(@PathVariable Integer idMascota, HttpSession session) {
        Usuario usuario = sessionGuard.requireRole(
                session,
                RolUsuario.Administrador,
                RolUsuario.Recepcionista,
                RolUsuario.Veterinario,
                RolUsuario.Cliente
        );
        if (usuario.getRol() == RolUsuario.Cliente) {
            clinicaService.validarPropiedadCliente(usuario.getIdUsuario(), idMascota);
        }
        if (usuario.getRol() == RolUsuario.Veterinario) {
            return clinicaService.expedienteVeterinario(usuario.getIdUsuario(), idMascota);
        }
        return clinicaService.expedientePorMascota(idMascota);
    }

    @PutMapping("/expedientes/mascota/{idMascota}")
    public Map<String, Object> actualizarExpediente(
            @PathVariable Integer idMascota,
            @RequestBody ExpedienteRequest request,
            HttpSession session
    ) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.actualizarExpedienteVeterinario(
                veterinario.getIdUsuario(), idMascota, request
        );
    }

    @PostMapping("/expedientes/{idExpediente}/vacunas")
    public Map<String, Object> agregarVacuna(
            @PathVariable Integer idExpediente,
            @Valid @RequestBody VacunaRequest request,
            HttpSession session
    ) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.agregarVacunaVeterinarioPorExpediente(
                veterinario.getIdUsuario(), idExpediente, request
        );
    }
}
