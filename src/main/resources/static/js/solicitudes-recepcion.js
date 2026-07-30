document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page !== "solicitudesRecepcion") return;

  const elements = {
    body: document.getElementById("requests-body"),
    count: document.getElementById("pending-count"),
    agendaDate: document.getElementById("agenda-date"),
    agenda: document.getElementById("agenda-grid"),
    message: document.getElementById("requests-message"),
    modal: document.getElementById("assignment-modal"),
    form: document.getElementById("assignment-form"),
    vet: document.getElementById("assignment-vet"),
    date: document.getElementById("assignment-date"),
    time: document.getElementById("assignment-time"),
    comment: document.getElementById("assignment-comment"),
    error: document.getElementById("assignment-error"),
    submit: document.getElementById("submit-assignment"),
    cancel: document.getElementById("cancel-request")
  };
  let citas = [];
  let veterinarios = [];
  let agendas = [];
  let selectedId = null;
  let messageTimer = null;
  let saving = false;

  function fieldContainer(field) {
    return field.closest("label") || field.parentElement;
  }
  function markField(field) {
    fieldContainer(field)?.classList.add("campo-error");
    field.setAttribute("aria-invalid", "true");
  }
  function clearField(field) {
    fieldContainer(field)?.classList.remove("campo-error");
    field.setAttribute("aria-invalid", "false");
  }
  [elements.vet, elements.date, elements.time, elements.comment].forEach(field => {
    ["input", "change"].forEach(eventName => field.addEventListener(eventName, () => {
      if (field.value.trim()) clearField(field);
    }));
  });

  const today = new Date().toISOString().slice(0, 10);
  elements.agendaDate.value = today;
  elements.agendaDate.min = today;
  elements.date.min = today;

  elements.agendaDate.addEventListener("change", () => loadAgenda(elements.agendaDate.value));
  elements.vet.addEventListener("change", loadAvailableTimes);
  elements.date.addEventListener("change", loadAvailableTimes);
  elements.form.addEventListener("submit", assignAppointment);
  elements.cancel.addEventListener("click", cancelRequest);
  document.getElementById("close-assignment").addEventListener("click", closeModal);
  elements.modal.addEventListener("click", event => {
    if (event.target === elements.modal) closeModal();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !elements.modal.hidden) closeModal();
  });
  elements.body.addEventListener("click", event => {
    const button = event.target.closest("button[data-id]");
    if (button) openModal(Number(button.dataset.id));
  });

  initialize();

  async function initialize() {
    try {
      const [user, loadedCitas, loadedVets] = await Promise.all([
        api("/api/auth/me"),
        api("/api/citas"),
        api("/api/recepcion/veterinarios")
      ]);
      if (!["Recepcionista", "Administrador"].includes(user.rol)) {
        location.replace("/login.html");
        return;
      }
      document.querySelectorAll("[data-user-name]").forEach(node => {
        node.textContent = user.nombre || "Recepción PawsMatch";
      });
      citas = Array.isArray(loadedCitas) ? loadedCitas : [];
      veterinarios = Array.isArray(loadedVets) ? loadedVets : [];
      populateVeterinarians();
      renderRequests();
      await loadAgenda(elements.agendaDate.value);
      const requestedId = Number(new URLSearchParams(location.search).get("idCita"));
      if (Number.isFinite(requestedId) && citas.some(cita => cita.idCita === requestedId)) {
        openModal(requestedId);
      }
    } catch (error) {
      renderEmpty("No se pudieron cargar las solicitudes.", "Intenta nuevamente en unos momentos.");
      elements.agenda.innerHTML = `<div class="empty-panel">No se pudo cargar la agenda.</div>`;
      showMessage(error.message || "No se pudo cargar la información.", "error", false);
    }
  }

  function pendingRequests() {
    return citas.filter(cita => {
      const closed = /cancelada|rechazada|completada/i.test(cita.estado || "");
      return /^pendiente$/i.test(cita.estado) || (!cita.idVeterinario && !closed);
    });
  }

  function renderRequests() {
    const items = pendingRequests().sort(compareDates);
    elements.count.textContent = `${items.length} ${items.length === 1 ? "pendiente" : "pendientes"}`;
    if (!items.length) {
      renderEmpty("No hay solicitudes por asignar.", "Cuando lleguen nuevas solicitudes, aparecerán aquí.");
      return;
    }
    elements.body.replaceChildren(...items.map(cita => {
      const row = document.createElement("tr");
      row.append(
        cell(cita.propietario || "Sin solicitante"),
        cell(cita.mascota || "Sin mascota"),
        cell(cita.servicio || cita.motivo || "Sin servicio"),
        cell(formatDate(cita.fecha)),
        cell(formatTime(cita.hora)),
        badge(visibleStatus(cita.estado), statusClass(cita.estado)),
        cell(cita.veterinario || "Sin asignar"),
        actionCell(cita)
      );
      return row;
    }));
  }

  function renderEmpty(title, subtitle) {
    const row = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 8;
    td.className = "empty-cell";
    const strong = document.createElement("strong");
    strong.textContent = title;
    const span = document.createElement("span");
    span.textContent = subtitle;
    td.append(strong, span);
    row.append(td);
    elements.body.replaceChildren(row);
    elements.count.textContent = "0 pendientes";
  }

  function populateVeterinarians() {
    const options = [new Option(
      veterinarios.length ? "Selecciona un veterinario" : "No hay veterinarios disponibles",
      ""
    )];
    veterinarios.forEach(vet => options.push(new Option(vet.nombre, String(vet.idUsuario))));
    elements.vet.replaceChildren(...options);
  }

  async function loadAgenda(date) {
    if (!date) return;
    elements.agenda.innerHTML = `<div class="empty-panel">Cargando agenda...</div>`;
    try {
      agendas = await api(`/api/recepcion/agenda?fecha=${encodeURIComponent(date)}`);
      renderAgenda();
    } catch (error) {
      elements.agenda.innerHTML = `<div class="empty-panel">No se pudo cargar la agenda.</div>`;
      showMessage(error.message || "No se pudo consultar la agenda.", "error", false);
    }
  }

  function renderAgenda() {
    if (!Array.isArray(agendas) || !agendas.length) {
      elements.agenda.innerHTML = `<div class="empty-panel">No hay veterinarios registrados.</div>`;
      return;
    }
    elements.agenda.replaceChildren(...agendas.map(agenda => {
      const column = document.createElement("article");
      column.className = "vet-column";
      const heading = document.createElement("h3");
      heading.innerHTML = `<i class="fa-solid fa-user-doctor" aria-hidden="true"></i> `;
      heading.append(document.createTextNode(agenda.veterinario || "Veterinario"));
      column.append(heading);
      const byHour = new Map((agenda.citas || []).map(cita => [String(cita.hora).slice(0, 5), cita]));
      for (let hour = 9; hour <= 17; hour += 1) {
        const value = `${String(hour).padStart(2, "0")}:00`;
        const cita = byHour.get(value);
        const slot = document.createElement("div");
        slot.className = `agenda-slot ${cita ? statusClass(cita.estado) : "status-available"}`;
        const time = document.createElement("strong");
        time.textContent = value;
        const description = document.createElement("span");
        description.textContent = cita ? (cita.mascota || "Cita ocupada") : "Disponible";
        slot.append(time, description);
        if (cita) {
          const state = document.createElement("small");
          state.textContent = visibleStatus(cita.estado);
          slot.append(state);
        }
        column.append(slot);
      }
      return column;
    }));
  }

  function openModal(id) {
    const cita = citas.find(item => item.idCita === id);
    if (!cita) return;
    selectedId = id;
    setText("modal-owner", cita.propietario || "Sin solicitante");
    setText("modal-pet", cita.mascota || "Sin mascota");
    setText("modal-service", cita.servicio || cita.motivo || "Sin servicio");
    setText("modal-requested", `${formatDate(cita.fecha)} · ${formatTime(cita.hora)}`);
    setText("modal-comment", cita.comentarios || "Sin comentarios.");
    elements.vet.value = cita.idVeterinario == null ? "" : String(cita.idVeterinario);
    elements.date.value = cita.fecha && cita.fecha >= today ? cita.fecha : today;
    elements.comment.value = "";
    elements.error.textContent = "";
    [elements.vet, elements.date, elements.time, elements.comment].forEach(clearField);
    const pending = /^pendiente$/i.test(cita.estado);
    elements.submit.hidden = !pending;
    elements.cancel.hidden = !pending;
    elements.vet.disabled = !pending;
    elements.date.disabled = !pending;
    elements.time.disabled = !pending;
    elements.modal.hidden = false;
    document.body.classList.add("modal-open");
    if (pending) loadAvailableTimes(cita.hora);
  }

  function closeModal() {
    if (saving) return;
    elements.modal.hidden = true;
    document.body.classList.remove("modal-open");
    selectedId = null;
  }

  async function loadAvailableTimes(preferred = "") {
    const vetId = Number(elements.vet.value);
    const date = elements.date.value;
    elements.error.textContent = "";
    elements.time.disabled = true;
    elements.time.replaceChildren(new Option("Cargando horarios...", ""));
    if (!vetId || !date) {
      elements.time.replaceChildren(new Option("Selecciona veterinario y fecha", ""));
      return;
    }
    try {
      const schedule = date === elements.agendaDate.value
        ? agendas
        : await api(`/api/recepcion/agenda?fecha=${encodeURIComponent(date)}`);
      const vetAgenda = schedule.find(item => Number(item.idVeterinario) === vetId);
      const occupied = new Set((vetAgenda?.citas || [])
        .filter(item => ["Confirmada", "PROGRAMADA", "EN_ESPERA", "EN_CONSULTA"].includes(item.estado)
          && item.idCita !== selectedId)
        .map(item => String(item.hora).slice(0, 5)));
      const options = [new Option("Selecciona un horario", "")];
      for (let hour = 9; hour <= 17; hour += 1) {
        const value = `${String(hour).padStart(2, "0")}:00`;
        if (!occupied.has(value)) options.push(new Option(formatTime(value), value));
      }
      elements.time.replaceChildren(...options);
      const preferredValue = String(preferred || "").slice(0, 5);
      if (preferredValue && !occupied.has(preferredValue)) elements.time.value = preferredValue;
      elements.time.disabled = false;
    } catch (error) {
      elements.time.replaceChildren(new Option("No se pudieron cargar horarios", ""));
      elements.error.textContent = error.message || "No se pudieron consultar los horarios.";
    }
  }

  async function assignAppointment(event) {
    event.preventDefault();
    if (saving || selectedId == null) return;
    const vetId = Number(elements.vet.value);
    const requiredFields = [elements.vet, elements.date, elements.time];
    const invalidFields = requiredFields.filter(field => !field.value);
    requiredFields.forEach(field => field.value ? clearField(field) : markField(field));
    if (invalidFields.length) {
      return formError(
        "Selecciona veterinario, fecha y hora para programar la cita.",
        invalidFields[0]
      );
    }
    const vet = veterinarios.find(item => Number(item.idUsuario) === vetId);
    const comment = elements.comment.value.trim()
      || `Tu cita ha sido aceptada. Te esperamos el día ${formatDate(elements.date.value)} a las ${formatTime(elements.time.value)}.`;
    setSaving(true);
    try {
      await api(`/api/recepcion/citas/${selectedId}/programar`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idVeterinario: vetId,
          fecha: elements.date.value,
          hora: elements.time.value,
          comentarioRecepcion: comment
        })
      });
      const scheduledTime = elements.time.value;
      const scheduledDate = elements.date.value;
      sessionStorage.setItem(
        "recepcionAssignmentSuccess",
        `Cita programada correctamente con el veterinario ${vet?.nombre || "seleccionado"} a las ${formatTime(scheduledTime)}.`
      );
      closeModalAfterSave();
      await reloadData(scheduledDate);
      showMessage(
        `Cita programada correctamente con el veterinario ${vet?.nombre || "seleccionado"} a las ${formatTime(scheduledTime)}.`,
        "success"
      );
    } catch (error) {
      elements.error.textContent = error.message || "No se pudo asignar la cita.";
    } finally {
      setSaving(false);
    }
  }

  async function cancelRequest() {
    if (saving || selectedId == null) return;
    const comment = elements.comment.value.trim();
    if (!comment) return formError("Escribe el motivo de cancelación en el comentario de recepción.", elements.comment);
    setSaving(true);
    try {
      await api(`/api/citas/${selectedId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "Cancelada", comentario: comment })
      });
      closeModalAfterSave();
      await reloadData(elements.agendaDate.value);
      showMessage("Solicitud cancelada correctamente.", "success");
    } catch (error) {
      elements.error.textContent = error.message || "No se pudo cancelar la solicitud.";
    } finally {
      setSaving(false);
    }
  }

  async function reloadData(scheduleDate) {
    citas = await api("/api/citas");
    renderRequests();
    elements.agendaDate.value = scheduleDate || elements.agendaDate.value;
    await loadAgenda(elements.agendaDate.value);
  }

  function closeModalAfterSave() {
    elements.modal.hidden = true;
    document.body.classList.remove("modal-open");
    selectedId = null;
  }

  function setSaving(value) {
    saving = value;
    elements.submit.disabled = value;
    elements.cancel.disabled = value;
    document.getElementById("close-assignment").disabled = value;
  }

  function formError(text, field) {
    elements.error.textContent = text;
    markField(field);
    field.focus();
  }

  function showMessage(text, type, autoHide = true) {
    clearTimeout(messageTimer);
    elements.message.replaceChildren();
    const icon = document.createElement("i");
    icon.className = type === "success" ? "fa-solid fa-circle-check" : "fa-solid fa-circle-exclamation";
    icon.setAttribute("aria-hidden", "true");
    const content = document.createElement("span");
    content.textContent = text;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "message-close";
    close.setAttribute("aria-label", "Cerrar notificación");
    close.innerHTML = "&times;";
    close.addEventListener("click", hideMessage);
    elements.message.append(icon, content, close);
    elements.message.className = `requests-message is-${type}`;
    elements.message.hidden = false;
    if (autoHide && type === "success") messageTimer = setTimeout(hideMessage, 4000);
  }

  function hideMessage() {
    clearTimeout(messageTimer);
    elements.message.hidden = true;
    elements.message.replaceChildren();
  }

  async function api(url, options = {}) {
    const response = await fetch(url, { credentials: "include", ...options });
    if (response.status === 401 || response.status === 403) {
      localStorage.clear();
      location.replace("/login.html");
      throw new Error("Sesión no autorizada.");
    }
    const isJson = (response.headers.get("content-type") || "").includes("application/json");
    const data = isJson ? await response.json() : null;
    if (!response.ok) throw new Error(data?.message || "No se pudo completar la operación.");
    return data;
  }

  function cell(text) {
    const td = document.createElement("td");
    td.textContent = text;
    return td;
  }
  function badge(text, css) {
    const td = document.createElement("td");
    const span = document.createElement("span");
    span.className = `status-badge ${css}`;
    span.textContent = text;
    td.append(span);
    return td;
  }
  function actionCell(cita) {
    const td = document.createElement("td");
    const button = document.createElement("button");
    button.type = "button";
    button.className = `table-button${cita.idVeterinario ? " is-secondary" : ""}`;
    button.dataset.id = cita.idCita;
    button.textContent = cita.idVeterinario ? "Ver" : "Asignar";
    td.append(button);
    return td;
  }
  function setText(id, text) {
    const node = document.getElementById(id);
    if (node) node.textContent = text;
  }
  function compareDates(a, b) {
    return new Date(`${a.fecha}T${a.hora || "00:00"}`) - new Date(`${b.fecha}T${b.hora || "00:00"}`);
  }
  function formatDate(value) {
    if (!value) return "Sin fecha";
    return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" })
      .format(new Date(`${value}T12:00:00`));
  }
  function formatTime(value) {
    if (!value) return "Sin hora";
    const [hours, minutes] = String(value).slice(0, 5).split(":").map(Number);
    return new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit" })
      .format(new Date(2000, 0, 1, hours, minutes));
  }
  function visibleStatus(status) {
    if (["Confirmada", "PROGRAMADA"].includes(status)) return "Programada";
    if (status === "EN_ESPERA") return "En espera";
    if (status === "EN_CONSULTA") return "En consulta";
    if (["COMPLETADA", "Completada"].includes(status)) return "Completada";
    if (["Cancelada", "Rechazada"].includes(status)) return "Cancelada";
    return status || "Pendiente";
  }
  function statusClass(status) {
    if (["Confirmada", "PROGRAMADA"].includes(status)) return "status-scheduled";
    if (status === "EN_ESPERA") return "status-waiting";
    if (status === "EN_CONSULTA") return "status-progress";
    if (["COMPLETADA", "Completada"].includes(status)) return "status-completed";
    if (["Cancelada", "Rechazada"].includes(status)) return "status-cancelled";
    return "status-pending";
  }
});
