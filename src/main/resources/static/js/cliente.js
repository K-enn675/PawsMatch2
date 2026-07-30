// Conexión del módulo Cliente con los endpoints existentes.

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;

  if (!["clienteDashboard", "clienteMascotas", "clienteCitas"].includes(page)) {
    return;
  }

  const AUTH_REDIRECT = "AUTH_REDIRECT";

  cargarNombreCliente();

  if (page === "clienteDashboard") {
    iniciarDashboardCliente();
  } else if (page === "clienteMascotas") {
    iniciarMascotasCliente();
  } else if (page === "clienteCitas") {
    iniciarCitasCliente();
  }

  async function iniciarDashboardCliente() {
    const mensaje = document.getElementById("cliente-dashboard-message");

    try {
      const [mascotas, citas] = await Promise.all([
        obtenerLista("/api/cliente/mascotas"),
        obtenerLista("/api/citas/cliente")
      ]);

      asignarTexto("metric-pets", mascotas.length);
      asignarTexto("metric-citas", citas.length);
      asignarTexto(
        "metric-pending",
        citas.filter(cita => cita.estado === "Pendiente").length
      );
      renderizarCitas(citas, "client-citas-body");
      ocultarMensaje(mensaje);
    } catch (error) {
      if (esRedireccionAutenticacion(error)) {
        return;
      }

      asignarTexto("metric-pets", "—");
      asignarTexto("metric-citas", "—");
      asignarTexto("metric-pending", "—");
      renderizarEstadoTabla(
        "client-citas-body",
        "No se pudieron cargar tus citas."
      );
      mostrarMensaje(
        mensaje,
        "No se pudieron cargar los datos del cliente.",
        "error"
      );
    }
  }

  async function iniciarMascotasCliente() {
    const formulario = document.getElementById("mascota-cliente-form");
    const mensaje = document.getElementById("mascota-message");
    const botonEnviar = formulario?.querySelector('button[type="submit"]');

    cambiarEstadoBoton(botonEnviar, true);

    formulario?.addEventListener("submit", async event => {
      event.preventDefault();

      const edadValor = formulario.elements.edad.value;
      const camposObligatorios = [
        formulario.elements.nombre,
        formulario.elements.especie,
        formulario.elements.edad
      ];

      camposObligatorios.forEach(campo => {
        campo.classList.toggle("is-invalid", !campo.value.trim());
      });

      if (camposObligatorios.some(campo => !campo.value.trim())) {
        mostrarMensaje(
          mensaje,
          "Completa los campos obligatorios antes de guardar la mascota.",
          "error"
        );
        camposObligatorios.find(campo => !campo.value.trim())?.focus();
        return;
      }

      const solicitud = {
        nombre: formulario.elements.nombre.value.trim(),
        especie: formulario.elements.especie.value.trim(),
        raza: formulario.elements.raza.value.trim(),
        edad: edadValor === "" ? null : Number(edadValor)
      };

      cambiarEstadoBoton(botonEnviar, true);
      ocultarMensaje(mensaje);

      try {
        await solicitarJson("/api/cliente/mascotas", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(solicitud)
        });
      } catch (error) {
        if (!esRedireccionAutenticacion(error)) {
          mostrarMensaje(
            mensaje,
            "No se pudo guardar la mascota. Intenta nuevamente.",
            "error"
          );
        }
        cambiarEstadoBoton(botonEnviar, false);
        return;
      }

      formulario.reset();
      mostrarMensaje(
        mensaje,
        "Mascota guardada correctamente · La información se registró con éxito.",
        "success"
      );

      try {
        await cargarMascotas();
      } catch (error) {
        if (esRedireccionAutenticacion(error)) {
          return;
        }
      } finally {
        cambiarEstadoBoton(botonEnviar, false);
      }
    });

    ["nombre", "especie", "edad"].forEach(nombreCampo => {
      formulario?.elements[nombreCampo]?.addEventListener("input", event => {
        if (event.target.value.trim()) {
          event.target.classList.remove("is-invalid");
        }
      });
    });

    try {
      await cargarMascotas();
    } catch (error) {
      if (!esRedireccionAutenticacion(error)) {
        mostrarMensaje(
          mensaje,
          "No se pudieron cargar tus mascotas.",
          "error"
        );
      }
    } finally {
      cambiarEstadoBoton(botonEnviar, false);
    }
  }

  async function cargarMascotas() {
    const grid = document.getElementById("pets-grid");

    if (!grid) {
      return [];
    }

    mostrarEstadoMascotas(grid, "Cargando mascotas...");

    try {
      const mascotas = await obtenerLista("/api/cliente/mascotas");
      renderizarMascotas(mascotas, grid);
      return mascotas;
    } catch (error) {
      if (!esRedireccionAutenticacion(error)) {
        mostrarEstadoMascotas(grid, "No se pudieron cargar tus mascotas.");
      }
      throw error;
    }
  }

  async function iniciarCitasCliente() {
    const formulario = document.getElementById("cita-cliente-form");
    const mensaje = document.getElementById("cita-cliente-message");
    const avisoMascotas = document.getElementById("cita-cliente-requirement");
    const botonEnviar = formulario?.querySelector('button[type="submit"]');
    const confirmacion = document.getElementById("client-appointment-success");
    const solicitarOtra = document.getElementById("client-request-another");
    const consultarEstado = document.getElementById("client-check-status");
    let hayMascotas = false;
    let ultimoFolio = "";

    cambiarEstadoBoton(botonEnviar, true);

    formulario?.addEventListener("submit", async event => {
      event.preventDefault();

      const camposObligatorios = [
        formulario.elements.mascota,
        formulario.elements.servicio,
        formulario.elements.fechaPreferida,
        formulario.elements.horaPreferida
      ];

      camposObligatorios.forEach(campo => {
        campo.classList.toggle("is-invalid", !campo.value);
        campo.setAttribute("aria-invalid", campo.value ? "false" : "true");
      });

      if (camposObligatorios.some(campo => !campo.value)) {
        if (formulario.elements.mascota.disabled) {
          mostrarMensaje(
            avisoMascotas,
            "Primero registra una mascota para solicitar una cita.",
            "info"
          );
        } else {
          mostrarMensaje(
            mensaje,
            "Completa los campos obligatorios antes de solicitar la cita.",
            "error"
          );
        }
        return;
      }

      const servicio = formulario.elements.servicio.value;
      const mascotaSeleccionada =
        formulario.elements.mascota.options[formulario.elements.mascota.selectedIndex]?.textContent
        || "Mascota registrada";
      const fechaPreferida = formulario.elements.fechaPreferida.value;
      const horaPreferida = formulario.elements.horaPreferida.value;
      const comentarios = formulario.elements.comentarios.value.trim();
      const motivo = comentarios
        ? `Servicio: ${servicio} | Comentarios: ${comentarios}`
        : `Servicio: ${servicio}`;

      const solicitud = {
        idMascota: Number(formulario.elements.mascota.value),
        fecha: formulario.elements.fechaPreferida.value,
        hora: formulario.elements.horaPreferida.value,
        motivo
      };

      cambiarEstadoBoton(botonEnviar, true);
      ocultarMensaje(mensaje);

      try {
        const resultado = await solicitarJson("/api/citas/cliente", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(solicitud)
        });

        const folioDevuelto = resultado?.folio;
        ultimoFolio = typeof folioDevuelto === "string" ? folioDevuelto : "";

        asignarTexto("client-request-folio", ultimoFolio || "Solicitud registrada");
        asignarTexto("client-summary-pet", mascotaSeleccionada);
        asignarTexto("client-summary-service", servicio);
        asignarTexto("client-summary-date", formatearFecha(fechaPreferida));
        asignarTexto("client-summary-time", formatearHora(horaPreferida));
      } catch (error) {
        if (!esRedireccionAutenticacion(error)) {
          mostrarMensaje(
            mensaje,
            "No se pudo solicitar la cita. Intenta nuevamente.",
            "error"
          );
        }
        cambiarEstadoBoton(botonEnviar, false);
        return;
      }

      formulario.reset();
      ocultarMensaje(mensaje);
      formulario.hidden = true;
      confirmacion.hidden = false;
      confirmacion.focus({ preventScroll: true });
      confirmacion.scrollIntoView({ behavior: "smooth", block: "nearest" });

      try {
        const citas = await obtenerLista("/api/citas/cliente");
        renderizarCitas(citas, "client-citas-body");
      } catch (error) {
        if (!esRedireccionAutenticacion(error)) {
          renderizarEstadoTabla(
            "client-citas-body",
            "La cita se guardó, pero no se pudo actualizar el listado."
          );
        }
      } finally {
        cambiarEstadoBoton(botonEnviar, false);
      }
    });

    [
      formulario?.elements.mascota,
      formulario?.elements.servicio,
      formulario?.elements.fechaPreferida,
      formulario?.elements.horaPreferida
    ].filter(Boolean).forEach(campo => {
      const limpiarError = () => {
        if (campo.value) {
          campo.classList.remove("is-invalid");
          campo.setAttribute("aria-invalid", "false");
        }
      };
      campo.addEventListener("change", limpiarError);
      campo.addEventListener("input", limpiarError);
    });

    formulario?.addEventListener("reset", () => {
      formulario.querySelectorAll(".is-invalid").forEach(campo => {
        campo.classList.remove("is-invalid");
        campo.setAttribute("aria-invalid", "false");
      });
    });

    solicitarOtra?.addEventListener("click", () => {
      formulario.reset();
      ultimoFolio = "";
      confirmacion.hidden = true;
      formulario.hidden = false;
      ocultarMensaje(mensaje);
      formulario.elements.mascota.focus();
    });

    consultarEstado?.addEventListener("click", () => {
      if (ultimoFolio) {
        window.location.href = `estado-cita.html?folio=${encodeURIComponent(ultimoFolio)}`;
      }
    });

    try {
      const mascotas = await obtenerLista("/api/cliente/mascotas");
      llenarSelectorMascotas(mascotas);

      if (mascotas.length === 0) {
        mostrarMensaje(
          avisoMascotas,
          "Primero registra una mascota para solicitar una cita.",
          "info"
        );
      } else {
        hayMascotas = true;
        ocultarMensaje(avisoMascotas);
      }
    } catch (error) {
      if (esRedireccionAutenticacion(error)) {
        return;
      }

      mostrarMensaje(
        mensaje,
        "No se pudieron cargar las mascotas para solicitar la cita.",
        "error"
      );
    }

    try {
      const citas = await obtenerLista("/api/citas/cliente");
      renderizarCitas(citas, "client-citas-body");
    } catch (error) {
      if (esRedireccionAutenticacion(error)) {
        return;
      }

      renderizarEstadoTabla(
        "client-citas-body",
        "No se pudieron cargar tus citas."
      );
    } finally {
      cambiarEstadoBoton(botonEnviar, !hayMascotas);
    }
  }

  async function obtenerLista(url) {
    const datos = await solicitarJson(url);

    if (!Array.isArray(datos)) {
      throw new Error("El servidor devolvió una respuesta inesperada.");
    }

    return datos;
  }

  async function solicitarJson(url, opciones = {}) {
    let respuesta;

    try {
      respuesta = await fetch(url, opciones);
    } catch (error) {
      throw new Error("No fue posible conectar con el servidor.");
    }

    if (respuesta.status === 401 || respuesta.status === 403) {
      localStorage.clear();
      window.location.replace("/login.html");
      throw new Error(AUTH_REDIRECT);
    }

    const tipoContenido = respuesta.headers.get("content-type") || "";
    const datos = tipoContenido.includes("application/json")
      ? await respuesta.json()
      : null;

    if (!respuesta.ok) {
      throw new Error(datos?.message || "La solicitud no pudo completarse.");
    }

    return datos;
  }

  function renderizarMascotas(mascotas, grid) {
    grid.replaceChildren();

    if (mascotas.length === 0) {
      mostrarEstadoMascotas(
        grid,
        "Aún no tienes mascotas registradas."
      );
      return;
    }

    mascotas.forEach(mascota => {
      const tarjeta = document.createElement("article");
      tarjeta.className = "pet-card";

      const avatar = document.createElement("div");
      avatar.className = "pet-avatar";

      const icono = document.createElement("i");
      icono.className = iconoMascota(mascota.especie);
      avatar.appendChild(icono);

      const detalle = document.createElement("div");
      const nombre = document.createElement("h3");
      const descripcion = document.createElement("p");
      const edad = document.createElement("small");

      nombre.textContent = mascota.nombre || "Sin nombre";
      descripcion.textContent = `${mascota.especie || "Sin especie"} · ${mascota.raza || "Sin raza"}`;
      edad.textContent = `Edad: ${mascota.edad ?? 0} años`;

      detalle.append(nombre, descripcion, edad);
      tarjeta.append(avatar, detalle);
      grid.appendChild(tarjeta);
    });
  }

  function mostrarEstadoMascotas(grid, texto) {
    const estado = document.createElement("p");
    estado.className = "client-empty-state";
    estado.textContent = texto;
    grid.replaceChildren(estado);
  }

  function llenarSelectorMascotas(mascotas) {
    const selector = document.getElementById("mascota");

    if (!selector) {
      return;
    }

    selector.replaceChildren();

    const opcionInicial = document.createElement("option");
    opcionInicial.value = "";
    opcionInicial.textContent = mascotas.length
      ? "Selecciona una mascota"
      : "No tienes mascotas registradas";
    selector.appendChild(opcionInicial);

    mascotas.forEach(mascota => {
      const opcion = document.createElement("option");
      opcion.value = mascota.idMascota;
      opcion.textContent = `${mascota.nombre} - ${mascota.especie || "Sin especie"}`;
      selector.appendChild(opcion);
    });

    selector.disabled = mascotas.length === 0;
  }

  function renderizarCitas(citas, idTabla) {
    const tbody = document.getElementById(idTabla);

    if (!tbody) {
      return;
    }

    tbody.replaceChildren();
    const panelDetalle = document.getElementById("client-appointment-detail");
    if (panelDetalle) {
      const detalleVacio = document.getElementById("client-detail-empty");
      const datosDetalle = document.getElementById("client-detail-data");
      if (detalleVacio) {
        panelDetalle.hidden = false;
        detalleVacio.hidden = false;
        datosDetalle.hidden = true;
        document.getElementById("client-detail-status").hidden = true;
      } else {
        panelDetalle.hidden = true;
      }
    }

    if (citas.length === 0) {
      renderizarEstadoTabla(
        idTabla,
        "Aún no tienes citas registradas."
      );
      return;
    }

    citas.forEach(cita => {
      const fila = document.createElement("tr");
      fila.dataset.citaId = cita.idCita;
      fila.tabIndex = 0;
      const mascota = crearCelda(cita.mascota || "Sin mascota");
      const servicio = crearCelda(obtenerServicioCita(cita));
      const fecha = crearCelda(formatearFecha(cita.fecha));
      const hora = crearCelda(formatearHora(cita.hora));
      const estado = document.createElement("td");
      const insignia = document.createElement("span");

      insignia.className = `client-status-badge client-status-${normalizarEstado(cita.estado)}`;
      insignia.textContent = estadoVisibleCliente(cita.estado);
      estado.appendChild(insignia);

      fila.append(mascota, servicio, fecha, hora, estado);
      fila.addEventListener("click", () => mostrarDetalleCita(cita, fila));
      fila.addEventListener("keydown", event => {
        if (["Enter", " "].includes(event.key)) {
          event.preventDefault();
          mostrarDetalleCita(cita, fila);
        }
      });
      tbody.appendChild(fila);
    });

    if (document.getElementById("client-detail-empty")) {
      const primeraFila = tbody.querySelector("tr[data-cita-id]");
      mostrarDetalleCita(citas[0], primeraFila, false);
    }
  }

  function mostrarDetalleCita(cita, fila, desplazar = true) {
    document.querySelectorAll("#client-citas-body tr[data-cita-id]").forEach(row => {
      row.classList.toggle("is-selected", row === fila);
    });

    const panel = document.getElementById("client-appointment-detail");
    const badge = document.getElementById("client-detail-status");
    const detalleVacio = document.getElementById("client-detail-empty");
    const datosDetalle = document.getElementById("client-detail-data");
    const estado = cita.estado || "Pendiente";
    const cancelada = ["Cancelada", "Rechazada"].includes(estado);
    const aceptada = estado === "Confirmada";
    const comentario = String(cita.comentarioRecepcion || "").trim();
    const folio = cita.folio || "Sin folio";

    badge.className = `client-status-badge client-status-${normalizarEstado(estado)}`;
    badge.textContent = estadoVisibleCliente(estado);
    badge.hidden = false;
    if (detalleVacio) {
      detalleVacio.hidden = true;
    }
    if (datosDetalle) {
      datosDetalle.hidden = false;
    }
    asignarTexto(
      "client-detail-message",
      aceptada
        ? "Tu cita ha sido aceptada."
        : cancelada
          ? "Tu cita ha sido cancelada."
          : "Tu cita está en revisión."
    );
    asignarTexto("client-detail-folio", folio);
    asignarTexto("client-detail-pet", cita.mascota || "Sin mascota");
    asignarTexto("client-detail-service", obtenerServicioCita(cita));
    asignarTexto("client-detail-owner", cita.propietario || "Cliente registrado");
    asignarTexto("client-detail-date", formatearFecha(cita.fecha));
    asignarTexto("client-detail-time", formatearHora(cita.hora));
    asignarTexto(
      "client-detail-comment",
      comentario || "Sin comentarios de recepción."
    );

    const nuevaCita = document.getElementById("client-detail-new-appointment");
    nuevaCita.hidden = !cancelada;
    nuevaCita.onclick = event => {
      const formulario = document.getElementById("cita-cliente-form");
      const confirmacion = document.getElementById("client-appointment-success");
      if (!formulario) {
        return;
      }
      event.preventDefault();
      formulario.reset();
      if (confirmacion) {
        confirmacion.hidden = true;
      }
      formulario.hidden = false;
      formulario.scrollIntoView({ behavior: "smooth", block: "start" });
      formulario.elements.mascota.focus();
    };

    panel.hidden = false;
    if (desplazar) {
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function obtenerServicioCita(cita) {
    if (cita.servicio) {
      return String(cita.servicio).split(" | Recepcion: ")[0].trim();
    }

    return String(cita.motivo || "Sin motivo")
      .replace(/^Servicio:\s*/, "")
      .split(" | Comentarios: ")[0]
      .split(" | Recepcion: ")[0]
      .trim();
  }

  function estadoVisibleCliente(estado) {
    if (estado === "Confirmada") {
      return "Aceptada";
    }
    if (["Cancelada", "Rechazada"].includes(estado)) {
      return "Cancelada";
    }
    return estado || "Pendiente";
  }

  function renderizarEstadoTabla(idTabla, texto) {
    const tbody = document.getElementById(idTabla);

    if (!tbody) {
      return;
    }

    const fila = document.createElement("tr");
    fila.className = "client-empty-row";

    const celda = document.createElement("td");
    celda.colSpan = 5;
    celda.textContent = texto;

    fila.appendChild(celda);
    tbody.replaceChildren(fila);
  }

  function crearCelda(texto) {
    const celda = document.createElement("td");
    celda.textContent = texto;
    return celda;
  }

  function mostrarMensaje(elemento, texto, tipo) {
    if (!elemento) {
      return;
    }

    elemento.textContent = texto;
    elemento.className = `client-feedback client-feedback--${tipo}`;
    elemento.hidden = false;
  }

  function ocultarMensaje(elemento) {
    if (!elemento) {
      return;
    }

    elemento.hidden = true;
    elemento.textContent = "";
    elemento.className = "client-feedback";
  }

  function cambiarEstadoBoton(boton, deshabilitado) {
    if (boton) {
      boton.disabled = deshabilitado;
    }
  }

  function asignarTexto(id, valor) {
    const elemento = document.getElementById(id);
    if (elemento) {
      elemento.textContent = valor;
    }
  }

  function cargarNombreCliente() {
    const nombre = localStorage.getItem("nombreUsuario") || "Cliente";
    document.querySelectorAll("[data-user-name]").forEach(elemento => {
      elemento.textContent = nombre;
    });
  }

  function formatearFecha(valor) {
    if (!valor) {
      return "Sin fecha";
    }

    const fecha = new Date(`${valor}T00:00:00`);
    return new Intl.DateTimeFormat("es-MX", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).format(fecha);
  }

  function formatearHora(valor) {
    if (!valor) {
      return "Sin hora";
    }

    const [horas, minutos] = valor.split(":").map(Number);
    const fecha = new Date();
    fecha.setHours(horas, minutos, 0, 0);

    return new Intl.DateTimeFormat("es-MX", {
      hour: "2-digit",
      minute: "2-digit"
    }).format(fecha);
  }

  function normalizarEstado(estado) {
    return String(estado || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function iconoMascota(especie) {
    const especieNormalizada = String(especie || "").toLowerCase();

    if (especieNormalizada === "perro") {
      return "fa-solid fa-dog";
    }

    if (especieNormalizada === "gato") {
      return "fa-solid fa-cat";
    }

    if (especieNormalizada === "ave") {
      return "fa-solid fa-dove";
    }

    return "fa-solid fa-paw";
  }

  function esRedireccionAutenticacion(error) {
    return error instanceof Error && error.message === AUTH_REDIRECT;
  }
});
