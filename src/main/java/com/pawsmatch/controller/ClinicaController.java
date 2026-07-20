package com.pawsmatch.controller;

import com.pawsmatch.dto.PawsDtos.ExpedienteRequest;
import com.pawsmatch.dto.PawsDtos.MascotaRequest;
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

    @GetMapping("/expedientes/mascota/{idMascota}")
    public Map<String, Object> expediente(@PathVariable Integer idMascota, HttpSession session) {
        sessionGuard.requireRole(
                session,
                RolUsuario.Administrador,
                RolUsuario.Recepcionista,
                RolUsuario.Veterinario,
                RolUsuario.Cliente
        );
        return clinicaService.expedientePorMascota(idMascota);
    }

    @PutMapping("/expedientes/mascota/{idMascota}")
    public Map<String, Object> actualizarExpediente(
            @PathVariable Integer idMascota,
            @RequestBody ExpedienteRequest request,
            HttpSession session
    ) {
        sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.actualizarExpediente(idMascota, request);
    }

    @PostMapping("/expedientes/{idExpediente}/vacunas")
    public Map<String, Object> agregarVacuna(
            @PathVariable Integer idExpediente,
            @Valid @RequestBody VacunaRequest request,
            HttpSession session
    ) {
        sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return clinicaService.agregarVacuna(idExpediente, request);
    }
}
