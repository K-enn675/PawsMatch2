package com.pawsmatch.repository;

import com.pawsmatch.model.Reporte;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ReporteRepository extends JpaRepository<Reporte, Integer> {
    List<Reporte> findAllByOrderByFechaGeneracionDesc();
    boolean existsByAdministrador_IdUsuario(Integer idUsuario);
}
