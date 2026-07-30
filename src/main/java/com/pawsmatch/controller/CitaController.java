package com.pawsmatch.controller;

import com.pawsmatch.dto.PawsDtos.ActualizarCitaRequest;
import com.pawsmatch.dto.PawsDtos.CitaClienteRequest;
import com.pawsmatch.dto.PawsDtos.CitaExpressRequest;
import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.model.Usuario;
import com.pawsmatch.service.CitaService;
import com.pawsmatch.service.SessionGuard;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/citas")
public class CitaController {

    private final CitaService citaService;
    private final SessionGuard sessionGuard;

    public CitaController(CitaService citaService, SessionGuard sessionGuard) {
        this.citaService = citaService;
        this.sessionGuard = sessionGuard;
    }

    @PostMapping("/express")
    public Map<String, Object> express(@Valid @RequestBody CitaExpressRequest request) {
        return citaService.crearExpress(request);
    }

    @GetMapping("/estado/folio/{folio}")
    public Map<String, Object> estadoPorFolio(@PathVariable String folio) {
        return citaService.consultarEstadoPorFolio(folio);
    }

    @GetMapping
    public List<Map<String, Object>> todas(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador, RolUsuario.Recepcionista);
        return citaService.listarTodas();
    }

    @PutMapping("/{idCita}")
    public Map<String, Object> actualizar(
            @PathVariable Integer idCita,
            @Valid @RequestBody ActualizarCitaRequest request,
            HttpSession session
    ) {
        Usuario recepcionista = sessionGuard.requireRole(
                session, RolUsuario.Administrador, RolUsuario.Recepcionista
        );
        return citaService.actualizar(idCita, request, recepcionista);
    }

    @GetMapping("/cliente")
    public List<Map<String, Object>> cliente(HttpSession session) {
        Usuario cliente = sessionGuard.requireRole(session, RolUsuario.Cliente);
        return citaService.listarCliente(cliente.getIdUsuario());
    }

    @PostMapping("/cliente")
    public Map<String, Object> crearCliente(
            @Valid @RequestBody CitaClienteRequest request,
            HttpSession session
    ) {
        Usuario cliente = sessionGuard.requireRole(session, RolUsuario.Cliente);
        return citaService.crearCliente(cliente, request);
    }

    @GetMapping("/veterinario")
    public List<Map<String, Object>> veterinario(HttpSession session) {
        Usuario veterinario = sessionGuard.requireRole(session, RolUsuario.Veterinario);
        return citaService.listarVeterinario(veterinario.getIdUsuario());
    }
}
