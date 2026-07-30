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
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.Year;

@Service
public class CitaService {

    private static final List<String> ESTADOS = List.of(
            "Pendiente", "Confirmada", "PROGRAMADA", "EN_ESPERA", "EN_CONSULTA",
            "COMPLETADA", "Rechazada", "Reagendada", "Cancelada", "Completada"
    );
    private static final List<String> ESTADOS_ACTIVOS = List.of(
            "Confirmada", "PROGRAMADA", "EN_ESPERA", "EN_CONSULTA"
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
        cita = guardarConFolio(cita);

        return Map.of(
                "ok", true,
                "message", "¡Cita enviada correctamente!",
                "folio", cita.getFolio(),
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
        cita = guardarConFolio(cita);

        Map<String, Object> respuesta = new LinkedHashMap<>(toDtoPublico(cita));
        respuesta.put("ok", true);
        respuesta.put("message", "Cita solicitada correctamente.");
        return respuesta;
    }

    @Transactional
    public Map<String, Object> actualizar(Integer idCita, ActualizarCitaRequest request, Usuario recepcionista) {
        if (!ESTADOS.contains(request.estado())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado de cita no válido.");
        }

        Cita cita = citaRepository.findById(idCita)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada."));

        if ("Confirmada".equals(request.estado()) && !"Pendiente".equalsIgnoreCase(cita.getEstado())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Solo se pueden confirmar citas pendientes."
            );
        }

        if ("Confirmada".equals(request.estado()) && request.idVeterinario() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Selecciona un veterinario para confirmar la cita."
            );
        }

        cita.setEstado(request.estado());
        cita.setRecepcionista(recepcionista);

        if ("Confirmada".equals(request.estado()) || "Cancelada".equals(request.estado())
                || "Rechazada".equals(request.estado())) {
            if (request.comentario() == null || request.comentario().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escribe un comentario antes de continuar.");
            }
            cita.setComentarioRecepcion(request.comentario().trim());
        }

        if ("Reagendada".equals(request.estado())) {
            if (request.fecha() == null || request.hora() == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Indica la nueva fecha y hora."
                );
            }

            cita.setFecha(request.fecha());
            cita.setHora(request.hora());

