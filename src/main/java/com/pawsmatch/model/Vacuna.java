package com.pawsmatch.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "Vacuna")
public class Vacuna {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "idVacuna")
    private Integer idVacuna;

    @Column(nullable = false, length = 100)
    private String nombre;

    private LocalDate fechaAplicacion;

    private LocalDate proximaAplicacion;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "idExpediente", referencedColumnName = "idExpediente", nullable = false)
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private ExpedienteClinico expediente;

    public Integer getIdVacuna() {
        return idVacuna;
    }

    public void setIdVacuna(Integer idVacuna) {
        this.idVacuna = idVacuna;
    }

    public String getNombre() {
        return nombre;
    }

    public void setNombre(String nombre) {
        this.nombre = nombre;
    }

    public LocalDate getFechaAplicacion() {
        return fechaAplicacion;
    }

    public void setFechaAplicacion(LocalDate fechaAplicacion) {
        this.fechaAplicacion = fechaAplicacion;
    }

    public LocalDate getProximaAplicacion() {
        return proximaAplicacion;
    }

    public void setProximaAplicacion(LocalDate proximaAplicacion) {
        this.proximaAplicacion = proximaAplicacion;
    }

    public ExpedienteClinico getExpediente() {
        return expediente;
    }

    public void setExpediente(ExpedienteClinico expediente) {
        this.expediente = expediente;
    }
}
