package com.pawsmatch.repository;

import com.pawsmatch.model.Cita;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CitaRepository extends JpaRepository<Cita, Integer> {
    List<Cita> findAllByOrderByFechaAscHoraAsc();
    List<Cita> findByMascota_Usuario_IdUsuarioOrderByFechaDescHoraDesc(Integer idUsuario);
    List<Cita> findByVeterinario_IdUsuarioOrderByFechaAscHoraAsc(Integer idVeterinario);
}
