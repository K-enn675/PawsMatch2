document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
  const statusClass = status => {
    if (/confirmada|programada|completada/i.test(status || "")) return "ok";
    if (/en_consulta|en_espera/i.test(status || "")) return "progress";
    return "";
  };
  const status = value =>
    `<span class="status-pill ${statusClass(value)}">${escapeHtml(value || "Sin estado")}</span>`;
  const formatDateTime = (date, time) => {
    if (!date) return "Sin atención registrada";
    const value = new Date(time ? `${date}T${time}` : date);
    return Number.isNaN(value.getTime()) ? "Fecha no disponible" :
      new Intl.DateTimeFormat("es-MX", { dateStyle: "short", timeStyle: "short" }).format(value);
  };
  const requestJson = async url => {
    const response = await fetch(url, { credentials: "include" });
    if (response.status === 401 || response.status === 403) {
      window.location.href = "/login.html";
      return null;
    }
    if (!response.ok) throw new Error("No se pudo cargar la supervisión.");
    return response.json();
  };

  if (page === "adminReceptionOverview") {
    const error = document.getElementById("supervision-dashboard-error");
    requestJson("/api/admin/supervision/recepcion").then(data => {
      if (!data) return;
      const metrics = data.metricas || {};
      document.getElementById("supervision-metric-today").textContent = metrics.citasHoy ?? 0;
      document.getElementById("supervision-metric-pending").textContent = metrics.pendientes ?? 0;
      document.getElementById("supervision-metric-confirmed").textContent = metrics.confirmadas ?? 0;
      document.getElementById("supervision-metric-waiting").textContent = metrics.enEspera ?? 0;
      const upcoming = Array.isArray(data.proximasCitas) ? data.proximasCitas : [];
      document.getElementById("supervision-upcoming-body").innerHTML = upcoming.length
        ? upcoming.map(item => `<tr><td>${escapeHtml(item.hora || "--:--")}</td>
          <td>${escapeHtml(item.mascota)}</td><td>${escapeHtml(item.servicio)}</td>
          <td>${escapeHtml(item.veterinario)}</td><td>${status(item.estado)}</td></tr>`).join("")
        : `<tr><td colspan="5" class="empty-cell">No hay próximas citas registradas.</td></tr>`;
      const recent = Array.isArray(data.solicitudesRecientes) ? data.solicitudesRecientes : [];
      document.getElementById("supervision-requests-body").innerHTML = recent.length
        ? recent.map(item => `<tr><td>${escapeHtml(item.solicitante)}</td>
          <td>${escapeHtml(item.mascota)}</td><td>${escapeHtml(item.servicio)}</td>
          <td>${escapeHtml(formatDateTime(item.fecha, item.hora))}</td>
          <td>${escapeHtml(item.veterinario)}</td><td>${status(item.estado)}</td></tr>`).join("")
        : `<tr><td colspan="6" class="empty-cell">No hay solicitudes recientes.</td></tr>`;
    }).catch(reason => {
      console.error("Error al cargar supervisión de recepción:", reason);
      error.textContent = "No se pudo cargar la información de supervisión.";
      error.classList.remove("hidden");
    });
  }

  if (page === "adminVeterinariaSupervision") {
    const error = document.getElementById("vet-supervision-error");
    requestJson("/api/admin/supervision/veterinaria").then(data => {
      if (!data) return;
      const metrics = data.metricas || {};
      document.getElementById("vet-metric-today").textContent = metrics.citasClinicasHoy ?? 0;
      document.getElementById("vet-metric-vets").textContent = metrics.veterinariosActivos ?? 0;
      document.getElementById("vet-metric-progress").textContent = metrics.consultasEnCurso ?? 0;
      document.getElementById("vet-metric-completed").textContent = metrics.consultasCompletadas ?? 0;
      const activity = Array.isArray(data.actividadVeterinaria) ? data.actividadVeterinaria : [];
      document.getElementById("vet-activity-body").innerHTML = activity.length
        ? activity.map(item => `<tr><td>${escapeHtml(item.hora || "--:--")}</td>
          <td>${escapeHtml(item.veterinario)}</td><td>${escapeHtml(item.mascota)}</td>
          <td>${escapeHtml(item.servicio)}</td><td>${status(item.estado)}</td>
          <td>${escapeHtml(formatDateTime(item.ultimaActualizacion))}</td></tr>`).join("")
        : `<tr><td colspan="6" class="empty-cell">No hay actividad veterinaria registrada.</td></tr>`;
      const records = Array.isArray(data.expedientesRevisados) ? data.expedientesRevisados : [];
      document.getElementById("vet-records-body").innerHTML = records.length
        ? records.map(item => `<tr><td>${escapeHtml(item.mascota)}</td>
          <td>${escapeHtml(item.propietario)}</td><td>${escapeHtml(item.veterinario)}</td>
          <td>${escapeHtml(item.ultimoDiagnostico)}</td>
          <td>${escapeHtml(formatDateTime(item.ultimaAtencion))}</td><td>${status(item.estado)}</td></tr>`).join("")
        : `<tr><td colspan="6" class="empty-cell">No hay expedientes revisados recientemente.</td></tr>`;
    }).catch(reason => {
      console.error("Error al cargar supervisión veterinaria:", reason);
      error.textContent = "No se pudo cargar la información de supervisión.";
      error.classList.remove("hidden");
    });
  }
});
