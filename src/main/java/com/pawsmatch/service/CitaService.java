package com.pawsmatch.service;

import com.pawsmatch.dto.PawsDtos.ActualizarCitaRequest;
import com.pawsmatch.dto.PawsDtos.CitaClienteRequest;
import com.pawsmatch.dto.PawsDtos.CitaExpressRequest;
import com.pawsmatch.model.Cita;
import com.pawsmatch.model.Invitado;
import com.pawsmatch.model.Mascota;
import com.pawsmatch.model.RolUsuario;
import com.pawsmatch.model.Usuario;
import com.pawsmatch.repository.CitaRepository;
import com.pawsmatch.repository.InvitadoRepository;
import com.pawsmatch.repository.MascotaRepository;
import com.pawsmatch.repository.UsuarioRepository;

import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class CitaService {

    private static final List<String> ESTADOS = List.of(
            "Pendiente", "Confirmada", "Rechazada", "Reagendada", "Cancelada", "Completada"
    );

    private final InvitadoRepository invitadoRepository;
    private final MascotaRepository mascotaRepository;
    private final CitaRepository citaRepository;
    private final UsuarioRepository usuarioRepository;

    public CitaService(
            InvitadoRepository invitadoRepository,
            MascotaRepository mascotaRepository,
            CitaRepository citaRepository,
            UsuarioRepository usuarioRepository
    ) {
        this.invitadoRepository = invitadoRepository;
        this.mascotaRepository = mascotaRepository;
        this.citaRepository = citaRepository;
        this.usuarioRepository = usuarioRepository;
    }

    @Transactional
    public Map<String, Object> crearExpress(CitaExpressRequest request) {
        Invitado invitado = new Invitado();
        invitado.setNombre(request.propietario().trim());
        invitado.setTelefono(request.telefono().trim());
        invitado = invitadoRepository.save(invitado);

        Mascota mascota = new Mascota();
        mascota.setNombre(request.mascota().trim());
        mascota.setEspecie(request.especie().trim());
        mascota.setRaza(request.raza());
        mascota.setEdad(request.edad());
        mascota.setInvitado(invitado);
        mascota = mascotaRepository.save(mascota);

        Cita cita = new Cita();
        cita.setFecha(request.fecha());
        cita.setHora(request.hora());
        cita.setMotivo(request.motivo().trim());
        cita.setEstado("Pendiente");
        cita.setMascota(mascota);
        cita.setInvitado(invitado);
        cita = citaRepository.save(cita);

        return Map.of(
                "ok", true,
                "message", "Solicitud registrada correctamente.",
                "folio", cita.getIdCita(),
                "estado", cita.getEstado()
        );
    }

    @Transactional
    public Map<String, Object> crearCliente(Usuario cliente, CitaClienteRequest request) {
        Mascota mascota = mascotaRepository.findById(request.idMascota())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mascota no encontrada."));

        if (mascota.getUsuario() == null || !mascota.getUsuario().getIdUsuario().equals(cliente.getIdUsuario())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "La mascota no pertenece al cliente.");
        }

        Cita cita = new Cita();
        cita.setFecha(request.fecha());
        cita.setHora(request.hora());
        cita.setMotivo(request.motivo().trim());
        cita.setEstado("Pendiente");
        cita.setMascota(mascota);
        cita = citaRepository.save(cita);

        return toDto(cita);
    }

    @Transactional
    public Map<String, Object> actualizar(Integer idCita, ActualizarCitaRequest request, Usuario recepcionista) {
        if (!ESTADOS.contains(request.estado())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado de cita no válido.");
        }

        Cita cita = citaRepository.findById(idCita)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada."));

        cita.setEstado(request.estado());
        cita.setRecepcionista(recepcionista);

        if (request.idVeterinario() != null) {
            Usuario veterinario = usuarioRepository.findById(request.idVeterinario())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Veterinario no encontrado."));

            if (veterinario.getRol() != RolUsuario.Veterinario) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El usuario seleccionado no es veterinario.");
            }

            cita.setVeterinario(veterinario);
        }

        return toDto(citaRepository.save(cita));
    }

    public List<Map<String, Object>> listarTodas() {
        return citaRepository.findAllByOrderByFechaAscHoraAsc().stream().map(this::toDto).toList();
    }

    public List<Map<String, Object>> listarCliente(Integer idUsuario) {
        return citaRepository.findByMascota_Usuario_IdUsuarioOrderByFechaDescHoraDesc(idUsuario)
                .stream().map(this::toDto).toList();
    }

    public List<Map<String, Object>> listarVeterinario(Integer idUsuario) {
        return citaRepository.findByVeterinario_IdUsuarioOrderByFechaAscHoraAsc(idUsuario)
                .stream().map(this::toDto).toList();
    }

    public Map<String, Object> toDto(Cita cita) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("idCita", cita.getIdCita());
        dto.put("fecha", cita.getFecha());
        dto.put("hora", cita.getHora());
        dto.put("motivo", cita.getMotivo());
        dto.put("estado", cita.getEstado());
        dto.put("mascota", cita.getMascota().getNombre());
        dto.put("idMascota", cita.getMascota().getIdMascota());
        dto.put("especie", cita.getMascota().getEspecie());
        dto.put("propietario", cita.getMascota().getUsuario() != null
                ? cita.getMascota().getUsuario().getNombre()
                : cita.getInvitado() != null ? cita.getInvitado().getNombre() : "Sin propietario");
        dto.put("recepcionista", cita.getRecepcionista() != null ? cita.getRecepcionista().getNombre() : null);
        dto.put("veterinario", cita.getVeterinario() != null ? cita.getVeterinario().getNombre() : null);
        dto.put("idVeterinario", cita.getVeterinario() != null ? cita.getVeterinario().getIdUsuario() : null);
        return dto;
    }
}

