document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page !== "recepcionCitas") return;
  const tbody = document.getElementById("citas-body");
  const message = document.getElementById("citas-message");
  const comment = document.getElementById("reception-comment");
  const commentError = document.getElementById("reception-comment-error");
  const commentCount = document.getElementById("reception-comment-count");
  const acceptButton = document.getElementById("detail-confirm");
  const cancelButton = document.getElementById("detail-reject");
  const cancelModal = document.getElementById("reject-modal");
  const modalError = document.getElementById("reject-modal-error");
  const assignmentBox = document.getElementById("veterinarian-assignment");
  const veterinarianSelect = document.getElementById("assigned-veterinarian");
  const veterinarianError = document.getElementById("assigned-veterinarian-error");
  const appointmentDate = document.getElementById("appointment-date");
  const appointmentTime = document.getElementById("appointment-time");
  let citas = [], veterinarios = [], selectedId = null, updating = false;
  let messageTimer = null;

  function fieldContainer(field) {
    return field.closest(".assignment-field")
      || field.closest(".reception-comment-box")
      || field.parentElement;
  }
  function markField(field) {
    fieldContainer(field)?.classList.add("campo-error");
    field.setAttribute("aria-invalid", "true");
  }
  function clearField(field) {
    fieldContainer(field)?.classList.remove("campo-error");
    field.setAttribute("aria-invalid", "false");
  }
  [veterinarianSelect, appointmentDate, appointmentTime, comment].forEach(field => {
    ["input", "change"].forEach(eventName => field.addEventListener(eventName, () => {
      if (field.value.trim()) clearField(field);
    }));
  });

  tbody.addEventListener("click", event => {
    const row = event.target.closest("tr[data-id]");
    if (!row) return;
    seleccionar(Number(row.dataset.id));
    const action = event.target.closest("button[data-action]")?.dataset.action;
    if (action) accion(action);
  });
  document.getElementById("citas-search")?.addEventListener("input", filtrar);
  document.getElementById("citas-status-filter")?.addEventListener("change", filtrar);
  document.getElementById("citas-filter-button")?.addEventListener("click", filtrar);
  comment.addEventListener("input", () => {
    commentCount.textContent = comment.value.length;
    commentError.textContent = "";
  });
  acceptButton.addEventListener("click", () => accion("accept"));
  cancelButton.addEventListener("click", () => accion("cancel"));
  document.getElementById("confirm-reject").addEventListener("click", async () => {
    if (await actualizar(
      "Cancelada",
      comment.value.trim(),
      "Cita cancelada correctamente.",
      modalError
    )) cerrarModal();
  });
  document.querySelectorAll("[data-close-modal]").forEach(b => b.addEventListener("click", cerrarModal));
  cancelModal.addEventListener("click", e => { if (e.target === cancelModal) cerrarModal(); });
  veterinarianSelect.addEventListener("change", () => {
    veterinarianError.textContent = "";
    cargarHorarios();
  });
  appointmentDate.addEventListener("change", cargarHorarios);

  cargar();

  async function cargar() {
    estadoTabla("Cargando citas...");
    try {
      [citas, veterinarios] = await Promise.all([
        json("/api/citas"),
        json("/api/recepcion/veterinarios")
      ]);
      cargarVeterinarios();
      contadores(); filtrar();
    } catch (error) {
      estadoTabla("No se pudieron cargar las citas.");
      mensaje(error.message || "No se pudieron cargar las citas.", "error");
    }
  }
  function cargarVeterinarios() {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = veterinarios.length
      ? "Selecciona un veterinario"
      : "No hay veterinarios disponibles";
    veterinarianSelect.replaceChildren(placeholder);
    veterinarios.forEach(veterinario => {
      const option = document.createElement("option");
      option.value = String(veterinario.idUsuario);
      option.textContent = veterinario.nombre;
      veterinarianSelect.append(option);
    });
  }
  function filtrar() {
    const search = normalizar(document.getElementById("citas-search")?.value);
    const status = document.getElementById("citas-status-filter")?.value || "";
    const resultados = citas.filter(c => {
      const text = normalizar([
        c.propietario,
        c.telefono,
        c.mascota,
        c.especie,
        c.raza,
        c.servicio,
        c.motivo,
        c.estado,
        visible(c.estado),
        c.origen
      ].filter(Boolean).join(" "));
      const matchesStatus = !status
        || (status === "Cancelada" ? esCancelada(c.estado) : c.estado === status);
      return (!search || text.includes(search)) && matchesStatus;
    });

    if (selectedId != null && !resultados.some(c => c.idCita === selectedId)) {
      limpiarSeleccion();
    }

    tabla(resultados, Boolean(search || status));
  }
  function tabla(items, hayFiltros = false) {
    tbody.replaceChildren();
    if (!items.length) {
      return estadoTabla(
        citas.length && hayFiltros
          ? "No hay citas que coincidan con la búsqueda."
          : "No hay citas registradas."
      );
    }
    items.forEach(c => {
      const row = document.createElement("tr");
      row.dataset.id = c.idCita; row.tabIndex = 0;
      row.classList.toggle("is-selected", c.idCita === selectedId);
      row.append(
        compuesta(c.propietario || "Sin propietario", c.telefono || "Sin teléfono"),
        compuesta(c.mascota || "Sin mascota", especie(c)),
        celda(c.servicio || "Sin servicio"),
        compuesta(fecha(c.fecha), hora(c.hora)),
        badge(c.origen || "Cliente", `origin-badge ${c.origen === "Invitado" ? "origin-guest" : "origin-client"}`),
        badge(visible(c.estado), `status-badge ${clase(c.estado)}`),
        botones(c)
      );
      tbody.append(row);
    });
  }
  function botones(c) {
    const td = celda(""), box = document.createElement("div");
    box.className = "table-actions";
    box.append(
      botonAccion("accept", "Programar cita", "action-confirm", "fa-solid fa-check", c.estado !== "Pendiente"),
      botonAccion("arrival", "Marcar llegada", "action-confirm", "fa-solid fa-door-open", !["Confirmada","PROGRAMADA"].includes(c.estado)),
      botonAccion("cancel", "Cancelar cita", "action-reject", "fa-solid fa-xmark", esCancelada(c.estado))
    );
    td.append(box); return td;
  }
  function botonAccion(action, title, css, iconCss, disabled) {
    const b = document.createElement("button"), i = document.createElement("i");
    b.type = "button"; b.dataset.action = action; b.title = title; b.className = `action-btn ${css}`;
    b.disabled = updating || disabled; i.className = iconCss; b.append(i); return b;
  }
  function seleccionar(id) {
    const c = citas.find(x => x.idCita === id);
    if (!c) return;
    selectedId = id;
    document.querySelectorAll("#citas-body tr[data-id]").forEach(r => r.classList.toggle("is-selected", Number(r.dataset.id) === id));
    document.getElementById("detail-empty").hidden = true;
    document.getElementById("detail-content").hidden = false;
    const status = document.getElementById("detail-status");
    status.className = `status-badge ${clase(c.estado)}`; status.textContent = visible(c.estado);
    texto("detail-title", `${c.mascota || "Sin mascota"} · ${c.servicio || "Sin servicio"}`);
    texto("detail-owner", c.propietario || "Sin propietario");
    texto("detail-phone", c.telefono || "Sin teléfono");
    texto("detail-date-time", `${fecha(c.fecha)} · ${hora(c.hora)}`);
    texto("detail-species-breed", especie(c));
    texto("detail-comments", `Comentarios del solicitante: ${c.comentarios || "Sin comentarios registrados."}`);
    texto("detail-reception-comment", `Comentario de recepción: ${c.comentarioRecepcion || "Sin comentarios registrados."}`);
    assignmentBox.hidden = esCancelada(c.estado);
    veterinarianSelect.value = c.idVeterinario == null ? "" : String(c.idVeterinario);
    appointmentDate.value = c.fecha || "";
    appointmentDate.min = new Date().toISOString().slice(0, 10);
    veterinarianSelect.disabled = updating || c.estado !== "Pendiente";
    appointmentDate.disabled = updating || c.estado !== "Pendiente";
    appointmentTime.disabled = updating || c.estado !== "Pendiente";
    cargarHorarios(c.hora);
    veterinarianError.textContent = "";
    [veterinarianSelect, appointmentDate, appointmentTime, comment].forEach(clearField);
    comment.value = ""; commentCount.textContent = "0"; commentError.textContent = "";
    acceptButton.disabled = updating || c.estado !== "Pendiente";
    cancelButton.disabled = updating || esCancelada(c.estado);
  }
  function limpiarSeleccion() {
    selectedId = null;
    document.getElementById("detail-empty").hidden = false;
    document.getElementById("detail-content").hidden = true;
    comment.value = "";
    commentCount.textContent = "0";
    commentError.textContent = "";
    veterinarianError.textContent = "";
    [veterinarianSelect, appointmentDate, appointmentTime, comment].forEach(clearField);
    veterinarianSelect.value = "";
    appointmentDate.value = "";
    appointmentTime.replaceChildren(new Option("Selecciona primero un veterinario", ""));
    assignmentBox.hidden = true;
    acceptButton.disabled = true;
    cancelButton.disabled = true;
  }
  function accion(action) {
    if (updating) return;
    if (selectedId == null) return mensaje("Selecciona una cita para continuar.", "error");
    if (action === "accept") {
      const cita = citas.find(item => item.idCita === selectedId);
      if (!cita) return mensaje("Selecciona una cita para continuar.", "error");
      const idVeterinarioAsignado = Number(veterinarianSelect.value);
      const requiredFields = [veterinarianSelect, appointmentDate, appointmentTime];
      const invalidFields = requiredFields.filter(field => !field.value);
      requiredFields.forEach(field => field.value ? clearField(field) : markField(field));
      if (invalidFields.length) {
        veterinarianError.textContent = "Selecciona veterinario, fecha y hora para programar la cita.";
        invalidFields[0].focus();
        return;
      }
      const comentarioAutomatico =
        comment.value.trim() || `Tu cita ha sido aceptada. Te esperamos el día ${fecha(appointmentDate.value)} `
        + `a las ${hora(appointmentTime.value)}. Nos vemos pronto.`;
      confirmarCita(idVeterinarioAsignado, comentarioAutomatico);
      return;
    }
    if (action === "arrival") {
      marcarLlegada();
      return;
    }
    if (action === "cancel") {
      if (!comment.value.trim()) {
        commentError.textContent = "Escribe el motivo de cancelación antes de continuar.";
        markField(comment);
        comment.focus();
        return;
      }
      modalError.hidden = true;
      cancelModal.hidden = false;
      document.body.classList.add("reception-modal-open");
    }
  }
  async function confirmarCita(idVeterinarioAsignado, comentarioRecepcion) {
    updating = true; bloquear(true);
    try {
      const updated = await json(`/api/recepcion/citas/${selectedId}/programar`, {
        method:"PUT",
        headers:{"Content-Type":"application/json"},
        credentials:"include",
        body:JSON.stringify({
          idVeterinario:idVeterinarioAsignado,
          fecha:appointmentDate.value,
          hora:appointmentTime.value,
          comentarioRecepcion
        })
      });
      citas = citas.map(c => c.idCita === updated.idCita ? updated : c);
      contadores(); filtrar(); seleccionar(updated.idCita);
      mensaje(
        `Cita programada correctamente con ${updated.veterinario} a las ${hora(updated.hora)}.`,
        "success"
      );
      return true;
    } catch (error) {
      mensaje(error.message || "No se pudo confirmar la cita. Intenta nuevamente.", "error");
      return false;
    } finally { updating = false; bloquear(false); }
  }
  async function marcarLlegada() {
    updating = true; bloquear(true);
    try {
      const updated = await json(`/api/recepcion/citas/${selectedId}/marcar-llegada`, {
        method:"PUT", credentials:"include"
      });
      citas = citas.map(c => c.idCita === updated.idCita ? updated : c);
      contadores(); filtrar(); seleccionar(updated.idCita);
      mensaje("Llegada registrada. La cita está en espera.", "success");
    } catch (error) {
      mensaje(error.message || "No se pudo marcar la llegada.", "error");
    } finally { updating = false; bloquear(false); }
  }
  async function cargarHorarios(preferida = "") {
    const id = Number(veterinarianSelect.value);
    const fechaSeleccionada = appointmentDate.value;
    appointmentTime.replaceChildren(new Option("Cargando horarios...", ""));
    appointmentTime.disabled = true;
    if (!id || !fechaSeleccionada) {
      appointmentTime.replaceChildren(new Option("Selecciona veterinario y fecha", ""));
      return;
    }
    try {
      const agendas = await json(`/api/recepcion/agenda?fecha=${encodeURIComponent(fechaSeleccionada)}`);
      const agenda = agendas.find(item => Number(item.idVeterinario) === id);
      const ocupados = new Set((agenda?.citas || [])
        .filter(item => ["Confirmada","PROGRAMADA","EN_ESPERA","EN_CONSULTA"].includes(item.estado)
          && item.idCita !== selectedId)
        .map(item => String(item.hora).slice(0,5)));
      const opciones = [new Option("Selecciona un horario", "")];
      for (let h = 9; h <= 17; h += 1) {
        const valor = `${String(h).padStart(2,"0")}:00`;
        if (!ocupados.has(valor)) opciones.push(new Option(hora(valor), valor));
      }
      appointmentTime.replaceChildren(...opciones);
      if (preferida && !ocupados.has(String(preferida).slice(0,5))) {
        appointmentTime.value = String(preferida).slice(0,5);
      }
      appointmentTime.disabled = false;
    } catch (error) {
      appointmentTime.replaceChildren(new Option("No se pudieron cargar horarios", ""));
      veterinarianError.textContent = error.message || "No se pudieron consultar los horarios.";
    }
  }
  async function actualizar(estado, comentarioRecepcion, success, errorBox) {
    updating = true; bloquear(true);
    try {
      const updated = await json(`/api/citas/${selectedId}`, {
        method:"PUT", headers:{"Content-Type":"application/json"},
        credentials:"include",
        body:JSON.stringify({estado, comentario:comentarioRecepcion})
      });
      citas = citas.map(c => c.idCita === updated.idCita ? updated : c);
      contadores(); filtrar(); seleccionar(updated.idCita); mensaje(success, "success"); return true;
    } catch (error) {
      const text = error.message || "No se pudo actualizar la cita. Intenta nuevamente.";
      if (errorBox) { errorBox.textContent = text; errorBox.hidden = false; } else mensaje(text, "error");
      return false;
    } finally { updating = false; bloquear(false); }
  }
  function bloquear(value) {
    document.querySelectorAll("button[data-action], #detail-confirm, #detail-reject, #confirm-reject, [data-close-modal]").forEach(b => b.disabled = value);
    veterinarianSelect.disabled = value;
    appointmentDate.disabled = value;
    appointmentTime.disabled = value;
    if (!value && selectedId != null) seleccionar(selectedId);
  }
  function cerrarModal() { if (!updating) { cancelModal.hidden = true; document.body.classList.remove("reception-modal-open"); } }
  async function json(url, options={}) {
    const response = await fetch(url, { credentials:"include", ...options });
    if (response.status === 401 || response.status === 403) { localStorage.clear(); location.replace("/login.html"); throw new Error(); }
    const data = (response.headers.get("content-type") || "").includes("application/json") ? await response.json() : null;
    if (!response.ok) throw new Error(data?.message || "Error"); return data;
  }
  function contadores() {
    texto("count-pending", citas.filter(c => c.estado === "Pendiente").length);
    texto("count-confirmed", citas.filter(c => c.estado === "Confirmada").length);
    texto("count-cancelled", citas.filter(c => esCancelada(c.estado)).length);
  }
  function estadoTabla(value) { const r=document.createElement("tr"), c=celda(value); c.colSpan=7; c.className="table-empty-state"; r.append(c); tbody.replaceChildren(r); }
  function mensaje(value, type) {
    window.clearTimeout(messageTimer);
    messageTimer = null;
    message.replaceChildren();
    const icon = document.createElement("i");
    icon.className = type === "success"
      ? "fa-solid fa-circle-check"
      : type === "error"
        ? "fa-solid fa-circle-exclamation"
        : "fa-solid fa-circle-info";
    icon.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.textContent = value;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "citas-message-close";
    close.setAttribute("aria-label", "Cerrar notificación");
    close.innerHTML = "&times;";
    close.addEventListener("click", ocultarMensaje);
    message.append(icon, text, close);
    message.className = `citas-message is-${type}`;
    message.hidden = false;

    if (type === "success") {
      messageTimer = window.setTimeout(ocultarMensaje, 4000);
    }
  }
  function ocultarMensaje() {
    window.clearTimeout(messageTimer);
    messageTimer = null;
    message.hidden = true;
    message.replaceChildren();
    message.className = "citas-message";
  }
  function celda(value) { const e=document.createElement("td"); e.textContent=value; return e; }
  function compuesta(a,b) { const e=celda(""), x=document.createElement("strong"), y=document.createElement("small"); x.textContent=a; y.textContent=b; e.append(x,y); return e; }
  function badge(value,css) { const e=celda(""), s=document.createElement("span"); s.textContent=value; s.className=css; e.append(s); return e; }
  function texto(id,value) { const e=document.getElementById(id); if(e)e.textContent=value; }
  function esCancelada(e) { return ["Cancelada","Rechazada"].includes(e); }
  function visible(e) { return ["Confirmada","PROGRAMADA"].includes(e) ? "Programada" : e==="EN_ESPERA" ? "En espera" : e==="EN_CONSULTA" ? "En consulta" : ["COMPLETADA","Completada"].includes(e) ? "Completada" : esCancelada(e) ? "Cancelada" : e || "Pendiente"; }
  function clase(e) { return ["Confirmada","PROGRAMADA","COMPLETADA","Completada"].includes(e) ? "status-confirmed" : esCancelada(e) ? "status-rejected" : e==="EN_CONSULTA" ? "status-progress" : "status-pending"; }
  function especie(c) { return [c.especie,c.raza].filter(Boolean).join(" · ") || "Sin datos"; }
  function normalizar(v) { return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim(); }
  function fecha(v) {
    return v
      ? new Intl.DateTimeFormat("es-MX", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric"
        }).format(new Date(`${v}T00:00:00`))
      : "Sin fecha";
  }
  function hora(v) { if(!v)return "Sin hora"; const [h,m]=v.split(":").map(Number),d=new Date(); d.setHours(h,m,0,0); return new Intl.DateTimeFormat("es-MX",{hour:"2-digit",minute:"2-digit"}).format(d); }
});
