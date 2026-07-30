// pages.js

console.log("pages.js cargado correctamente");

document.addEventListener("DOMContentLoaded", () => {
  console.log("DOM cargado");

  const page = document.body.dataset.page;

  function obtenerPrimerNombre(nombreCompleto) {
    if (typeof nombreCompleto !== "string") return "";
    return nombreCompleto.trim().split(/\s+/)[0] || "";
  }

  async function cargarTituloBienvenida() {
    const titulo = document.getElementById("dashboard-welcome-title");
    if (!titulo) return;

    titulo.textContent = "Bienvenido de vuelta";
    try {
      const response = await fetch("/api/auth/me", {
        method: "GET",
        credentials: "include"
      });
      if (!response.ok) return;

      const data = await response.json();
      const primerNombre = obtenerPrimerNombre(data?.nombre);
      titulo.textContent = primerNombre
        ? `Bienvenido de vuelta, ${primerNombre}`
        : "Bienvenido de vuelta";
    } catch (error) {
      titulo.textContent = "Bienvenido de vuelta";
    }
  }

  cargarTituloBienvenida();

  document
    .querySelectorAll('a[href="login.html"][onclick*="localStorage.clear"]')
    .forEach(logoutLink => {
      logoutLink.addEventListener("click", async event => {
        event.preventDefault();

        try {
          await fetch("/api/auth/logout", { method: "POST" });
        } catch (error) {
          // La salida local debe completarse aunque el servidor no responda.
        } finally {
          localStorage.clear();
          window.location.href = "/login.html";
        }
      });
    });

  /* =========================
     LOGIN REAL CON BASE DE DATOS
  ========================= */

  const loginForm = document.getElementById("login-form");

  if (loginForm) {
    const correoInput = document.getElementById("correo");
    const passwordInput = document.getElementById("password");

    function mostrarErrorCampo(input, mensaje) {
      const error = document.getElementById(`${input.id}-error`);
      input.closest(".form-group")
        ?.querySelector(".input-icon")
        ?.classList.toggle("is-invalid", Boolean(mensaje));
      input.setAttribute("aria-invalid", mensaje ? "true" : "false");
      if (error) error.textContent = mensaje;
    }

    function limpiarErrorCampo(input) {
      mostrarErrorCampo(input, "");
      const correoCorregido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoInput.value.trim());
      const passwordCorregido = passwordInput.value.length >= 6;
      const mensaje = document.getElementById("login-message");
      if (correoCorregido && passwordCorregido && mensaje?.classList.contains("error")) {
        mensaje.className = "hidden";
        mensaje.textContent = "";
      }
    }

    correoInput.addEventListener("input", () => limpiarErrorCampo(correoInput));
    passwordInput.addEventListener("input", () => limpiarErrorCampo(passwordInput));

    console.log("Formulario login encontrado");

    loginForm.addEventListener("submit", async function (e) {
      e.preventDefault();

      console.log("Click en iniciar sesión detectado");

      const correo = correoInput.value.trim();
      const password = passwordInput.value;
      const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);

      mostrarErrorCampo(correoInput, "");
      mostrarErrorCampo(passwordInput, "");

      if (!correo || !password) {
        if (!correo) mostrarErrorCampo(correoInput, "Este campo es obligatorio.");
        if (!password) mostrarErrorCampo(passwordInput, "Este campo es obligatorio.");
        mostrarMensajeLogin("Completa todos los campos para iniciar sesión.", "error");
        return;
      }

      if (!correoValido) {
        mostrarErrorCampo(correoInput, "Ingresa un correo electrónico válido.");
        mostrarMensajeLogin("Ingresa un correo electrónico válido.", "error");
        return;
      }

      if (password.length < 6) {
        mostrarErrorCampo(passwordInput, "La contraseña debe tener mínimo 6 caracteres.");
        mostrarMensajeLogin("La contraseña debe tener mínimo 6 caracteres.", "error");
        return;
      }

      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            correo: correo,
            password: password
          })
        });

        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error("El servidor no devolvió una respuesta de login válida.");
        }

        const data = await response.json();

        if (!response.ok || !data.ok) {
          mostrarMensajeLogin(data.message || "Credenciales incorrectas.", "error");
          return;
        }

        localStorage.setItem("usuarioPaws", data.correo);
        localStorage.setItem("nombreUsuario", data.nombre);
        localStorage.setItem("rolUsuario", data.rol);

        mostrarMensajeLogin("Acceso correcto. Entrando al panel...", "ok");

        setTimeout(() => {
          if (data.rol === "Administrador") {
            window.location.href = "dashboard-admin.html";
          } else if (data.rol === "Recepcionista") {
            window.location.href = "dashboard-recepcion.html";
          } else if (data.rol === "Veterinario") {
            window.location.href = "dashboard-veterinario.html";
          } else if (data.rol === "Cliente") {
            window.location.href = "dashboard-cliente.html";
          } else {
            mostrarMensajeLogin("Rol no reconocido: " + data.rol, "error");
          }
        }, 500);

      } catch (error) {
        console.error("Error en login:", error);
        mostrarMensajeLogin("No se pudo conectar con el servidor.", "error");
      }
    });
  }

  /* =========================
     DASHBOARD RECEPCIÓN
  ========================= */

  if (page === "adminDashboard") {
    cargarUsuarioLocal();

    const activityList = document.getElementById("admin-activity-list");
    const metricasAdmin = {
      citasDelDia: document.getElementById("admin-metric-citas"),
      pacientesRegistrados: document.getElementById("admin-metric-pacientes"),
      veterinariosActivos: document.getElementById("admin-metric-veterinarios"),
      reportesGenerados: document.getElementById("admin-metric-reportes")
    };

    function actualizarMetricasAdmin(metricas = {}) {
      Object.entries(metricasAdmin).forEach(([campo, elemento]) => {
        if (!elemento) return;
        const valor = Number(metricas[campo]);
        elemento.textContent = Number.isFinite(valor) ? String(valor) : "0";
      });
    }

    function renderizarActividad(actividades, mensajeVacio) {
      if (!activityList) return;

      if (!Array.isArray(actividades) || actividades.length === 0) {
        activityList.innerHTML = `<div class="activity-empty">${escaparHtml(mensajeVacio)}</div>`;
        return;
      }

      activityList.innerHTML = actividades.map(actividad => {
        const fecha = new Date(actividad.fechaHora);
        const fechaTexto = Number.isNaN(fecha.getTime())
          ? "Fecha no disponible"
          : new Intl.DateTimeFormat("es-MX", {
              dateStyle: "short",
              timeStyle: "short"
            }).format(fecha);

        return `
          <article class="activity-item">
            <div class="activity-icon">
              <i class="fa-solid fa-calendar-check" aria-hidden="true"></i>
            </div>
            <div>
              <h3>${escaparHtml(actividad.tipo || "Actividad registrada")}</h3>
              <p>${escaparHtml(actividad.descripcion || "")}</p>
            </div>
            <small>${escaparHtml(fechaTexto)}</small>
          </article>
        `;
      }).join("");
    }

    fetch("/api/admin/actividad-reciente", { credentials: "include" })
      .then(response => {
        if (response.status === 401 || response.status === 403) {
          window.location.href = "/login.html";
          return null;
        }
        if (!response.ok) throw new Error("No se pudo cargar la actividad.");
        return response.json();
      })
      .then(actividades => {
        if (actividades !== null) {
          renderizarActividad(actividades, "No hay actividad reciente registrada.");
        }
      })
      .catch(() => {
        renderizarActividad([], "No se pudo cargar la actividad reciente.");
      });

    fetch("/api/admin/dashboard/metricas", { credentials: "include" })
      .then(response => {
        if (response.status === 401 || response.status === 403) {
          window.location.href = "/login.html";
          return null;
        }
        if (!response.ok) throw new Error("No se pudieron cargar las métricas.");
        return response.json();
      })
      .then(metricas => {
        if (metricas !== null) actualizarMetricasAdmin(metricas);
      })
      .catch(() => {
        actualizarMetricasAdmin();
        console.warn("No se pudieron cargar las métricas del dashboard.");
      });
  }

  if (page === "adminRecepcionSupervision") {
    const errorPanel = document.getElementById("supervision-dashboard-error");
    const userRole = document.getElementById("supervision-user-role");
    const userName = document.getElementById("supervision-user-name");
    const metricToday = document.getElementById("supervision-metric-today");
    const metricPending = document.getElementById("supervision-metric-pending");
    const metricConfirmed = document.getElementById("supervision-metric-confirmed");
    const upcomingList = document.getElementById("supervision-upcoming-list");
    const requestsBody = document.getElementById("supervision-requests-body");

    function fechaHoraCita(cita) {
      return new Date(`${cita.fecha}T${cita.hora || "00:00"}`);
    }

    function claseEstadoSupervision(estado = "") {
      if (/confirmada/i.test(estado)) return "status-confirmed";
      if (/rechazada|cancelada/i.test(estado)) return "status-rejected";
      return "status-pending";
    }

    function formatearFechaSupervision(cita) {
      const fecha = fechaHoraCita(cita);
      if (Number.isNaN(fecha.getTime())) return "Fecha no disponible";
      return new Intl.DateTimeFormat("es-MX", {
        dateStyle: "short",
        timeStyle: "short"
      }).format(fecha);
    }

    function renderizarSupervision(usuario, citas) {
      const nombreReal = usuario.nombre || "Administrador";
      userRole.textContent = usuario.rol || "Administrador";
      userName.textContent = /\bCarlos\b/i.test(nombreReal) ? "Dr Carlos" : nombreReal;

      const hoy = new Date();
      const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
      const finHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);
      metricToday.textContent = String(citas.filter(cita => {
        const fecha = fechaHoraCita(cita);
        return fecha >= inicioHoy && fecha < finHoy;
      }).length);
      metricPending.textContent = String(citas.filter(cita => /^pendiente$/i.test(cita.estado)).length);
      metricConfirmed.textContent = String(citas.filter(cita => /^confirmada$/i.test(cita.estado)).length);

      const proximas = [...citas]
        .filter(cita => fechaHoraCita(cita) >= inicioHoy)
        .sort((a, b) => fechaHoraCita(a) - fechaHoraCita(b))
        .slice(0, 5);

      upcomingList.innerHTML = proximas.length
        ? proximas.map(cita => `
            <article class="appointment-item">
              <div class="time-box">${escaparHtml(cita.hora || "--:--")}</div>
              <div>
                <h3>${escaparHtml(cita.mascota || "Sin mascota")}</h3>
                <p>${escaparHtml(cita.servicio || cita.motivo || "Sin servicio")} · ${escaparHtml(cita.propietario || "Sin solicitante")}</p>
              </div>
              <span class="status ${claseEstadoSupervision(cita.estado)}">${escaparHtml(cita.estado || "Pendiente")}</span>
            </article>
          `).join("")
        : `<div class="panel-empty-state">No hay próximas citas registradas.</div>`;

      const recientes = [...citas]
        .sort((a, b) => fechaHoraCita(b) - fechaHoraCita(a))
        .slice(0, 8);
      requestsBody.innerHTML = recientes.length
        ? recientes.map(cita => `
            <tr>
              <td>${escaparHtml(cita.propietario || "Sin solicitante")}</td>
              <td>${escaparHtml(cita.mascota || "Sin mascota")}</td>
              <td>${escaparHtml(cita.servicio || cita.motivo || "Sin servicio")}</td>
              <td>${escaparHtml(formatearFechaSupervision(cita))}</td>
              <td>${escaparHtml(cita.veterinario || "Sin asignar")}</td>
              <td><span class="status ${claseEstadoSupervision(cita.estado)}">${escaparHtml(cita.estado || "Pendiente")}</span></td>
            </tr>
          `).join("")
        : `<tr><td colspan="6" class="table-empty-state">No hay solicitudes recientes.</td></tr>`;
    }

    Promise.all([
      fetch("/api/auth/me", { credentials: "include" }),
      fetch("/api/citas", { credentials: "include" })
    ])
      .then(async responses => {
        if (responses.some(response => response.status === 401 || response.status === 403)) {
          window.location.href = "/login.html";
          return null;
        }
        if (responses.some(response => !response.ok)) {
          throw new Error("No se pudo cargar la supervisión.");
        }
        return Promise.all(responses.map(response => response.json()));
      })
      .then(resultado => {
        if (!resultado) return;
        const [usuario, citas] = resultado;
        renderizarSupervision(usuario, Array.isArray(citas) ? citas : []);
      })
      .catch(error => {
        console.error("Error al cargar supervisión administrativa:", error);
        errorPanel.textContent = "No se pudo cargar la información de supervisión.";
        errorPanel.classList.remove("hidden");
      });
  }

  if (page === "recepcionDashboard") {
    cargarUsuarioLocal();

    const dashboardError = document.getElementById("recepcion-dashboard-error");
    const metricTotal = document.getElementById("metric-total");
    const metricPending = document.getElementById("metric-pending");
    const metricConfirmed = document.getElementById("metric-confirmed");
    const metricWaiting = document.getElementById("metric-waiting");
    const upcomingList = document.getElementById("reception-upcoming-list");
    const requestsBody = document.getElementById("reception-requests-body");
    const agendaGrid = document.getElementById("veterinarian-agenda-grid");
    const assignmentMessage = document.getElementById("reception-assignment-message");

    function mostrarDashboardError(message) {
      if (!dashboardError) return;
      dashboardError.textContent = message;
      dashboardError.className = "dashboard-error-message";
    }

    function ocultarDashboardError() {
      if (!dashboardError) return;
      dashboardError.textContent = "";
      dashboardError.className = "hidden";
    }

    function formatearFechaHora(fecha, hora) {
      if (!fecha) return "Fecha no disponible";
      const fechaObj = new Date(`${fecha}T${hora || "00:00"}`);
      const opciones = {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      };
      return new Intl.DateTimeFormat("es-MX", opciones).format(fechaObj);
    }

    function classParaEstado(estado) {
      if (/confirmada|programada|completada/i.test(estado)) return "status-confirmed";
      if (/en_consulta/i.test(estado)) return "status-progress";
      if (/en_espera/i.test(estado)) return "status-waiting";
      if (/pendiente/i.test(estado)) return "status-pending";
      if (/rechazada|cancelada/i.test(estado)) return "status-rejected";
      return "status-pending";
    }

    function renderUpcoming(citas) {
      if (!upcomingList) return;
      const hoy = new Date();
      const proximas = citas
        .filter(cita => {
          const citaDate = new Date(`${cita.fecha}T${cita.hora || "00:00"}`);
          return citaDate >= new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
        })
        .sort((a, b) => {
          const fechaA = new Date(`${a.fecha}T${a.hora || "00:00"}`);
          const fechaB = new Date(`${b.fecha}T${b.hora || "00:00"}`);
          return fechaA - fechaB;
        })
        .slice(0, 5);

      if (proximas.length === 0) {
        upcomingList.innerHTML = `<tr><td colspan="6" class="table-empty-state">No hay próximas citas registradas.</td></tr>`;
        return;
      }

      upcomingList.innerHTML = proximas.map(cita => {
        const servicio = cita.servicio || cita.motivo || "Sin servicio";
        const solicitante = cita.propietario || "Sin solicitante";
        return `
          <tr>
            <td>${escaparHtml(cita.hora || "--:--")}</td>
            <td>${escaparHtml(solicitante)}</td>
            <td>${escaparHtml(cita.mascota || "Sin mascota")}</td>
            <td>${escaparHtml(servicio)}</td>
            <td>${escaparHtml(cita.veterinario || "Sin asignar")}</td>
            <td><span class="status ${classParaEstado(cita.estado)}">${escaparHtml(cita.estado || "Pendiente")}</span></td>
          </tr>
        `;
      }).join("");
    }

    function renderRequests(citas) {
      if (!requestsBody) return;
      if (!Array.isArray(citas) || citas.length === 0) {
        requestsBody.innerHTML = `<tr><td colspan="7" class="table-empty-state"><strong>No hay solicitudes recientes.</strong><span>Cuando lleguen nuevas solicitudes, aparecerán aquí.</span></td></tr>`;
        return;
      }

      const recientes = [...citas]
        .sort((a, b) => {
          const fechaA = new Date(`${a.fecha}T${a.hora || "00:00"}`);
          const fechaB = new Date(`${b.fecha}T${b.hora || "00:00"}`);
          return fechaB - fechaA;
        })
        .slice(0, 5);

      requestsBody.innerHTML = recientes.map(cita => {
        const solicitante = cita.propietario || "Sin solicitante";
        const servicio = cita.servicio || cita.motivo || "Sin servicio";
        return `
          <tr>
            <td>${escaparHtml(solicitante)}</td>
            <td>${escaparHtml(cita.mascota || "Sin mascota")}</td>
            <td>${escaparHtml(servicio)}</td>
            <td>${escaparHtml(cita.hora || "Sin hora")}</td>
            <td>${escaparHtml(cita.veterinario || "Sin asignar")}</td>
            <td><span class="status ${classParaEstado(cita.estado)}">${escaparHtml(cita.estado || "Pendiente")}</span></td>
            <td><a href="solicitudes-recepcion.html?idCita=${encodeURIComponent(cita.idCita)}" class="table-link">${cita.idVeterinario ? "Ver" : "Asignar"}</a></td>
          </tr>
        `;
      }).join("");
    }

    function actualizarMetricas(citas) {
      const hoy = new Date();
      const hoyInicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
      const hoyFin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);

      const citasHoy = citas.filter(cita => {
        const fecha = new Date(`${cita.fecha}T00:00`);
        return fecha >= hoyInicio && fecha < hoyFin;
      }).length;

      const pendientes = citas.filter(cita => /^pendiente$/i.test(cita.estado)).length;
      const confirmadas = citas.filter(cita => /^(confirmada|programada)$/i.test(cita.estado)).length;
      const enEspera = citas.filter(cita => /^EN_ESPERA$/i.test(cita.estado)).length;

      if (metricTotal) metricTotal.textContent = String(citasHoy);
      if (metricPending) metricPending.textContent = String(pendientes);
      if (metricConfirmed) metricConfirmed.textContent = String(confirmadas);
      if (metricWaiting) metricWaiting.textContent = String(enEspera);
    }

    function renderAgenda(agendas) {
      if (!agendaGrid) return;
      if (!Array.isArray(agendas) || !agendas.length) {
        agendaGrid.innerHTML = `<div class="panel-empty-state">No hay veterinarios registrados.</div>`;
        return;
      }
      agendaGrid.innerHTML = agendas.map(agenda => {
        const porHora = new Map((agenda.citas || []).map(c => [String(c.hora).slice(0,5), c]));
        const horarios = [];
        for (let h = 9; h <= 17; h += 1) {
          const hora = `${String(h).padStart(2, "0")}:00`;
          const cita = porHora.get(hora);
          horarios.push(cita ? `
            <div class="agenda-slot ${classParaEstado(cita.estado)}">
              <strong>${hora}</strong><span>${escaparHtml(cita.mascota || "Sin mascota")}</span>
              <small>${escaparHtml(cita.servicio || "Sin servicio")} · ${escaparHtml(cita.estado)}</small>
            </div>` : `
            <div class="agenda-slot is-available"><strong>${hora}</strong><span>Disponible</span></div>`);
        }
        return `<article class="veterinarian-column"><h3><i class="fa-solid fa-user-doctor"></i> ${escaparHtml(agenda.veterinario)}</h3>${horarios.join("")}</article>`;
      }).join("");
    }

    function showEmptyDashboard() {
      if (metricTotal) metricTotal.textContent = "0";
      if (metricPending) metricPending.textContent = "0";
      if (metricConfirmed) metricConfirmed.textContent = "0";
      if (metricWaiting) metricWaiting.textContent = "0";
      if (upcomingList) upcomingList.innerHTML = `<tr><td colspan="6" class="table-empty-state">No hay próximas citas registradas.</td></tr>`;
      if (requestsBody) requestsBody.innerHTML = `<tr><td colspan="7" class="table-empty-state"><strong>No hay solicitudes recientes.</strong><span>Cuando lleguen nuevas solicitudes, aparecerán aquí.</span></td></tr>`;
    }

    async function cargarDashboardRecepcion() {
      ocultarDashboardError();
      showEmptyDashboard();

      try {
        const response = await fetch("/api/citas", { credentials: "include" });

        if (response.status === 401) {
          mostrarDashboardError("Debes iniciar sesión como recepción.");
          return;
        }

        if (response.status === 403) {
          mostrarDashboardError("No tienes permisos para ver este dashboard.");
          return;
        }

        if (!response.ok) {
          throw new Error("Error al cargar las citas.");
        }

        const citas = await response.json();
        if (!Array.isArray(citas)) {
          throw new Error("Respuesta inesperada de citas.");
        }

        actualizarMetricas(citas);
        renderUpcoming(citas);
        renderRequests(citas);
      } catch (error) {
        console.error("Error al cargar dashboard de recepción:", error);
        mostrarDashboardError("No se pudo cargar el dashboard de recepción.");
        showEmptyDashboard();
      }
    }

    cargarDashboardRecepcion();

    const savedSuccess = sessionStorage.getItem("recepcionAssignmentSuccess");
    if (savedSuccess && assignmentMessage) {
      sessionStorage.removeItem("recepcionAssignmentSuccess");
      assignmentMessage.innerHTML = `
        <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
        <span>${escaparHtml(savedSuccess)}</span>
        <button type="button" aria-label="Cerrar notificación">&times;</button>`;
      assignmentMessage.classList.remove("hidden");
      const hideMessage = () => assignmentMessage.classList.add("hidden");
      assignmentMessage.querySelector("button")?.addEventListener("click", hideMessage);
      window.setTimeout(hideMessage, 4000);
    }
  }

  /* =========================
     RECEPCIÓN - REGISTRAR PACIENTE
  ========================= */

  if (page === "recepcionRegistrarPaciente") {
    cargarUsuarioLocal();

    const registrarPacienteForm = document.getElementById("registrar-paciente-form");
    const registrarPacienteMessage = document.getElementById("registrar-paciente-message");

    function mostrarRegistrarPacienteMensaje(text, type) {
      if (!registrarPacienteMessage) return;
      if (type === "success") {
        registrarPacienteMessage.className = "success-message";
        registrarPacienteMessage.innerHTML = `
          <div class="success-icon">
            <i class="fa-solid fa-check-circle"></i>
          </div>
          <div class="success-content">
            <p class="success-title">Cliente nuevo registrado correctamente</p>
            <p class="success-subtitle">El cliente y su mascota fueron dados de alta con éxito.</p>
          </div>
          <button type="button" class="message-close" aria-label="Cerrar mensaje">×</button>
        `;
        const closeButton = registrarPacienteMessage.querySelector(".message-close");
        if (closeButton) {
          closeButton.addEventListener("click", () => {
            registrarPacienteMessage.className = "hidden";
          });
        }
      } else {
        registrarPacienteMessage.innerHTML = `
          <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          <div class="error-content">
            <p class="error-title">${escaparHtml(text)}</p>
            <p class="error-subtitle">El campo raza es opcional. El teléfono debe tener 10 dígitos.</p>
          </div>
        `;
        registrarPacienteMessage.className = "error-message";
      }
    }

    if (registrarPacienteForm) {
      registrarPacienteForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (!registrarPacienteMessage) return;

        registrarPacienteMessage.className = "hidden";
        registrarPacienteMessage.textContent = "";

        const nombreDueno = document.getElementById("nombreDueno").value.trim();
        const telefono = document.getElementById("telefono").value.trim();
        const correo = document.getElementById("correo").value.trim();
        const nombreMascota = document.getElementById("nombreMascota").value.trim();
        const especie = document.getElementById("especie").value.trim();
        const raza = document.getElementById("raza").value.trim();
        const edadValue = document.getElementById("edad").value.trim();
        const observaciones = document.getElementById("observaciones").value.trim();

        const camposObligatorios = [
          document.getElementById("nombreDueno"),
          document.getElementById("telefono"),
          document.getElementById("correo"),
          document.getElementById("nombreMascota"),
          document.getElementById("especie"),
          document.getElementById("edad"),
          document.getElementById("observaciones")
        ];
        camposObligatorios.forEach(campo => {
          const invalido = !campo.value.trim() || !campo.checkValidity();
          campo.classList.toggle("is-invalid", invalido);
        });

        if (camposObligatorios.some(campo =>
          !campo.value.trim() || !campo.checkValidity()
        )) {
          mostrarRegistrarPacienteMensaje(
            "Completa todos los campos obligatorios para guardar el paciente.",
            "error"
          );
          camposObligatorios.find(campo =>
            !campo.value.trim() || !campo.checkValidity()
          )?.focus();
          return;
        }

        const telefonoSoloDigitos = telefono.replace(/\D/g, "");
        const formatoTelefonoValido = /^[\d\s-]+$/.test(telefono);
        if (!formatoTelefonoValido || telefonoSoloDigitos.length !== 10) {
          document.getElementById("telefono").classList.add("is-invalid");
          mostrarRegistrarPacienteMensaje("El teléfono debe tener 10 dígitos.", "error");
          document.getElementById("telefono").focus();
          return;
        }

        const payload = {
          nombreDueno,
          telefono: telefonoSoloDigitos,
          correo,
          nombreMascota,
          especie,
          raza: raza || null,
          edad: Number(edadValue),
          observaciones
        };

        try {
          const response = await fetch("/api/recepcion/registrar-paciente", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify(payload)
          });

          if (!response.ok) {
            let errorMessage = "No se pudo registrar el cliente. Intenta nuevamente.";
            try {
              const data = await response.json();
              if (data && data.message) {
                errorMessage = data.message;
              } else if (data && data.error) {
                errorMessage = data.error;
              }
            } catch (error) {
              console.error("Error parsing response JSON:", error);
            }
            mostrarRegistrarPacienteMensaje(errorMessage, "error");
            return;
          }

          await response.json();
          mostrarRegistrarPacienteMensaje("", "success");
          registrarPacienteForm.reset();
        } catch (error) {
          console.error("Error al registrar paciente:", error);
          mostrarRegistrarPacienteMensaje("No se pudo registrar el cliente. Intenta nuevamente.", "error");
        }
      });

      ["nombreDueno", "telefono", "correo", "nombreMascota", "especie", "edad", "observaciones"]
        .forEach(id => {
          document.getElementById(id)?.addEventListener("input", event => {
            if (event.target.value.trim() && event.target.checkValidity()) {
              event.target.classList.remove("is-invalid");
            }
          });
        });

      registrarPacienteForm.addEventListener("reset", () => {
        registrarPacienteForm.querySelectorAll(".is-invalid")
          .forEach(campo => campo.classList.remove("is-invalid"));
      });
    }
  }

  /* =========================
     DASHBOARD VETERINARIO
  ========================= */

  if (page === "adminPacientesSupervision") {
    const search = document.getElementById("admin-patient-search");
    const list = document.getElementById("admin-patient-list");
    let pacientes = [];
    let pacienteSeleccionado = null;

    const camposPaciente = {
      nombre: document.getElementById("admin-patient-name"),
      subtitulo: document.getElementById("admin-patient-subtitle"),
      especie: document.getElementById("admin-patient-species"),
      raza: document.getElementById("admin-patient-breed"),
      edad: document.getElementById("admin-patient-age"),
      propietario: document.getElementById("admin-patient-owner"),
      telefono: document.getElementById("admin-patient-phone"),
      codigo: document.getElementById("admin-patient-code")
    };
    const recordStatus = document.getElementById("admin-record-status");
    const recordHistory = document.getElementById("admin-record-history");
    const recordDiagnosis = document.getElementById("admin-record-diagnosis");
    const recordTreatment = document.getElementById("admin-record-treatment");
    const recordVaccines = document.getElementById("admin-record-vaccines");

    function normalizarPaciente(valor) {
      return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("es");
    }

    function codigoPaciente(paciente) {
      return `PAC-${String(paciente.idMascota).padStart(4, "0")}`;
    }

    function renderizarPacientes(items) {
      if (!items.length) {
        list.innerHTML = `<div class="panel-empty-state">No se encontraron pacientes.</div>`;
        return;
      }

      list.innerHTML = items.map(paciente => `
        <button class="patient-mini-card admin-patient-option" type="button" data-patient-id="${paciente.idMascota}">
          <div class="patient-avatar">
            <i class="fa-solid fa-paw"></i>
          </div>
          <div>
            <h3>${escaparHtml(paciente.nombre || "Sin nombre")}</h3>
            <p>${escaparHtml(paciente.especie || "Sin especie")} · ${escaparHtml(paciente.raza || "Sin raza")}</p>
            <small>${escaparHtml(codigoPaciente(paciente))}</small>
          </div>
        </button>
      `).join("");

      list.querySelectorAll("[data-patient-id]").forEach(button => {
        button.addEventListener("click", () => {
          const paciente = pacientes.find(item =>
            Number(item.idMascota) === Number(button.dataset.patientId)
          );
          if (paciente) seleccionarPacienteAdministrador(paciente, button);
        });
      });
    }

    async function seleccionarPacienteAdministrador(paciente, button) {
      pacienteSeleccionado = paciente;
      list.querySelectorAll(".admin-patient-option")
        .forEach(item => item.classList.toggle("active-patient", item === button));

      camposPaciente.nombre.textContent = paciente.nombre || "Sin nombre";
      camposPaciente.subtitulo.textContent = `${paciente.especie || "Sin especie"} · ${paciente.raza || "Sin raza"}`;
      camposPaciente.especie.textContent = paciente.especie || "Sin información";
      camposPaciente.raza.textContent = paciente.raza || "Sin información";
      camposPaciente.edad.textContent = paciente.edad == null ? "Sin información" : `${paciente.edad} años`;
      camposPaciente.propietario.textContent = paciente.propietario || "Sin información";
      camposPaciente.telefono.textContent = paciente.telefono || "Sin teléfono";
      camposPaciente.codigo.textContent = codigoPaciente(paciente);
      recordStatus.textContent = "Cargando expediente...";

      try {
        const response = await fetch(
          `/api/admin/expedientes/mascota/${encodeURIComponent(paciente.idMascota)}`,
          { credentials: "include" }
        );
        if (!response.ok) throw new Error("No se pudo cargar el expediente.");
        const expediente = await response.json();
        recordStatus.textContent = expediente.idExpediente
          ? "Expediente registrado · Consulta de solo lectura"
          : "Sin expediente registrado · Consulta de solo lectura";
        recordHistory.textContent = expediente.historial || "Sin antecedentes registrados.";
        recordDiagnosis.textContent = expediente.diagnostico || "Sin diagnóstico registrado.";
        recordTreatment.textContent = expediente.tratamiento || "Sin tratamiento registrado.";
        const vacunas = Array.isArray(expediente.vacunas) ? expediente.vacunas : [];
        recordVaccines.innerHTML = vacunas.length
          ? vacunas.map(vacuna => `
              <div class="admin-vaccine-row">
                <strong>${escaparHtml(vacuna.nombre || "Vacuna")}</strong>
                <span>${escaparHtml(vacuna.fechaAplicacion || "Sin fecha")}</span>
              </div>
            `).join("")
          : "Sin vacunas registradas.";
      } catch (error) {
        console.error("Error al consultar expediente:", error);
        recordStatus.textContent = "No se pudo cargar el expediente.";
      }
    }

    function filtrarPacientesAdministrador() {
      const texto = normalizarPaciente(search.value.trim());
      const resultados = pacientes.filter(paciente => normalizarPaciente([
        paciente.nombre,
        paciente.especie,
        paciente.raza,
        paciente.propietario,
        paciente.telefono,
        codigoPaciente(paciente)
      ].join(" ")).includes(texto));
      renderizarPacientes(resultados);
    }

    search.addEventListener("input", filtrarPacientesAdministrador);

    fetch("/api/admin/pacientes", { credentials: "include" })
      .then(response => {
        if (response.status === 401 || response.status === 403) {
          window.location.href = "/login.html";
          return null;
        }
        if (!response.ok) throw new Error("No se pudieron cargar los pacientes.");
        return response.json();
      })
      .then(data => {
        if (!data) return;
        pacientes = Array.isArray(data) ? data : [];
        renderizarPacientes(pacientes);
        const primerBoton = list.querySelector("[data-patient-id]");
        if (pacientes.length && primerBoton) {
          seleccionarPacienteAdministrador(pacientes[0], primerBoton);
        }
      })
      .catch(error => {
        console.error("Error al cargar pacientes:", error);
        list.innerHTML = `<div class="panel-empty-state">No se pudieron cargar los pacientes.</div>`;
      });
  }

  if (page === "veterinarioDashboard") {
    cargarUsuarioLocal();

    const metricCitasHoy = document.getElementById("metric-citas-hoy");
    const metricPacientesAtendidos = document.getElementById("metric-pacientes-atendidos");
    const metricExpedientes = document.getElementById("metric-expedientes");
    const metricVacunas = document.getElementById("metric-vacunas");
    const patientMiniList = document.getElementById("patient-mini-list");
    const appointmentsList = document.getElementById("appointments-list");
    const patientName = document.getElementById("patient-name");
    const patientSpecie = document.getElementById("patient-specie");
    const patientEdad = document.getElementById("patient-edad");
    const patientRaza = document.getElementById("patient-raza");
    const patientOwner = document.getElementById("patient-owner");
    const patientPhone = document.getElementById("patient-phone");
    const patientCode = document.getElementById("patient-code");
    const patientAvatarIcon = document.getElementById("patient-avatar-icon");
    const patientStatus = document.getElementById("patient-status");
    const patientHistoryButton = document.getElementById("patient-history-button");
    const patientVaccineButton = document.getElementById("patient-vaccine-button");
    const recentVisitsCard = document.getElementById("recent-visits-card");
    const vaccinesCard = document.getElementById("vaccines-card");
    const notesCard = document.getElementById("notes-card");
    const vetAgendaMessage = document.getElementById("vet-agenda-message");
    const selectedRecordEmpty = document.getElementById("selected-record-empty");
    const selectedRecordContent = document.getElementById("selected-record-content");
    const recordActions = document.getElementById("record-actions");
    const recentPatientsBody = document.getElementById("recent-patients-body");

    let selectedPatient = null;
    let dashboardPatients = [];
    let dashboardAppointments = [];

    function showEmpty(container, text) {
      if (!container) return;
      container.innerHTML = `<div class="panel-empty-state">${escaparHtml(text)}</div>`;
    }

    function getPatientType(especie) {
      if (!especie) return "dog";
      const normalized = especie.toLowerCase();
      if (normalized.includes("gato") || normalized.includes("felino") || normalized.includes("felina")) {
        return "cat";
      }
      return "dog";
    }

    function getStatusClass(estado) {
      if (!estado) return "status-pending";
      if (/pendiente/i.test(estado)) return "status-pending";
      if (/en consulta|en_consulta|progreso/i.test(estado)) return "status-progress";
      if (/confirmada|completada|atendida/i.test(estado)) return "status-done";
      if (/rechazada|cancelada/i.test(estado)) return "status-cancelled";
      return "status-pending";
    }

    function llenarMetricas(datos) {
      const citasHoy = Number.isFinite(datos.totalCitasHoy) ? datos.totalCitasHoy : 0;
      const pacientesAtendidos = Number.isFinite(datos.pacientesAtendidos) ? datos.pacientesAtendidos : 0;
      const expedientesActualizados = Number.isFinite(datos.expedientesActualizados) ? datos.expedientesActualizados : 0;
      const vacunasAplicadas = Number.isFinite(datos.vacunasAplicadas) ? datos.vacunasAplicadas : 0;

      if (metricCitasHoy) metricCitasHoy.textContent = citasHoy;
      if (metricPacientesAtendidos) metricPacientesAtendidos.textContent = pacientesAtendidos;
      if (metricExpedientes) metricExpedientes.textContent = expedientesActualizados;
      if (metricVacunas) metricVacunas.textContent = vacunasAplicadas;
    }

    function renderPacientesRecientes(pacientes) {
      if (!recentPatientsBody) return;
      if (!Array.isArray(pacientes) || pacientes.length === 0) {
        recentPatientsBody.innerHTML = `
          <tr><td colspan="6" class="recent-patients-empty">
            <strong>No hay pacientes recientes asignados.</strong>
            <span>Cuando tengas citas o consultas registradas, los pacientes aparecerán aquí.</span>
          </td></tr>`;
        return;
      }
      recentPatientsBody.innerHTML = pacientes.map(paciente => {
        const idMascota = Number(paciente.idMascota);
        const estado = paciente.estado || "Activo";
        const estadoVisible = estado === "Confirmada" || estado === "PROGRAMADA" ? "Programada"
          : estado === "EN_ESPERA" ? "En espera"
          : estado === "EN_CONSULTA" ? "En consulta"
          : estado === "COMPLETADA" ? "Completada"
          : /cancelada|rechazada/i.test(estado) ? "Cancelada" : estado;
        const href = Number.isFinite(idMascota)
          ? `pacientes-veterinario.html?idMascota=${encodeURIComponent(idMascota)}`
          : "pacientes-veterinario.html";
        return `
          <tr>
            <td><strong class="patient-name-cell">${escaparHtml(paciente.mascota || "Sin mascota")}</strong></td>
            <td>${escaparHtml(paciente.propietario || "Sin propietario")}</td>
            <td>${escaparHtml(paciente.servicio || "Sin servicio")}</td>
            <td>${escaparHtml(formatearFecha(paciente.ultimaAtencion))}</td>
            <td><span class="status-badge ${getStatusClass(estado)}">${escaparHtml(estadoVisible)}</span></td>
            <td><a class="recent-record-link" href="${href}">Ver expediente</a></td>
          </tr>`;
      }).join("");
    }

    function renderPacienteLista(pacientes) {
      if (!patientMiniList) return;
      if (!Array.isArray(pacientes) || pacientes.length === 0) {
        showEmpty(patientMiniList, "No hay pacientes asignados.");
        return;
      }

      patientMiniList.innerHTML = pacientes.map(paciente => {
        const tipo = getPatientType(paciente.especie);
        const avatarClass = tipo === "cat" ? "cat-avatar" : "dog-avatar";
        const icon = tipo === "cat" ? "fa-cat" : "fa-dog";
        const nombre = paciente.nombre || "Paciente sin nombre";
        const especie = paciente.especie || "Sin información";
        const raza = paciente.raza || "Sin información";
        const idMascota = Number(paciente.idMascota);

        if (!Number.isFinite(idMascota)) {
          return `<div class="panel-empty-state">Paciente inválido</div>`;
        }

        return `
          <a href="#" class="patient-mini-card" data-id-mascota="${idMascota}" data-nombre="${escaparHtml(nombre)}" data-especie="${escaparHtml(especie)}" data-raza="${escaparHtml(raza)}" data-edad="${paciente.edad ?? ""}" data-propietario="${escaparHtml(paciente.propietario || "Sin información")}" data-telefono="${escaparHtml(paciente.telefono || "Sin teléfono")}">
            <div class="patient-avatar ${avatarClass}">
              <i class="fa-solid ${icon}"></i>
            </div>
            <div>
              <h3>${escaparHtml(nombre)}</h3>
              <p>${escaparHtml(especie)} · ${escaparHtml(raza)}</p>
            </div>
          </a>
        `;
      }).join("");

      const cards = Array.from(patientMiniList.querySelectorAll(".patient-mini-card"));
      cards.forEach(card => {
        card.addEventListener("click", event => {
          event.preventDefault();
          seleccionarPaciente(card);
        });
      });

      if (cards.length > 0) {
        seleccionarPaciente(cards[0]);
      }
    }

    function seleccionarPaciente(card) {
      if (!card) return;
      const idMascota = Number(card.dataset.idMascota);
      if (!Number.isFinite(idMascota)) {
        console.warn("idMascota inválido para paciente seleccionado", card.dataset.idMascota);
        return;
      }

      selectedPatient = {
        idMascota,
        nombre: card.dataset.nombre,
        especie: card.dataset.especie,
        raza: card.dataset.raza,
        edad: card.dataset.edad,
        propietario: card.dataset.propietario,
        telefono: card.dataset.telefono
      };

      patientMiniList.querySelectorAll(".patient-mini-card").forEach(item => item.classList.remove("active-patient"));
      card.classList.add("active-patient");
      actualizarPanelPaciente();
      cargarHistorialPaciente(idMascota);
    }

    function actualizarPanelPaciente() {
      if (!selectedPatient) {
        patientName.textContent = "Selecciona un paciente";
        patientSpecie.textContent = "Esperando selección";
        patientEdad.textContent = "—";
        patientRaza.textContent = "—";
        patientOwner.textContent = "—";
        patientPhone.textContent = "—";
        patientCode.textContent = "—";
        patientStatus.textContent = "Activo";
        patientHistoryButton.setAttribute("href", "#");
        patientVaccineButton.setAttribute("href", "#");
        showEmpty(recentVisitsCard, "Selecciona un paciente para ver sus visitas.");
        showEmpty(vaccinesCard, "Selecciona un paciente para ver sus vacunas.");
        showEmpty(notesCard, "Selecciona un paciente para ver sus notas médicas.");
        return;
      }

      const paciente = selectedPatient;
      patientName.textContent = paciente.nombre || "Paciente sin nombre";
      patientSpecie.textContent = `${paciente.especie || "Sin información"} • ${paciente.raza || "Sin información"}`;
      patientEdad.textContent = paciente.edad ? `${paciente.edad} años` : "—";
      patientRaza.textContent = paciente.raza || "—";
      patientOwner.textContent = paciente.propietario || "—";
      patientPhone.textContent = paciente.telefono || "—";
      patientCode.textContent = `PAC-000${paciente.idMascota}`;
      patientStatus.textContent = "Activo";
      patientAvatarIcon.className = `fa-solid ${getPatientType(paciente.especie) === "cat" ? "fa-cat" : "fa-dog"}`;

      patientHistoryButton.setAttribute("href", "#");
      patientVaccineButton.setAttribute("href", `pacientes-veterinario.html?idMascota=${encodeURIComponent(paciente.idMascota)}#vacunas`);
      patientVaccineButton.dataset.idMascota = paciente.idMascota;
    }

    function renderAppointments(citas) {
      if (!appointmentsList) return;
      if (!Array.isArray(citas) || citas.length === 0) {
        showEmpty(appointmentsList, "No tienes citas asignadas para hoy.");
        return;
      }

      const citasOrdenadas = citas
        .filter(cita => !/^pendiente$/i.test(cita.estado || ""))
        .sort((a, b) =>
        String(a.hora || "23:59").localeCompare(String(b.hora || "23:59"))
      );

      if (citasOrdenadas.length === 0) {
        showEmpty(appointmentsList, "No tienes citas asignadas para hoy.");
        return;
      }

      appointmentsList.innerHTML = citasOrdenadas.map(cita => {
        const hora = cita.hora || "Sin hora";
        const nombreMascota = cita.mascota || "Sin mascota";
        const servicio = cita.servicio || "Sin servicio registrado";
        const propietario = cita.propietario || "Sin propietario";
        const estado = cita.estado || "Pendiente";
        const estadoVisible = estado === "Confirmada" || estado === "PROGRAMADA" ? "Programada"
          : estado === "EN_ESPERA" ? "En espera"
          : estado === "EN_CONSULTA" ? "En consulta"
          : estado === "COMPLETADA" ? "Completada" : estado;
        const statusClass = getStatusClass(estado);
        const idMascota = Number(cita.idMascota);
        const accion = estado === "EN_ESPERA"
          ? `<button class="btn btn-primary vet-state-action" data-id="${cita.idCita}" data-action="iniciar-consulta">Iniciar consulta</button>`
          : estado === "EN_CONSULTA"
            ? `<button class="btn btn-primary open-record-action" data-patient-id="${idMascota}">Abrir expediente</button>`
            : estado === "COMPLETADA" || estado === "Completada"
              ? `<span class="table-link">Finalizada</span>`
              : /cancelada|rechazada/i.test(estado)
                ? `<span class="table-link is-muted">Cancelada</span>`
                : `<span class="table-link is-muted">Pendiente</span>`;
        return `
          <article class="appointment-row" data-patient-id="${Number.isFinite(idMascota) ? idMascota : ""}" tabindex="0">
            <div class="time-box">${escaparHtml(hora)}</div>
            <div>
              <h3>${escaparHtml(nombreMascota)}</h3>
              <p>${escaparHtml(servicio)} · ${escaparHtml(propietario)}</p>
            </div>
            <span class="status-badge ${statusClass}">${escaparHtml(estadoVisible)}</span>
            ${accion}
          </article>
        `;
      }).join("");
    }

    appointmentsList?.addEventListener("click", async event => {
      const recordButton = event.target.closest(".open-record-action");
      if (recordButton) {
        await cargarExpedienteSeleccionado(Number(recordButton.dataset.patientId));
        return;
      }
      const button = event.target.closest(".vet-state-action");
      if (!button) {
        const row = event.target.closest(".appointment-row[data-patient-id]");
        const idMascota = Number(row?.dataset.patientId);
        if (Number.isFinite(idMascota) && idMascota > 0) await cargarExpedienteSeleccionado(idMascota);
        return;
      }
      button.disabled = true;
      try {
        const response = await fetch(`/api/veterinario/citas/${button.dataset.id}/${button.dataset.action}`, {
          method: "PUT", credentials: "include"
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || "No se pudo actualizar la cita.");
        if (vetAgendaMessage) {
          vetAgendaMessage.textContent = button.dataset.action === "iniciar-consulta"
            ? "Consulta iniciada correctamente." : "Consulta finalizada correctamente.";
          vetAgendaMessage.className = "dashboard-error-message is-success";
          window.setTimeout(() => vetAgendaMessage.className = "hidden", 3500);
        }
        cargarDashboardVeterinario();
      } catch (error) {
        if (vetAgendaMessage) {
          vetAgendaMessage.textContent = error.message;
          vetAgendaMessage.className = "dashboard-error-message";
        }
        button.disabled = false;
      }
    });

    async function cargarExpedienteSeleccionado(idMascota) {
      if (!Number.isFinite(idMascota) || idMascota <= 0) return;
      const cita = dashboardAppointments.find(item => Number(item.idMascota) === idMascota);
      const paciente = dashboardPatients.find(item => Number(item.idMascota) === idMascota);
      if (selectedRecordEmpty) {
        selectedRecordEmpty.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><p>Cargando expediente clínico...</p>`;
        selectedRecordEmpty.hidden = false;
      }
      if (selectedRecordContent) selectedRecordContent.hidden = true;
      if (recordActions) recordActions.hidden = true;
      try {
        const response = await fetch(`/api/expedientes/mascota/${encodeURIComponent(idMascota)}`, {
          credentials: "include"
        });
        const expediente = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(expediente.message || "No se pudo cargar el expediente clínico.");
        asignarTexto("record-pet", expediente.mascota || cita?.mascota || paciente?.nombre || "Sin información");
        asignarTexto("record-owner", cita?.propietario || paciente?.propietario || "Sin información");
        asignarTexto("record-species", expediente.especie || paciente?.especie || "Sin información");
        asignarTexto("record-breed", expediente.raza || paciente?.raza || "Sin información");
        asignarTexto("record-age", paciente?.edad ? `${paciente.edad} años` : "Sin información");
        asignarTexto("record-diagnosis", expediente.diagnostico || "Sin diagnóstico registrado.");
        asignarTexto("record-treatment", expediente.tratamiento || "Sin tratamiento registrado.");
        asignarTexto("record-notes", expediente.historial || "Sin notas registradas.");
        const baseHref = `pacientes-veterinario.html?idMascota=${encodeURIComponent(idMascota)}`;
        const noteAction = document.getElementById("add-note-action");
        const diagnosisAction = document.getElementById("diagnosis-action");
        const vaccineAction = document.getElementById("vaccine-action");
        if (noteAction) noteAction.href = `${baseHref}#observaciones`;
        if (diagnosisAction) diagnosisAction.href = `${baseHref}#diagnostico`;
        if (vaccineAction) vaccineAction.href = `${baseHref}#vacunas`;
        if (selectedRecordEmpty) selectedRecordEmpty.hidden = true;
        if (selectedRecordContent) selectedRecordContent.hidden = false;
        if (recordActions) recordActions.hidden = false;
        if (vetAgendaMessage) {
          vetAgendaMessage.textContent = "Expediente cargado correctamente.";
          vetAgendaMessage.className = "dashboard-error-message is-success";
          window.setTimeout(() => vetAgendaMessage.className = "hidden", 3500);
        }
        document.querySelector(".selected-record-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (error) {
        if (selectedRecordEmpty) {
          selectedRecordEmpty.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i><p>${escaparHtml(error.message)}</p>`;
        }
      }
    }

    function cargarHistorialPaciente(idMascota) {
      if (!idMascota || !Number.isFinite(Number(idMascota))) {
        showEmpty(recentVisitsCard, "Aún no hay historial clínico registrado para este paciente.");
        showEmpty(vaccinesCard, "Aún no hay vacunas registradas para este paciente.");
        showEmpty(notesCard, "Aún no hay historial clínico registrado para este paciente.");
        return;
      }

      showEmpty(recentVisitsCard, "Cargando historial clínico...");
      showEmpty(vaccinesCard, "Cargando historial clínico...");
      showEmpty(notesCard, "Cargando historial clínico...");

      fetch(`/api/expedientes/mascota/${encodeURIComponent(idMascota)}`, {
        credentials: "include"
      })
        .then(response => {
          if (!response.ok) {
            if (response.status === 401) {
              throw new Error("Debes iniciar sesión como veterinario.");
            }
            if (response.status === 403) {
              throw new Error("No tienes permisos para ver esta información.");
            }
            throw new Error("No se pudo cargar el historial clínico.");
          }
          return response.json();
        })
        .then(data => {
          const historial = data.historial || "Aún no hay historial clínico registrado para este paciente.";
          const diagnostico = data.diagnostico ? `<strong>Diagnóstico:</strong> ${escaparHtml(data.diagnostico)}` : "";
          const tratamiento = data.tratamiento ? `<strong>Tratamiento:</strong> ${escaparHtml(data.tratamiento)}` : "";

          recentVisitsCard.innerHTML = `<div><p>${escaparHtml(historial)}</p></div>`;

          if (Array.isArray(data.vacunas) && data.vacunas.length > 0) {
            vaccinesCard.innerHTML = data.vacunas.map(vacuna => `
              <p class="success-line">
                <i class="fa-solid fa-check"></i>
                ${escaparHtml(vacuna.nombre || "Vacuna")}
                <span>(${escaparHtml(vacuna.fechaAplicacion || "Sin fecha")})</span>
              </p>
            `).join("");
          } else {
            showEmpty(vaccinesCard, "Aún no hay vacunas registradas para este paciente.");
          }

          notesCard.innerHTML = `
            <p>${historial}</p>
            ${diagnostico ? `<p>${diagnostico}</p>` : ""}
            ${tratamiento ? `<p>${tratamiento}</p>` : ""}
          `;
        })
        .catch(error => {
          console.error("Error al cargar historial de paciente:", error);
          showEmpty(recentVisitsCard, "Aún no hay historial clínico registrado para este paciente.");
          showEmpty(vaccinesCard, "Aún no hay vacunas registradas para este paciente.");
          showEmpty(notesCard, "Aún no hay historial clínico registrado para este paciente.");
        });
    }

    function cargarDashboardVeterinario() {
      if (patientMiniList) {
        showEmpty(patientMiniList, "Cargando pacientes...");
      }
      if (appointmentsList) {
        showEmpty(appointmentsList, "Cargando agenda de hoy...");
      }

      fetch("/api/veterinario/dashboard", {
        credentials: "include"
      })
        .then(response => {
          if (!response.ok) {
            if (response.status === 401) {
              throw new Error("Debes iniciar sesión como veterinario.");
            }
            if (response.status === 403) {
              throw new Error("No tienes permisos para ver esta información.");
            }
            throw new Error("No se pudo cargar el dashboard veterinario.");
          }
          return response.json();
        })
        .then(data => {
          llenarMetricas(data);
          dashboardPatients = Array.isArray(data.pacientes) ? data.pacientes : [];
          dashboardAppointments = Array.isArray(data.citasHoy) ? data.citasHoy : [];
          renderPacienteLista(data.pacientes || []);
          renderAppointments(data.citasHoy || []);
          renderPacientesRecientes(data.pacientesRecientes || []);
        })
        .catch(error => {
          console.error("Error al cargar dashboard veterinario:", error);
          llenarMetricas({
            totalCitasHoy: 0,
            pacientesAtendidos: 0,
            expedientesActualizados: 0,
            vacunasAplicadas: 0
          });
          showEmpty(patientMiniList, error.message || "No hay pacientes asignados.");
          showEmpty(appointmentsList, "No tienes citas asignadas para hoy.");
          showEmpty(recentVisitsCard, "Selecciona un paciente para ver sus visitas.");
          showEmpty(vaccinesCard, "Selecciona un paciente para ver sus vacunas.");
          showEmpty(notesCard, "Selecciona un paciente para ver sus notas médicas.");
          renderPacientesRecientes([]);
        });
    }

    if (patientHistoryButton) {
      patientHistoryButton.addEventListener("click", event => {
        event.preventDefault();
        if (!selectedPatient || !selectedPatient.idMascota) {
          showEmpty(recentVisitsCard, "Selecciona un paciente para consultar su historial.");
          return;
        }
        cargarHistorialPaciente(selectedPatient.idMascota);
      });
    }

    cargarDashboardVeterinario();
  }

  /* =========================
     PACIENTES VETERINARIO
  ========================= */

  if (page === "veterinarioPacientes") {
    const patientList = document.getElementById("patient-list");
    const historyButton = document.getElementById("history-button");
    const historyError = document.getElementById("history-error");
    const historyModalOverlay = document.getElementById("history-modal-overlay");
    const historyModalClose = document.getElementById("history-modal-close");
    const historyCloseBtn = document.getElementById("history-close-btn");
    const historyModalTitle = document.getElementById("history-modal-title");
    const historyModalSubtitle = document.getElementById("history-modal-subtitle");
    const historyOwner = document.getElementById("history-owner");
    const historySpecies = document.getElementById("history-species");
    const historyVisits = document.getElementById("history-visits");
    const historyVaccines = document.getElementById("history-vaccines");
    const historyNotes = document.getElementById("history-notes");
    const historyEditLink = document.getElementById("history-edit-link");
    const editExpedienteLink = document.getElementById("edit-expediente-link");
    const applyVaccineLink = document.getElementById("apply-vaccine-link");
    const recordPetName = document.getElementById("record-pet-name");
    const recordPetSpecies = document.getElementById("record-pet-species");
    const recordAge = document.getElementById("record-age");
    const recordOwner = document.getElementById("record-owner");
    const recordPhone = document.getElementById("record-phone");
    const recordPhotoIcon = document.querySelector(".record-photo i");

    let selectedPatient = null;
    let patientItems = [];

    function getPatientType(especie) {
      if (!especie) return "dog";
      const normalized = especie.toLowerCase();
      if (normalized.includes("gato") || normalized.includes("felino") || normalized.includes("felina")) {
        return "cat";
      }
      return "dog";
    }

    function showPatientMessage(message, type) {
      if (!patientList) return;
      const className = type === "error" ? "patient-error" : "patient-empty";
      patientList.innerHTML = `<div class="${className}">${message}</div>`;
      patientItems = [];
    }

    function renderPatientList(patients) {
      if (!patientList) return;
      if (!Array.isArray(patients) || patients.length === 0) {
        showPatientMessage("No tienes pacientes asignados por el momento.", "empty");
        return;
      }

      patientList.innerHTML = patients.map(p => {
        const especie = p.especie || "Sin información";
        const raza = p.raza || "Sin información";
        const tipo = getPatientType(especie);
        const avatarClass = tipo === "cat" ? "cat-avatar" : "dog-avatar";
        const iconClass = tipo === "cat" ? "fa-cat" : "fa-dog";

        return `
          <article class="patient-item" data-mascota-id="${p.idMascota}"
                   data-mascota-name="${p.nombre || "Sin nombre"}"
                   data-mascota-species="${especie}"
                   data-patient-owner="${p.propietario}"
                   data-patient-phone="${p.telefono}"
                   data-patient-age="${p.edad || ""}"
                   data-patient-type="${tipo}">
            <div class="patient-avatar ${avatarClass}">
              <i class="fa-solid ${iconClass}"></i>
            </div>
            <div>
              <h3>${p.nombre || "Paciente sin nombre"} <span>(${raza})</span></h3>
              <p>${p.propietario} • ${p.telefono}</p>
            </div>
          </article>
        `;
      }).join("");

      patientItems = Array.from(patientList.querySelectorAll(".patient-item"));
      patientItems.forEach(item => {
        item.addEventListener("click", () => {
          clearHistoryError();
          markActivePatient(item);
        });
      });

      if (patientItems.length > 0) {
        markActivePatient(patientItems[0]);
      }
    }

    function getPatientLoadMessage(status) {
      if (status === 401) return "Debes iniciar sesión para consultar pacientes.";
      if (status === 403) return "No tienes permisos para consultar pacientes.";
      if (status === 404) return "No se encontró el endpoint de pacientes.";
      if (status >= 500) return "Error interno al cargar pacientes.";
      return "No se pudieron cargar los pacientes.";
    }

    async function fetchPatients() {
      if (!patientList) return;
      showPatientMessage("Cargando pacientes...", "empty");

      try {
        const response = await fetch("/api/veterinario/pacientes", {
          credentials: "same-origin"
        });

        if (!response.ok) {
          const errorText = getPatientLoadMessage(response.status);
          console.warn("Carga de pacientes fallida:", response.status, response.statusText);
          showPatientMessage(errorText, "error");
          return;
        }

        const data = await response.json();
        renderPatientList(data);
      } catch (error) {
        console.error("Error al cargar pacientes:", error);
        showPatientMessage("No se pudieron cargar los pacientes.", "error");
      }
    }

    function clearHistoryError() {
      if (!historyError) return;
      historyError.classList.add("hidden");
      historyError.innerHTML = "";
    }

    function showHistoryError(message) {
      if (!historyError) return;
      historyError.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i><span>${message}</span>`;
      historyError.classList.remove("hidden");
    }

    function closeHistoryModal() {
      if (!historyModalOverlay) return;
      historyModalOverlay.classList.add("hidden");
    }

    function openHistoryModal() {
      if (!historyModalOverlay) return;
      historyModalOverlay.classList.remove("hidden");
    }

    function setPatientDetails(item) {
      if (!item) return;

      const idMascota = item.dataset.mascotaId;
      const nombre = item.dataset.mascotaName;
      const especie = item.dataset.mascotaSpecies;
      const propietario = item.dataset.patientOwner;
      const type = item.dataset.patientType;

      selectedPatient = {
        id: idMascota,
        nombre,
        especie,
        propietario,
        type
      };

      recordPetName.innerHTML = `${nombre} <i class="fa-solid fa-circle-check verified-icon"></i>`;
      recordPetSpecies.textContent = `${type === "cat" ? "Gato" : "Perro"} • ${especie}`;
      if (recordPhotoIcon) {
        recordPhotoIcon.className = `fa-solid ${type === "cat" ? "fa-cat" : "fa-dog"}`;
      }
      if (recordAge) {
        recordAge.textContent = item.dataset.patientAge ? `${item.dataset.patientAge} años` : "Sin información";
      }
      if (recordOwner) {
        recordOwner.textContent = propietario || "Sin información";
      }
      if (recordPhone) {
        recordPhone.textContent = item.dataset.patientPhone || "Sin teléfono";
      }

      if (editExpedienteLink) {
        editExpedienteLink.href = `pacientes-veterinario.html?idMascota=${encodeURIComponent(idMascota)}`;
      }
      if (applyVaccineLink) {
        applyVaccineLink.href = `pacientes-veterinario.html?idMascota=${encodeURIComponent(idMascota)}#vacunas`;
      }
      if (historyEditLink) {
        historyEditLink.href = `pacientes-veterinario.html?idMascota=${encodeURIComponent(idMascota)}`;
      }
    }

    function markActivePatient(item) {
      patientItems.forEach(p => p.classList.remove("active-patient"));
      if (item) {
        item.classList.add("active-patient");
        setPatientDetails(item);
      }
    }

    function renderHistoryList(container, items, emptyText) {
      if (!container) return;
      if (!Array.isArray(items) || !items.length) {
        container.innerHTML = `<div class="history-item"><span>${emptyText}</span></div>`;
        return;
      }

      container.innerHTML = items.map(item => {
        const label = item.label ? item.label : item.nombre ? item.nombre : "Registro";
        const detail = item.detail ? item.detail : item.fechaAplicacion ? item.fechaAplicacion : "";
        const extra = item.extra ? item.extra : item.proximaAplicacion ? item.proximaAplicacion : "";

        return `
          <div class="history-item">
            <strong>${label}</strong>
            <span>${detail}${extra ? ` • Próxima dosis: ${extra}` : ""}</span>
          </div>
        `;
      }).join("");
    }

    function renderHistory(data) {
      if (!selectedPatient) return;
      historyModalTitle.textContent = selectedPatient.nombre;
      historyModalSubtitle.textContent = `${selectedPatient.type === "cat" ? "Gato" : "Perro"} • ${selectedPatient.especie}`;
      historyOwner.textContent = selectedPatient.propietario;
      historySpecies.textContent = `${selectedPatient.type === "cat" ? "Gato" : "Perro"} • ${selectedPatient.especie}`;

      const visitas = [];
      if (data && data.historial) {
        visitas.push({
          label: "Registro",
          detail: data.historial
        });
      }
      renderHistoryList(historyVisits, visitas, "Aún no hay registros de visitas recientes.");

      const vacunas = Array.isArray(data?.vacunas) ? data.vacunas.map(v => ({
        label: v.nombre || "Vacuna",
        detail: v.fechaAplicacion ? `Aplicada el ${v.fechaAplicacion}` : "Fecha no disponible",
        extra: v.proximaAplicacion || ""
      })) : [];
      renderHistoryList(historyVaccines, vacunas, "Aún no hay vacunas registradas para este paciente.");

      const notas = [];
      if (data && data.historial) {
        notas.push(`Historial: ${data.historial}`);
      }
      if (data && data.diagnostico) {
        notas.push(`Diagnóstico: ${data.diagnostico}`);
      }
      if (data && data.tratamiento) {
        notas.push(`Tratamiento: ${data.tratamiento}`);
      }

      historyNotes.textContent = notas.length ? notas.join("\n\n") : "Aún no hay historial clínico registrado para este paciente.";
    }

    function getSelectedPatient() {
      if (selectedPatient) return selectedPatient;

      const activeItem = patientItems.find(item => item.classList.contains("active-patient"));
      if (!activeItem) return null;

      return {
        id: activeItem.dataset.mascotaId,
        nombre: activeItem.dataset.mascotaName,
        especie: activeItem.dataset.mascotaSpecies,
        propietario: activeItem.dataset.patientOwner,
        type: activeItem.dataset.patientType
      };
    }

    async function initializePatients() {
      await fetchPatients();
    }

    if (patientItems.length > 0) {
      const active = patientItems.find(item => item.classList.contains("active-patient"));
      if (active) {
        markActivePatient(active);
      } else {
        markActivePatient(patientItems[0]);
      }
    }

    initializePatients();

    patientItems.forEach(item => {
      item.addEventListener("click", () => {
        clearHistoryError();
        markActivePatient(item);
      });
    });

    if (historyButton) {
      historyButton.addEventListener("click", async () => {
        clearHistoryError();
        const active = getSelectedPatient();
        if (!active || !active.id) {
          showHistoryError("Selecciona un paciente para consultar su historial.");
          return;
        }

        try {
          const response = await fetch(`/api/expedientes/mascota/${encodeURIComponent(active.id)}`, {
            credentials: "same-origin"
          });

          if (!response.ok) {
            throw new Error(`status-${response.status}`);
          }

          const data = await response.json();
          renderHistory(data);
          openHistoryModal();
        } catch (error) {
          showHistoryError("No se pudo cargar el historial clínico.");
        }
      });
    }

    const closeButtons = [historyModalClose, historyCloseBtn];
    closeButtons.forEach(button => {
      if (button) {
        button.addEventListener("click", closeHistoryModal);
      }
    });

    if (historyModalOverlay) {
      historyModalOverlay.addEventListener("click", event => {
        if (event.target === historyModalOverlay) {
          closeHistoryModal();
        }
      });
    }
  }

  /* =========================
     EXPEDIENTE VETERINARIO
  ========================= */

  if (page === "veterinarioExpediente") {
    const params = new URLSearchParams(window.location.search);
    const idMascota = params.get("idMascota");

    if (idMascota) {
      fetch(`/api/expedientes/mascota/${encodeURIComponent(idMascota)}`)
        .then(res => res.ok ? res.json() : null)
        .then(expediente => {
          if (!expediente || !Array.isArray(expediente.vacunas)) return;

          const tbody = document.getElementById("vaccines-body");
          if (!tbody) return;

          tbody.innerHTML = "";

          expediente.vacunas.forEach(v => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
              <td>${v.nombre}</td>
              <td>${v.fechaAplicacion}</td>
              <td>${v.proximaAplicacion || "-"}</td>
            `;
            tbody.appendChild(tr);
          });
        })
        .catch(() => {});
    } else {
      // Pendiente conectar con backend
    }

    const expedienteForm = document.getElementById("expediente-form");
    const expedienteMessage = document.getElementById("expediente-message");
    let expedienteTimeout = null;

    function hideExpedienteMessage() {
      if (!expedienteMessage) return;
      expedienteMessage.classList.add("hidden");
      expedienteMessage.innerHTML = "";
      if (expedienteTimeout) {
        clearTimeout(expedienteTimeout);
        expedienteTimeout = null;
      }
    }

    function showExpedienteMessage() {
      if (!expedienteMessage) return;

      expedienteMessage.innerHTML = `
        <span class="expediente-toast-icon">
          <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
        </span>
        <div class="expediente-toast-content">
          <h4>Expediente guardado correctamente</h4>
          <p>Los cambios del expediente se registraron con éxito.</p>
        </div>
        <button type="button" class="expediente-toast-close" aria-label="Cerrar notificación">&times;</button>
      `;

      expedienteMessage.classList.remove("hidden");

      const closeButton = expedienteMessage.querySelector(".expediente-toast-close");
      if (closeButton) {
        closeButton.addEventListener("click", hideExpedienteMessage);
      }

      expedienteTimeout = setTimeout(hideExpedienteMessage, 4500);
    }

    const expedienteError = document.getElementById("expediente-error");

    function clearValidation() {
      if (!expedienteError) return;
      expedienteError.classList.add("hidden");
      expedienteError.innerHTML = "";
      expedienteForm.querySelectorAll(".field-invalid").forEach(field => {
        field.classList.remove("field-invalid");
      });
    }

    function showValidationError() {
      if (!expedienteError) return;
      expedienteError.innerHTML = `
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
        <p>Completa todos los campos obligatorios antes de guardar el expediente.</p>
      `;
      expedienteError.classList.remove("hidden");
    }

    function markInvalid(field) {
      if (!field) return;
      field.classList.add("field-invalid");
    }

    function validateExpedienteForm() {
      clearValidation();

      const requiredFields = [
        document.getElementById("motivoConsulta"),
        document.getElementById("peso"),
        document.getElementById("temperatura"),
        document.getElementById("estadoGeneral"),
        document.getElementById("observaciones"),
        document.getElementById("diagnostico"),
        document.getElementById("tratamiento")
      ];

      let valid = true;
      requiredFields.forEach(field => {
        if (!field || !field.value.trim()) {
          markInvalid(field);
          valid = false;
        }
      });

      const nombreVacuna = document.getElementById("nombreVacuna");
      const fechaAplicacion = document.getElementById("fechaAplicacion");
      const proximaAplicacion = document.getElementById("proximaAplicacion");

      const vacunaFilled = nombreVacuna && nombreVacuna.value.trim();
      const fechaFilled = fechaAplicacion && fechaAplicacion.value;
      const proximaFilled = proximaAplicacion && proximaAplicacion.value;

      const anyVacunaField = vacunaFilled || fechaFilled || proximaFilled;
      if (anyVacunaField) {
        if (!vacunaFilled) {
          markInvalid(nombreVacuna);
          valid = false;
        }
        if (!fechaFilled) {
          markInvalid(fechaAplicacion);
          valid = false;
        }
        if (!proximaFilled) {
          markInvalid(proximaAplicacion);
          valid = false;
        }
      }

      if (!valid) {
        showValidationError();
      }

      return valid;
    }

    if (expedienteForm) {
      expedienteForm.addEventListener("submit", event => {
        event.preventDefault();
        clearValidation();

        if (!validateExpedienteForm()) {
          return;
        }

        showExpedienteMessage();
      });
    }
  }

  /* =========================
     REPORTES ADMIN
  ========================= */

  if (page === "adminReportes") {
    cargarUsuarioLocal();

    const opcionesReporte = [...document.querySelectorAll("[data-report]")];
    const reporteTitulo = document.getElementById("report-title");
    const reporteSubtitulo = document.getElementById("report-subtitle");
    const reporteIcono = document.querySelector(".report-main-icon i");
    const reportePeriodo = document.getElementById("report-period");
    const reporteAutor = document.getElementById("report-author");
    const reporteActualizado = document.getElementById("report-updated");
    const reporteEstado = document.getElementById("report-status");
    const reporteMensaje = document.getElementById("report-error-message");
    const tarjetasMetricas = [...document.querySelectorAll("#report-metrics .metric-card")];
    const reporteBarras = document.getElementById("report-bars");
    const reporteLista = document.getElementById("service-list");
    const reporteObservacion = document.getElementById("report-summary-text");
    const barrasTitulo = document.getElementById("bars-title");
    const listaTitulo = document.getElementById("list-title");
    const actualizarReporteBtn = document.getElementById("refresh-report");
    let tipoReporteActual = "citas";
    let temporizadorMensaje;

    const iconosReporte = {
      calendar: "fa-calendar-check",
      paw: "fa-paw",
      stethoscope: "fa-stethoscope",
      users: "fa-users-gear",
      notes: "fa-notes-medical"
    };

    function mostrarMensajeReporte(texto, esError = false) {
      if (!reporteMensaje) return;
      clearTimeout(temporizadorMensaje);
      reporteMensaje.textContent = texto;
      reporteMensaje.className = esError
        ? "report-error-message"
        : "report-error-message report-success-message";
      temporizadorMensaje = setTimeout(() => {
        reporteMensaje.classList.add("hidden");
      }, 3500);
    }

    function renderizarMetricas(metricas) {
      tarjetasMetricas.forEach((tarjeta, indice) => {
        const metrica = metricas[indice] || { titulo: "Sin datos", valor: 0, descripcion: "" };
        tarjeta.querySelector(".metric-title").textContent = metrica.titulo;
        tarjeta.querySelector("strong").textContent = String(metrica.valor ?? 0);
        tarjeta.querySelector(".metric-description").textContent = metrica.descripcion || "";
      });
    }

    function renderizarBarras(barras) {
      if (!reporteBarras) return;
      const maximo = Math.max(0, ...barras.map(barra => Number(barra.valor) || 0));
      reporteBarras.innerHTML = barras.length
        ? barras.map(barra => {
            const valor = Number(barra.valor) || 0;
            const porcentaje = maximo > 0 ? Math.round((valor / maximo) * 100) : 0;
            const comentarios = tipoReporteActual === "servicios"
              ? `
                  <div class="service-comments">
                    <p><strong>Recepción:</strong> ${escaparHtml(barra.comentarioRecepcion || "Sin comentarios registrados.")}</p>
                    <p><strong>Solicitante:</strong> ${escaparHtml(barra.comentarioSolicitante || "Sin comentarios registrados.")}</p>
                  </div>
                `
              : "";
            return `
              <div class="bar-item service-distribution-item">
                <div class="service-distribution-header">
                  <span>${escaparHtml(barra.nombre)}</span>
                  <strong>${valor}</strong>
                </div>
                <div class="bar-track">
                  <div class="bar-fill bar-confirmed" style="width: ${porcentaje}%"></div>
                </div>
                ${comentarios}
              </div>
            `;
          }).join("")
        : `<div class="service-empty">${mensajeVacioReporte()}</div>`;
    }

    function renderizarLista(lista) {
      if (!reporteLista) return;
      reporteLista.innerHTML = lista.length
        ? lista.map(itemReporte => `
            <div class="service-item">
              <i class="fa-solid fa-chart-simple"></i>
              <div>
                <strong>${escaparHtml(itemReporte.titulo)}</strong>
                <small>${escaparHtml(itemReporte.descripcion || "")}</small>
              </div>
            </div>
          `).join("")
        : `<div class="service-empty">${mensajeVacioReporte()}</div>`;
    }

    function mensajeVacioReporte() {
      if (tipoReporteActual === "servicios") return "No hay servicios registrados.";
      if (tipoReporteActual === "pacientes") return "No hay pacientes registrados.";
      if (tipoReporteActual === "usuarios") return "No hay usuarios registrados.";
      if (tipoReporteActual === "actividad") return "No hay actividad clínica registrada.";
      return "No hay citas registradas.";
    }

    function mostrarCargaReporte() {
      renderizarMetricas([]);
      if (reporteBarras) {
        reporteBarras.innerHTML = `<div class="service-empty">Cargando distribución...</div>`;
      }
      if (reporteLista) {
        reporteLista.innerHTML = `<div class="service-empty">Cargando información...</div>`;
      }
      if (reporteObservacion) {
        reporteObservacion.textContent = "Cargando observaciones...";
      }
    }

    function renderizarReporte(reporte) {
      reporteTitulo.childNodes[0].nodeValue = reporte.titulo + " ";
      reporteSubtitulo.textContent = reporte.subtitulo;
      reporteIcono.className = `fa-solid ${iconosReporte[reporte.icono] || "fa-chart-pie"}`;
      reportePeriodo.textContent = new Intl.DateTimeFormat("es-MX", {
        month: "long",
        year: "numeric"
      }).format(new Date());
      reporteAutor.textContent = reporte.generadoPor || "Administrador";
      reporteActualizado.textContent = new Intl.DateTimeFormat("es-MX", {
        dateStyle: "short",
        timeStyle: "short"
      }).format(new Date());
      reporteEstado.textContent = "Disponible";
      reporteEstado.className = "status-ready";
      barrasTitulo.lastChild.textContent = tipoReporteActual === "citas"
        ? " Citas por estado" : " Distribución";
      listaTitulo.lastChild.textContent = tipoReporteActual === "servicios" || tipoReporteActual === "citas"
        ? " Servicios más solicitados" : " Resumen de datos";
      renderizarMetricas(reporte.metricas || []);
      renderizarBarras(reporte.barras || []);
      renderizarLista(reporte.lista || []);
      reporteObservacion.textContent = (reporte.observaciones || [])[0]
        || "No hay observaciones disponibles.";
    }

    async function cargarReporte(tipo, mostrarConfirmacion = false) {
      tipoReporteActual = tipo;
      clearTimeout(temporizadorMensaje);
      if (reporteMensaje) {
        reporteMensaje.classList.add("hidden");
        reporteMensaje.textContent = "";
      }
      opcionesReporte.forEach(opcion => {
        opcion.classList.toggle("active-report", opcion.dataset.report === tipo);
      });
      mostrarCargaReporte();
      actualizarReporteBtn.disabled = true;

      try {
        const response = await fetch(`/api/admin/reportes/datos/${encodeURIComponent(tipo)}`, {
          credentials: "include",
          cache: "no-store"
        });
        if (response.status === 401 || response.status === 403) {
          window.location.href = "/login.html";
          return;
        }
        if (!response.ok) throw new Error("No se pudo cargar el reporte.");
        renderizarReporte(await response.json());
        if (mostrarConfirmacion) {
          mostrarMensajeReporte("Reporte actualizado correctamente.");
        }
      } catch (error) {
        console.error("Error al cargar el reporte:", error);
        mostrarMensajeReporte("No se pudo actualizar el reporte.", true);
      } finally {
        actualizarReporteBtn.disabled = false;
      }
    }

    opcionesReporte.forEach(opcion => {
      const activar = () => cargarReporte(opcion.dataset.report);
      opcion.addEventListener("click", activar);
      opcion.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          activar();
        }
      });
    });

    actualizarReporteBtn.addEventListener("click", () => {
      cargarReporte(tipoReporteActual, true);
    });

    cargarReporte("citas");
  }

  /* =========================
     USUARIOS ADMIN
  ========================= */

  if (page === "adminUsuarios") {
    const tbody = document.getElementById("users-body");
    const searchInput = document.getElementById("users-search");
    let usuariosRegistrados = [];
    let usuarioActual = null;

    function renderizarUsuarios(usuarios, mensajeVacio) {
      if (!tbody) return;

      tbody.innerHTML = "";

      if (usuarios.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="table-empty-state">${mensajeVacio}</td>
          </tr>
        `;
        return;
      }

      usuarios.forEach(u => {
        const nombre = escaparHtml(u.nombre);
        const correo = escaparHtml(u.correo);
        const rol = escaparHtml(u.rol);
        const estado = escaparHtml(u.estado || "Activo");
        const esUsuarioActual = usuarioActual
          && Number(u.idUsuario) === Number(usuarioActual.idUsuario);
        const nombreVisible = esUsuarioActual ? `Yo (${nombre})` : nombre;
        const indicadorSesion = esUsuarioActual
          ? `<small class="current-session-badge">Sesión actual</small>`
          : "";
        const botonEliminar = esUsuarioActual
          ? `
              <button
                class="action-btn action-delete action-disabled"
                type="button"
                title="No puedes eliminar tu propia cuenta."
                aria-label="No puedes eliminar tu propia cuenta"
                disabled
              >
                <i class="fa-solid fa-trash"></i>
              </button>
            `
          : `
              <button
                class="action-btn action-delete"
                type="button"
                data-delete-url="/admin/usuarios/eliminar/${u.idUsuario}"
                title="Eliminar"
                aria-label="Eliminar usuario"
              >
                <i class="fa-solid fa-trash"></i>
              </button>
            `;
        const roleClass = u.rol === "Administrador"
          ? "role-admin"
          : u.rol === "Veterinario"
            ? "role-vet"
            : "role-reception";
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td class="user-identity"><strong>${nombreVisible}</strong>${indicadorSesion}</td>
          <td>${correo}</td>
          <td><span class="role-badge ${roleClass}">${rol}</span></td>
          <td><span class="status-badge status-active">${estado}</span></td>
          <td class="actions-column">
            <div class="table-actions">
              <a
                class="action-btn action-edit"
                href="/admin/usuarios/editar/${u.idUsuario}"
                title="Editar"
                aria-label="Editar usuario"
              >
                <i class="fa-solid fa-pen"></i>
              </a>
              ${botonEliminar}
            </div>
          </td>
        `;
        tbody.appendChild(tr);
      });
    }

    function filtrarUsuarios() {
      const busqueda = (searchInput?.value || "").trim().toLocaleLowerCase("es");
      if (!busqueda) {
        renderizarUsuarios(usuariosRegistrados, "No hay usuarios registrados.");
        return;
      }

      const resultados = usuariosRegistrados.filter(usuario => {
        const datosBuscables = [
          usuario.nombre,
          usuario.correo,
          usuario.rol,
          usuario.estado || "Activo"
        ];

        return datosBuscables.some(valor =>
          String(valor || "").toLocaleLowerCase("es").includes(busqueda)
        );
      });

      renderizarUsuarios(
        resultados,
        "No se encontraron usuarios con esa búsqueda."
      );
    }

    if (tbody) {
      renderizarUsuarios([], "Cargando usuarios...");
    }

    searchInput?.addEventListener("input", filtrarUsuarios);

    Promise.all([
      fetch("/api/usuarios"),
      fetch("/api/auth/me")
    ])
      .then(responses => {
        if (responses.some(res => res.status === 401 || res.status === 403)) {
          window.location.href = "/login.html";
          return null;
        }
        if (responses.some(res => !res.ok)) {
          throw new Error("No se pudieron cargar los usuarios.");
        }
        return Promise.all(responses.map(res => res.json()));
      })
      .then(resultado => {
        if (resultado === null) return;
        const [usuarios, sesionActual] = resultado;
        if (!Array.isArray(usuarios)) {
          throw new Error("Respuesta de usuarios inválida.");
        }

        usuarioActual = sesionActual;
        usuariosRegistrados = usuarios;
        filtrarUsuarios();
      })
      .catch(() => {
        renderizarUsuarios([], "No se pudieron cargar los usuarios.");
      });
  }

  /* =========================
     FUNCIONES AUXILIARES
  ========================= */

  function asignarTexto(id, valor) {
    const elemento = document.getElementById(id);
    if (elemento) {
      elemento.textContent = valor;
    }
  }

  function formatearFechaCita(valor) {
    if (!valor) return "Sin fecha";

    const fecha = new Date(`${valor}T00:00:00`);
    return new Intl.DateTimeFormat("es-MX", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }).format(fecha);
  }

  function formatearHoraCita(valor) {
    if (!valor) return "Sin hora";

    const [horas, minutos] = valor.split(":").map(Number);
    const fecha = new Date();
    fecha.setHours(horas, minutos, 0, 0);

    return new Intl.DateTimeFormat("es-MX", {
      hour: "2-digit",
      minute: "2-digit"
    }).format(fecha);
  }

  function actualizarResumenCitas(citas) {
    const estados = ["Pendiente", "Confirmada", "Reagendada", "Rechazada"];
    const contadores = document.querySelectorAll(".appointment-summary .summary-card strong");

    estados.forEach((estado, indice) => {
      if (contadores[indice]) {
        contadores[indice].textContent = citas.filter(cita => cita.estado === estado).length;
      }
    });
  }

  function escaparHtml(valor) {
    const elemento = document.createElement("div");
    elemento.textContent = valor == null ? "" : String(valor);
    return elemento.innerHTML;
  }

  function cargarUsuarioLocal() {
    const nombre = localStorage.getItem("nombreUsuario") || "Usuario";
    const rol = localStorage.getItem("rolUsuario") || "";

    const nombreElemento = document.querySelector("[data-user-name]");
    const rolElemento = document.querySelector("[data-user-role]");

    if (nombreElemento) {
      nombreElemento.textContent = nombre;
    }

    if (rolElemento) {
      rolElemento.textContent = rol;
    }
  }

  function mostrarMensajeLogin(texto, tipo) {
    const mensaje = document.getElementById("login-message");

    if (!mensaje) {
      console.error("No se encontró el contenedor visual del mensaje de login.");
      return;
    }

    mensaje.textContent = texto;
    mensaje.className = tipo === "ok" ? "login-message ok" : "login-message error";
  }
});
