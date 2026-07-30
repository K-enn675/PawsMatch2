package com.pawsmatch.repository;

import com.pawsmatch.model.Cita;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

public interface CitaRepository extends JpaRepository<Cita, Integer> {
    Optional<Cita> findByFolioIgnoreCase(String folio);
    boolean existsByFolioIgnoreCase(String folio);
    List<Cita> findAllByOrderByFechaAscHoraAsc();
    List<Cita> findByMascota_Usuario_IdUsuarioOrderByFechaDescHoraDesc(Integer idUsuario);
    List<Cita> findByVeterinario_IdUsuarioOrderByFechaAscHoraAsc(Integer idVeterinario);
    List<Cita> findByVeterinario_IdUsuarioAndEstadoInOrderByFechaDescHoraDesc(
            Integer idVeterinario, List<String> estados
    );
    List<Cita> findByFechaOrderByHoraAsc(LocalDate fecha);
    List<Cita> findByVeterinario_IdUsuarioAndFechaOrderByHoraAsc(Integer idVeterinario, LocalDate fecha);
    List<Cita> findByVeterinario_IdUsuarioAndMascota_IdMascotaOrderByFechaDescHoraDesc(
            Integer idVeterinario, Integer idMascota
    );
    boolean existsByVeterinario_IdUsuarioAndMascota_IdMascota(Integer idVeterinario, Integer idMascota);
    boolean existsByVeterinario_IdUsuarioAndMascota_IdMascotaAndEstadoIn(
            Integer idVeterinario, Integer idMascota, List<String> estados
    );
    boolean existsByVeterinario_IdUsuarioAndFechaAndHoraAndEstadoIn(
            Integer idVeterinario, LocalDate fecha, LocalTime hora, List<String> estados
    );
    long countByFecha(LocalDate fecha);
    boolean existsByRecepcionista_IdUsuarioOrVeterinario_IdUsuario(
            Integer idRecepcionista,
            Integer idVeterinario
    );
}
