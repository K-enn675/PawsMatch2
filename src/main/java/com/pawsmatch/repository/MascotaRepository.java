package com.pawsmatch.repository;

import com.pawsmatch.model.Mascota;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MascotaRepository extends JpaRepository<Mascota, Integer> {
    List<Mascota> findByUsuario_IdUsuarioOrderByNombreAsc(Integer idUsuario);
    List<Mascota> findAllByOrderByNombreAsc();
    boolean existsByUsuario_IdUsuario(Integer idUsuario);
}
