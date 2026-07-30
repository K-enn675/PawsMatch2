package com.pawsmatch.controller;

import com.pawsmatch.dto.PawsDtos.ActualizarCitaRequest;
import com.pawsmatch.dto.PawsDtos.ConfirmarCitaRequest;
import com.pawsmatch.dto.PawsDtos.ProgramarCitaRequest;
import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.model.Usuario;
import com.pawsmatch.repository.UsuarioRepository;
import com.pawsmatch.service.CitaService;
import com.pawsmatch.service.SessionGuard;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.RequestParam;

@RestController
@RequestMapping("/api/recepcion")
public class RecepcionController {

    private final UsuarioRepository usuarioRepository;
    private final CitaService citaService;
    private final SessionGuard sessionGuard;

    public RecepcionController(
            UsuarioRepository usuarioRepository,
            CitaService citaService,
            SessionGuard sessionGuard
    ) {
        this.usuarioRepository = usuarioRepository;
        this.citaService = citaService;
        this.sessionGuard = sessionGuard;
    }

    @GetMapping("/veterinarios")
    public List<Map<String, Object>> veterinarios(HttpSession session) {
        sessionGuard.requireRole(session, RolUsuario.Recepcionista, RolUsuario.Administrador);
        return usuarioRepository.findByRolOrderByNombreAsc(RolUsuario.Veterinario).stream()
                .map(usuario -> Map.<String, Object>of(
                        "idUsuario", usuario.getIdUsuario(),
                        "nombre", usuario.getNombre(),
                        "correo", usuario.getCorreo(),
                        "rol", usuario.getRol().name()
                ))
                .toList();
    }

    @PutMapping("/citas/{idCita}/confirmar")
    public Map<String, Object> confirmar(
            @PathVariable Integer idCita,
            @Valid @RequestBody ConfirmarCitaRequest request,
            HttpSession session
    ) {
        Usuario recepcionista = sessionGuard.requireRole(
                session,
                RolUsuario.Recepcionista,
                RolUsuario.Administrador
        );
        return citaService.actualizar(
                idCita,
                new ActualizarCitaRequest(
                        "Confirmada",
                        request.idVeterinarioAsignado(),
                        null,
                        null,
                        request.comentarioRecepcion()
                ),
                recepcionista
        );
    }

    @GetMapping("/agenda")
    public List<Map<String, Object>> agenda(
            @RequestParam LocalDate fecha, HttpSession session
    ) {
        sessionGuard.requireRole(session, RolUsuario.Recepcionista, RolUsuario.Administrador);
        return citaService.agendaRecepcion(fecha);
    }

    @PutMapping("/citas/{idCita}/programar")
    public Map<String, Object> programar(
            @PathVariable Integer idCita,
            @Valid @RequestBody ProgramarCitaRequest request,
            HttpSession session
    ) {
        Usuario recepcionista = sessionGuard.requireRole(
                session, RolUsuario.Recepcionista, RolUsuario.Administrador
        );
        return citaService.programar(idCita, request.idVeterinario(), request.fecha(),
                request.hora(), request.comentarioRecepcion(), recepcionista);
    }

    @PutMapping("/citas/{idCita}/marcar-llegada")
    public Map<String, Object> marcarLlegada(
            @PathVariable Integer idCita, HttpSession session
    ) {
        Usuario recepcionista = sessionGuard.requireRole(
                session, RolUsuario.Recepcionista, RolUsuario.Administrador
        );
        return citaService.marcarLlegada(idCita, recepcionista);
    }
}
