package com.pawsmatch.controller;

import com.pawsmatch.dto.PawsDtos.ReporteRequest;
import com.pawsmatch.dto.PawsDtos.UsuarioRequest;
import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.model.Usuario;
import com.pawsmatch.repository.UsuarioRepository;
import com.pawsmatch.service.AdminService;
import com.pawsmatch.service.SessionGuard;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;
    private final SessionGuard sessionGuard;
    private final UsuarioRepository usuarioRepository;

    public AdminController(
            AdminService adminService,
            SessionGuard sessionGuard,
            UsuarioRepository usuarioRepository
    ) {
        this.adminService = adminService;
        this.sessionGuard = sessionGuard;
        this.usuarioRepository = usuarioRepository;
    }

    @GetMapping("/usuarios")
    public List<Map<String, Object>> usuarios(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return adminService.usuarios();
    }

    @PostMapping("/usuarios")
    public Map<String, Object> crearUsuario(
            @Valid @RequestBody UsuarioRequest request,
            HttpSession session
    ) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return adminService.crearUsuario(request);
    }

    @GetMapping("/reportes")
    public List<Map<String, Object>> reportes(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return adminService.reportes();
    }

    @GetMapping("/actividad-reciente")
    public List<Map<String, Object>> actividadReciente(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return adminService.actividadReciente();
    }

    @GetMapping("/dashboard/metricas")
    public Map<String, Long> metricasDashboard(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return adminService.metricasDashboard();
    }

    @GetMapping("/supervision/recepcion")
    public Map<String, Object> supervisionRecepcion(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return adminService.supervisionRecepcion();
    }

    @GetMapping("/supervision/veterinaria")
    public Map<String, Object> supervisionVeterinaria(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador);
        return adminService.supervisionVeterinaria();
    }

    @GetMapping("/reportes/datos/{tipo}")
    public Map<String, Object> datosReporte(@PathVariable String tipo, HttpSession session) {
        Usuario administrador = sessionGuard.requireRole(session, RolUsuario.Administrador);
        return adminService.datosReporte(tipo, administrador);
    }

    @PostMapping("/reportes")
    public Map<String, Object> crearReporte(
            @Valid @RequestBody ReporteRequest request,
            HttpSession session
    ) {
        Usuario administrador = sessionGuard.requireRole(session, RolUsuario.Administrador);
        return adminService.crearReporte(administrador, request);
    }

    @GetMapping("/veterinarios")
    public List<Map<String, Object>> veterinarios(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Administrador, RolUsuario.Recepcionista);
        return usuarioRepository.findByRolOrderByNombreAsc(RolUsuario.Veterinario)
                .stream()
                .map(usuario -> Map.<String, Object>of(
                        "idUsuario", usuario.getIdUsuario(),
                        "nombre", usuario.getNombre(),
                        "correo", usuario.getCorreo()
                ))
                .toList();
    }
}
