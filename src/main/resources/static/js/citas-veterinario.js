document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page !== "veterinarioCitas") return;
  const list = document.getElementById("vet-citas-list");
  const message = document.getElementById("vet-citas-message");
  let timer = null;

  list.addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    button.disabled = true;
    try {
      await api(`/api/veterinario/citas/${button.dataset.id}/${button.dataset.action}`, { method: "PUT" });
      showMessage(button.dataset.action === "iniciar-consulta"
        ? "Consulta iniciada correctamente."
        : "Consulta finalizada correctamente.", "success");
      await load();
    } catch (error) {
      showMessage(error.message || "No se pudo actualizar la cita.", "error", false);
      button.disabled = false;
    }
  });

  load();

  async function load() {
    list.innerHTML = `<div class="panel-empty-state">Cargando citas...</div>`;
    try {
      const citas = await api("/api/veterinario/agenda/hoy");
      render(Array.isArray(citas) ? citas : []);
    } catch (error) {
      list.innerHTML = `<div class="panel-empty-state">No se pudieron cargar tus citas.</div>`;
      showMessage(error.message || "No se pudieron cargar tus citas.", "error", false);
    }
  }

  function render(citas) {
    const visible = citas
      .filter(cita => !/^pendiente$/i.test(cita.estado || ""))
      .sort((a, b) => String(a.hora || "23:59").localeCompare(String(b.hora || "23:59")));
    if (!visible.length) {
      list.innerHTML = `<div class="panel-empty-state">No tienes citas asignadas para hoy.</div>`;
      return;
    }
    list.innerHTML = visible.map(cita => {
      const estado = cita.estado || "";
      const idMascota = Number(cita.idMascota);
      const recordHref = Number.isFinite(idMascota)
        ? `pacientes-veterinario.html?idMascota=${encodeURIComponent(idMascota)}`
        : "pacientes-veterinario.html";
      const action = estado === "EN_ESPERA"
        ? `<button class="btn btn-primary" data-id="${cita.idCita}" data-action="iniciar-consulta">Iniciar consulta</button>`
        : estado === "EN_CONSULTA"
          ? `<a class="table-link" href="${recordHref}">Abrir expediente</a>`
          : estado === "COMPLETADA" || estado === "Completada"
            ? `<span class="table-link is-muted">Finalizada</span>`
            : /cancelada|rechazada/i.test(estado)
              ? `<span class="table-link is-muted">Cancelada</span>`
              : `<span class="table-link is-muted">Pendiente</span>`;
      return `<article class="appointment-row">
        <div class="time-box">${escapeHtml(String(cita.hora || "Sin hora"))}</div>
        <div><h3>${escapeHtml(cita.mascota || "Sin mascota")}</h3><p>${escapeHtml(cita.servicio || "Sin servicio")} · ${escapeHtml(cita.propietario || "Sin propietario")}</p></div>
        <span class="status-badge ${statusClass(estado)}">${escapeHtml(statusText(estado))}</span>${action}
      </article>`;
    }).join("");
  }

  async function api(url, options = {}) {
    const response = await fetch(url, { credentials: "include", ...options });
    if (response.status === 401 || response.status === 403) {
      localStorage.clear();
      location.replace("/login.html");
      throw new Error("Sesión no autorizada.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "No se pudo completar la operación.");
    return data;
  }

  function showMessage(text, type, autoHide = true) {
    clearTimeout(timer);
    message.textContent = text;
    message.className = `dashboard-error-message${type === "success" ? " is-success" : ""}`;
    if (autoHide) timer = setTimeout(() => message.className = "hidden", 3500);
  }
  function statusText(status) {
    if (["Confirmada", "PROGRAMADA"].includes(status)) return "Programada";
    if (status === "EN_ESPERA") return "En espera";
    if (status === "EN_CONSULTA") return "En consulta";
    if (["COMPLETADA", "Completada"].includes(status)) return "Completada";
    if (/cancelada|rechazada/i.test(status)) return "Cancelada";
    return status || "Programada";
  }
  function statusClass(status) {
    if (status === "EN_ESPERA") return "status-pending";
    if (status === "EN_CONSULTA") return "status-progress";
    if (["COMPLETADA", "Completada"].includes(status)) return "status-done";
    if (/cancelada|rechazada/i.test(status)) return "status-cancelled";
    return "status-progress";
  }
  function escapeHtml(value) {
    const node = document.createElement("div");
    node.textContent = value;
    return node.innerHTML;
  }
});
