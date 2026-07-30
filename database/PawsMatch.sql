-- Crear base de datos
CREATE DATABASE PawsMatch;
GO

USE PawsMatch;
GO

-- 1. Tabla Usuario
CREATE TABLE Usuario (
    idUsuario INT PRIMARY KEY IDENTITY(1,1),
    nombre NVARCHAR(100) NOT NULL,
    correo NVARCHAR(100) NOT NULL UNIQUE,
    telefono NVARCHAR(20) NULL,
    password NVARCHAR(100) NOT NULL,
    rol NVARCHAR(20) NOT NULL
        CHECK (rol IN ('Administrador', 'Recepcionista', 'Veterinario', 'Cliente'))
);
GO

-- 2. Tabla Invitado
CREATE TABLE Invitado (
    idInvitado INT PRIMARY KEY IDENTITY(1,1),
    nombre NVARCHAR(100) NOT NULL,
    telefono NVARCHAR(20)
);
GO

-- 3. Tabla Mascota
CREATE TABLE Mascota (
    idMascota INT PRIMARY KEY IDENTITY(1,1),
    nombre NVARCHAR(100) NOT NULL,
    especie NVARCHAR(50),
    raza NVARCHAR(50),
    edad INT,
    idUsuario INT NULL,
    idInvitado INT NULL,
    FOREIGN KEY (idUsuario) REFERENCES Usuario(idUsuario),
    FOREIGN KEY (idInvitado) REFERENCES Invitado(idInvitado)
);
GO

-- 4. Tabla Expediente Clinico
CREATE TABLE ExpedienteClinico (
    idExpediente INT PRIMARY KEY IDENTITY(1,1),
    historial NVARCHAR(255),
    diagnostico NVARCHAR(255),
    tratamiento NVARCHAR(255),
    idMascota INT NOT NULL,
    FOREIGN KEY (idMascota) REFERENCES Mascota(idMascota)
);
GO

-- 5. Tabla Vacuna
CREATE TABLE Vacuna (
    idVacuna INT PRIMARY KEY IDENTITY(1,1),
    nombre NVARCHAR(100) NOT NULL,
    fechaAplicacion DATE,
    proximaAplicacion DATE,
    idExpediente INT NOT NULL,
    FOREIGN KEY (idExpediente) REFERENCES ExpedienteClinico(idExpediente)
);
GO

-- 6. Tabla Cita
CREATE TABLE Cita (
    idCita INT PRIMARY KEY IDENTITY(1,1),
    fecha DATE NOT NULL,
    hora TIME NOT NULL,
    motivo NVARCHAR(255),
    folio NVARCHAR(30) NULL,
    comentarioRecepcion NVARCHAR(500) NULL,
    estado NVARCHAR(50) DEFAULT 'Pendiente',
    idMascota INT NOT NULL,
    idInvitado INT NULL,
    idRecepcionista INT NULL,
    idVeterinario INT NULL,
    FOREIGN KEY (idMascota) REFERENCES Mascota(idMascota),
    FOREIGN KEY (idInvitado) REFERENCES Invitado(idInvitado),
    FOREIGN KEY (idRecepcionista) REFERENCES Usuario(idUsuario),
    FOREIGN KEY (idVeterinario) REFERENCES Usuario(idUsuario)
);
GO

CREATE UNIQUE INDEX UX_Cita_Folio ON Cita(folio)
WHERE folio IS NOT NULL;
GO

-- 7. Tabla Reporte
CREATE TABLE Reporte (
    idReporte INT PRIMARY KEY IDENTITY(1,1),
    tipo NVARCHAR(100) NOT NULL,
    fechaGeneracion DATE NOT NULL,
    idAdministrador INT NOT NULL,
    FOREIGN KEY (idAdministrador) REFERENCES Usuario(idUsuario)
);
GO