            if (request.comentario() != null && !request.comentario().isBlank()) {
                cita.setMotivo(agregarComentarioReagenda(
                        cita.getMotivo(),
                        request.comentario().trim()
                ));
            }
        }

        if (request.idVeterinario() != null) {
            Usuario veterinario = usuarioRepository.findById(request.idVeterinario())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "El usuario seleccionado no es un veterinario válido."
                    ));

            if (veterinario.getRol() != RolUsuario.Veterinario) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "El usuario seleccionado no es un veterinario válido."
                );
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
                .stream().map(this::toDtoPublico).toList();
    }

    public List<Map<String, Object>> listarVeterinario(Integer idUsuario) {
        return citaRepository.findByVeterinario_IdUsuarioOrderByFechaAscHoraAsc(idUsuario)
                .stream().map(this::toDto).toList();
    }

    public List<Map<String, Object>> agendaRecepcion(LocalDate fecha) {
        return usuarioRepository.findByRolOrderByNombreAsc(RolUsuario.Veterinario).stream()
                .map(veterinario -> {
                    Map<String, Object> agenda = new LinkedHashMap<>();
                    agenda.put("idVeterinario", veterinario.getIdUsuario());
                    agenda.put("veterinario", veterinario.getNombre());
                    agenda.put("citas", citaRepository
                            .findByVeterinario_IdUsuarioAndFechaOrderByHoraAsc(
                                    veterinario.getIdUsuario(), fecha
                            ).stream().map(this::toDto).toList());
                    return agenda;
                }).toList();
    }

    public List<Map<String, Object>> agendaVeterinarioHoy(Integer idVeterinario) {
        return citaRepository.findByVeterinario_IdUsuarioAndFechaOrderByHoraAsc(
                idVeterinario, LocalDate.now()
        ).stream().map(this::toDto).toList();
    }

    @Transactional
    public Map<String, Object> programar(
            Integer idCita, Integer idVeterinario, LocalDate fecha, LocalTime hora,
            String comentario, Usuario recepcionista
    ) {
        Cita cita = citaRepository.findById(idCita)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada."));
        if (!"Pendiente".equalsIgnoreCase(cita.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Solo se pueden programar citas pendientes.");
        }
        Usuario veterinario = veterinarioValido(idVeterinario);
        if (citaRepository.existsByVeterinario_IdUsuarioAndFechaAndHoraAndEstadoIn(
                idVeterinario, fecha, hora, ESTADOS_ACTIVOS)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El horario seleccionado ya está ocupado para este veterinario.");
        }
        cita.setVeterinario(veterinario);
        cita.setRecepcionista(recepcionista);
        cita.setFecha(fecha);
        cita.setHora(hora);
        cita.setEstado("Confirmada");
        cita.setComentarioRecepcion(comentario.trim());
        return toDto(citaRepository.save(cita));
    }

    @Transactional
    public Map<String, Object> marcarLlegada(Integer idCita, Usuario recepcionista) {
        Cita cita = citaRepository.findById(idCita)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada."));
        if (!("Confirmada".equalsIgnoreCase(cita.getEstado())
                || "PROGRAMADA".equalsIgnoreCase(cita.getEstado()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Solo una cita programada puede marcarse en espera.");
        }
        cita.setEstado("EN_ESPERA");
        cita.setRecepcionista(recepcionista);
        return toDto(citaRepository.save(cita));
    }

    @Transactional
    public Map<String, Object> transicionVeterinario(
            Integer idCita, Integer idVeterinario, String esperado, String nuevo
    ) {
        Cita cita = citaRepository.findById(idCita)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cita no encontrada."));
        if (cita.getVeterinario() == null
                || !idVeterinario.equals(cita.getVeterinario().getIdUsuario())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes modificar una cita asignada a otro veterinario.");
        }
        if (!esperado.equalsIgnoreCase(cita.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La transición de estado no es válida.");
        }
        cita.setEstado(nuevo);
        return toDto(citaRepository.save(cita));
    }

    private Usuario veterinarioValido(Integer idVeterinario) {
        Usuario veterinario = usuarioRepository.findById(idVeterinario)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "El usuario seleccionado no es un veterinario válido."));
        if (veterinario.getRol() != RolUsuario.Veterinario) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El usuario seleccionado no es un veterinario válido.");
        }
        return veterinario;
    }

    @Transactional
    public Map<String, Object> consultarEstadoPorFolio(String folio) {
        String folioNormalizado = folio == null ? "" : folio.trim().toUpperCase();
        if (folioNormalizado.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "No encontramos una cita con ese folio."
            );
        }

        Cita cita = citaRepository.findByFolioIgnoreCase(folioNormalizado)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "No encontramos una cita con ese folio."
                ));

        String motivo = cita.getMotivo() == null ? "" : cita.getMotivo();
        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("ok", true);
        respuesta.put("folio", cita.getFolio());
        respuesta.put("estado", cita.getEstado());
        respuesta.put("mascota", cita.getMascota().getNombre());
        respuesta.put("servicio", extraerServicio(motivo));
        respuesta.put("fecha", cita.getFecha());
        respuesta.put("hora", cita.getHora());
        respuesta.put("comentarioRecepcion", resolverComentarioRecepcion(cita));
        return respuesta;
    }

    public Map<String, Object> toDto(Cita cita) {
        String motivo = cita.getMotivo() == null ? "" : cita.getMotivo();
        String servicio = extraerServicio(motivo);
        String comentarios = extraerComentarios(motivo);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("idCita", cita.getIdCita());
        dto.put("folio", cita.getFolio());
        dto.put("fecha", cita.getFecha());
        dto.put("hora", cita.getHora());
        dto.put("motivo", motivo);
        dto.put("servicio", servicio);
        dto.put("comentarios", comentarios);
        dto.put("comentarioRecepcion", resolverComentarioRecepcion(cita));
        dto.put("estado", cita.getEstado());
        dto.put("mascota", cita.getMascota().getNombre());
        dto.put("idMascota", cita.getMascota().getIdMascota());
        dto.put("especie", cita.getMascota().getEspecie());
        dto.put("raza", cita.getMascota().getRaza());
        dto.put("propietario", cita.getMascota().getUsuario() != null
                ? cita.getMascota().getUsuario().getNombre()
                : cita.getInvitado() != null ? cita.getInvitado().getNombre() : "Sin propietario");
        dto.put("telefono", cita.getInvitado() != null ? cita.getInvitado().getTelefono() : null);
        dto.put("origen", cita.getInvitado() != null ? "Invitado" : "Cliente");
        dto.put("recepcionista", cita.getRecepcionista() != null ? cita.getRecepcionista().getNombre() : null);
        dto.put("veterinario", cita.getVeterinario() != null ? cita.getVeterinario().getNombre() : null);
        dto.put("idVeterinario", cita.getVeterinario() != null ? cita.getVeterinario().getIdUsuario() : null);
        return dto;
    }

    private Map<String, Object> toDtoPublico(Cita cita) {
        Map<String, Object> dto = new LinkedHashMap<>(toDto(cita));
        dto.remove("veterinario");
        dto.remove("idVeterinario");
        dto.remove("recepcionista");
        return dto;
    }

    private String extraerServicio(String motivo) {
        motivo = quitarComentarioRecepcion(motivo);
        String prefijo = "Servicio: ";
        String separador = " | Comentarios: ";

        if (!motivo.startsWith(prefijo)) {
            return motivo;
        }

        int inicioComentarios = motivo.indexOf(separador);
        return inicioComentarios >= 0
                ? motivo.substring(prefijo.length(), inicioComentarios)
                : motivo.substring(prefijo.length());
    }

    private String extraerComentarios(String motivo) {
        motivo = quitarComentarioRecepcion(motivo);
        String separador = " | Comentarios: ";
        int inicioComentarios = motivo.indexOf(separador);

        if (inicioComentarios >= 0) {
            return motivo.substring(inicioComentarios + separador.length());
        }

        String separadorReagenda = " | Reagenda: ";
        int inicioReagenda = motivo.indexOf(separadorReagenda);
        return inicioReagenda >= 0
                ? "Reagenda: " + motivo.substring(inicioReagenda + separadorReagenda.length())
                : "";
    }

    private String extraerComentarioRecepcion(String motivo) {
        if (motivo == null || motivo.isBlank()) {
            return "";
        }
        java.util.regex.Matcher coincidencia = java.util.regex.Pattern.compile(
                "(?i)(?:^|\\|)\\s*Recepci[oó]n:\\s*(.*)$"
        ).matcher(motivo);
        return coincidencia.find() ? coincidencia.group(1).trim() : "";
    }

    private String resolverComentarioRecepcion(Cita cita) {
        String comentario = cita.getComentarioRecepcion();
        return comentario != null && !comentario.isBlank()
                ? comentario.trim()
                : extraerComentarioRecepcion(cita.getMotivo());
    }

    private String quitarComentarioRecepcion(String motivo) {
        if (motivo == null) {
            return "";
        }
        return motivo.replaceFirst("(?i)\\s*\\|\\s*Recepci[oó]n:\\s*.*$", "");
    }

    private String agregarComentarioReagenda(String motivoActual, String comentario) {
        String base = motivoActual == null ? "" : motivoActual.trim();
        String separador = base.isBlank()
                ? ""
                : base.startsWith("Servicio: ") && !base.contains(" | Comentarios: ")
                ? " | Comentarios: "
                : " | ";
        String resultado = base + separador + "Reagenda: " + comentario;

        if (resultado.length() > 255) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "El comentario de reagenda es demasiado largo para esta cita."
            );
        }

        return resultado;
    }

    private Cita guardarConFolio(Cita cita) {
        Cita guardada = citaRepository.save(cita);
        String folio = generarFolio(guardada);
        if (citaRepository.existsByFolioIgnoreCase(folio)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "No fue posible generar un folio único para la cita."
            );
        }
        guardada.setFolio(folio);
        return citaRepository.save(guardada);
    }

    private String generarFolio(Cita cita) {
        return String.format(
                "PM-CE-%d-%03d", Year.now().getValue(), cita.getIdCita()
        );
    }
}
