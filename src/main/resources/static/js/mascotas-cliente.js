document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page !== "clienteMascotasExpedientes") return;

  const form = document.getElementById("mascota-cliente-form");
  const grid = document.getElementById("pets-grid");
  const recordPetList = document.getElementById("record-pet-list");
  const message = document.getElementById("pet-page-message");
  const content = document.getElementById("record-content");
  const loading = document.getElementById("record-loading");
  const historyModal = document.getElementById("history-modal");
  let pets = [];
  let selectedPetId = null;
  let currentRecord = null;
  let messageTimer;

  const text = value => value == null || String(value).trim() === "" ? "Sin información" : String(value);
  const formatDate = value => {
    if (!value) return "Sin información";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? "Sin información" :
      new Intl.DateTimeFormat("es-MX", { dateStyle: "long" }).format(date);
  };
  const formatTime = value => value ? String(value).slice(0, 5) : "Sin información";
  const visibleStatus = value => ({
    PENDIENTE: "Pendiente", CONFIRMADA: "Confirmada", PROGRAMADA: "Confirmada",
    EN_ESPERA: "En recepción", EN_CONSULTA: "En atención", COMPLETADA: "Completada",
    CANCELADA: "Cancelada", RECHAZADA: "Cancelada"
  })[String(value || "").toUpperCase()] || text(value);

  async function requestJson(url, options = {}) {
    const response = await fetch(url, { credentials: "include", ...options });
    const isJson = (response.headers.get("content-type") || "").includes("application/json");
    const body = isJson ? await response.json() : null;
    if (response.status === 401) {
      localStorage.clear();
      window.location.replace("/login.html");
      throw new Error("AUTH_REDIRECT");
    }
    if (!response.ok) throw new Error(body?.message || "La solicitud no pudo completarse.");
    return body;
  }

  function showMessage(value, type = "success") {
    clearTimeout(messageTimer);
    message.textContent = value;
    message.className = `pet-toast ${type === "error" ? "error" : ""}`;
    message.hidden = false;
    messageTimer = setTimeout(() => { message.hidden = true; }, 3800);
  }

  async function loadPets(preferredId = selectedPetId) {
    grid.innerHTML = `<p class="client-empty-state">Cargando mascotas...</p>`;
    pets = await requestJson("/api/cliente/mascotas");
    renderPets();
    renderRecordPetList();
    const availableId = pets.some(pet => Number(pet.idMascota) === Number(preferredId))
      ? Number(preferredId) : pets[0]?.idMascota;
    if (availableId) await selectPet(availableId, false);
    else {
      selectedPetId = null;
      renderRecordPetList();
      content.hidden = true;
      loading.hidden = false;
      loading.innerHTML = `<strong>No tienes mascotas registradas.</strong><span>Registra una mascota para consultar su expediente clínico cuando tenga atención veterinaria.</span>`;
    }
  }

  function renderPets() {
    if (!pets.length) {
      grid.innerHTML = `<p class="client-empty-state">No tienes mascotas registradas.</p>`;
      return;
    }
    grid.innerHTML = pets.map(pet => `
      <button type="button" class="pet-card ${Number(pet.idMascota) === Number(selectedPetId) ? "selected" : ""}" data-pet-id="${pet.idMascota}">
        <span class="pet-avatar"><i class="fa-solid fa-paw"></i></span>
        <span class="pet-details"><h3>${escapeHtml(text(pet.nombre))}</h3>
          <p>${escapeHtml(text(pet.especie))} · ${escapeHtml(text(pet.raza))}</p>
          <small>Edad aproximada: ${pet.edad == null ? "Sin información" : `${escapeHtml(pet.edad)} años`} · Activo</small></span>
        <i class="fa-solid fa-chevron-right select-arrow"></i>
      </button>`).join("");
    grid.querySelectorAll("[data-pet-id]").forEach(button =>
      button.addEventListener("click", () => selectPet(Number(button.dataset.petId), true)));
  }

  function renderRecordPetList() {
    if (!pets.length) {
      recordPetList.innerHTML = `<p class="client-empty-state">No tienes mascotas registradas.</p>`;
      return;
    }
    recordPetList.innerHTML = pets.map(pet => `
      <button type="button" class="record-pet-option ${Number(pet.idMascota) === Number(selectedPetId) ? "selected" : ""}" data-record-pet-id="${pet.idMascota}">
        <span><i class="fa-solid fa-paw"></i></span>
        <div><strong>${escapeHtml(text(pet.nombre))}</strong><small>${escapeHtml(text(pet.especie))}</small></div>
        <i class="fa-solid fa-chevron-right"></i>
      </button>`).join("");
    recordPetList.querySelectorAll("[data-record-pet-id]").forEach(button =>
      button.addEventListener("click", () => selectPet(Number(button.dataset.recordPetId), true)));
  }

  async function selectPet(id, announce) {
    selectedPetId = Number(id);
    renderPets();
    renderRecordPetList();
    loading.hidden = false;
    loading.textContent = "Cargando expediente...";
    content.hidden = true;
    try {
      currentRecord = await requestJson(`/api/cliente/mascotas/${encodeURIComponent(id)}/expediente`);
      renderRecord(currentRecord);
      loading.hidden = true;
      content.hidden = false;
      if (announce) showMessage("Expediente cargado correctamente.");
    } catch (error) {
      loading.hidden = false;
      loading.textContent = error.message.includes("permiso")
        ? "No tienes permiso para consultar este expediente."
        : "No se pudo cargar el expediente.";
      if (error.message !== "AUTH_REDIRECT") showMessage(loading.textContent, "error");
    }
  }

  function renderRecord(record) {
    setText("record-name", record.nombre);
    setText("record-header-name", record.nombre);
    setText("record-header-status", visibleStatus(record.estado));
    setText("record-header-description", `${text(record.especie)} · ${text(record.raza)}`);
    setText("record-species", record.especie);
    setText("record-breed", record.raza);
    setText("record-age", record.edad == null ? "Sin información" : `${record.edad} años`);
    setText("record-status", record.estado);
    renderConsultation(record.ultimaConsulta);
    renderNextAppointment(record.proximaCita);
    renderVaccines(record.vacunas);
    renderNotes(record.notas);
  }

  function renderConsultation(item) {
    const target = document.getElementById("last-consultation");
    target.className = item ? "detail-list" : "record-empty";
    target.innerHTML = item ? `
      <p><strong>Fecha:</strong> ${escapeHtml(formatDate(item.fecha))}</p>
      <p><strong>Servicio:</strong> ${escapeHtml(text(item.servicio))}</p>
      <p><strong>Estado:</strong> ${escapeHtml(visibleStatus(item.estado))}</p>
      <p><strong>Diagnóstico:</strong> ${escapeHtml(text(item.diagnostico))}</p>
      <p><strong>Tratamiento:</strong> ${escapeHtml(text(item.tratamiento))}</p>
      ${item.profesionalAtendio ? `<p><strong>Profesional que atendió:</strong> ${escapeHtml(item.profesionalAtendio)}</p>` : ""}`
      : "No hay consultas registradas.";
  }

  function renderNextAppointment(item) {
    const target = document.getElementById("next-appointment");
    target.className = item ? "detail-list" : "record-empty";
    target.innerHTML = item ? `
      <p><strong>Fecha:</strong> ${escapeHtml(formatDate(item.fecha))}</p>
      <p><strong>Hora:</strong> ${escapeHtml(formatTime(item.hora))}</p>
      <p><strong>Servicio:</strong> ${escapeHtml(text(item.servicio))}</p>
      <p><strong>Estado:</strong> ${escapeHtml(visibleStatus(item.estado))}</p>
      ${item.comentarioRecepcion ? `<p><strong>Comentario:</strong> ${escapeHtml(item.comentarioRecepcion)}</p>` : ""}`
      : "No hay próximas citas registradas.";
  }

  function renderVaccines(items) {
    const target = document.getElementById("record-vaccines");
    target.innerHTML = Array.isArray(items) && items.length ? items.map(item => `
      <div class="record-list-item"><strong>${escapeHtml(text(item.nombre))}</strong>
      Aplicada: ${escapeHtml(formatDate(item.fechaAplicacion))}<br>
      Próxima aplicación: ${escapeHtml(item.proximaAplicacion ? formatDate(item.proximaAplicacion) : "Sin información")}</div>`).join("")
      : "No hay vacunas registradas.";
  }

  function renderNotes(items) {
    const target = document.getElementById("record-notes");
    target.innerHTML = Array.isArray(items) && items.length ? items.map(item => `
      <div class="record-list-item"><strong>${escapeHtml(item.fecha ? formatDate(item.fecha) : "Nota clínica")}</strong>
      ${escapeHtml(text(item.texto))}
      ${item.indicaciones ? `<br><b>Indicaciones:</b> ${escapeHtml(item.indicaciones)}` : ""}</div>`).join("")
      : "No hay notas médicas registradas.";
  }

  function openHistory() {
    const history = Array.isArray(currentRecord?.historial) ? currentRecord.historial : [];
    setText("history-pet-name", currentRecord?.nombre || "");
    document.getElementById("history-list").innerHTML = history.length ? history.map(item => `
      <article class="history-entry"><h3>${escapeHtml(formatDate(item.fecha))} · ${escapeHtml(text(item.servicio))}</h3>
      <p><strong>Estado:</strong> ${escapeHtml(visibleStatus(item.estado))}</p>
      <p><strong>Diagnóstico:</strong> ${escapeHtml(text(item.diagnostico))}</p>
      <p><strong>Tratamiento:</strong> ${escapeHtml(text(item.tratamiento))}</p>
      <p><strong>Notas:</strong> ${escapeHtml(text(item.notas))}</p></article>`).join("")
      : `<p class="record-empty">Esta mascota aún no tiene historial clínico registrado.</p>`;
    historyModal.hidden = false;
    document.getElementById("close-history").focus();
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const required = ["nombre", "especie", "edad"].map(name => form.elements[name]);
    required.forEach(field => {
      const invalid = !field.value.trim();
      field.closest(".form-group")?.classList.toggle("campo-error", invalid);
      field.setAttribute("aria-invalid", String(invalid));
    });
    if (required.some(field => !field.value.trim())) {
      showMessage("Completa los campos obligatorios antes de guardar la mascota.", "error");
      required.find(field => !field.value.trim())?.focus();
      return;
    }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const saved = await requestJson("/api/cliente/mascotas", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: form.elements.nombre.value.trim(), especie: form.elements.especie.value.trim(),
          raza: form.elements.raza.value.trim(), edad: Number(form.elements.edad.value)
        })
      });
      form.reset();
      await loadPets(saved.idMascota);
      showMessage("Mascota guardada correctamente.");
    } catch (error) {
      if (error.message !== "AUTH_REDIRECT") showMessage("No se pudo guardar la mascota.", "error");
    } finally { button.disabled = false; }
  });

  form.querySelectorAll("input").forEach(input =>
    input.addEventListener("input", () => {
      if (input.value.trim()) {
        input.closest(".form-group")?.classList.remove("campo-error");
        input.setAttribute("aria-invalid", "false");
      }
    }));
  form.addEventListener("reset", () => {
    form.querySelectorAll(".campo-error").forEach(field => field.classList.remove("campo-error"));
  });
  document.getElementById("open-history").addEventListener("click", openHistory);
  document.getElementById("close-history").addEventListener("click", () => { historyModal.hidden = true; });
  historyModal.addEventListener("click", event => { if (event.target === historyModal) historyModal.hidden = true; });
  document.addEventListener("keydown", event => { if (event.key === "Escape") historyModal.hidden = true; });
  window.addEventListener("pageshow", event => { if (event.persisted) loadPets().catch(() => {}); });

  loadPets().catch(error => {
    if (error.message !== "AUTH_REDIRECT") {
      grid.innerHTML = `<p class="client-empty-state">No se pudieron cargar tus mascotas.</p>`;
      showMessage("No se pudieron cargar tus mascotas.", "error");
    }
  });

  function setText(id, value) { document.getElementById(id).textContent = text(value); }
  function escapeHtml(value) {
    const node = document.createElement("div");
    node.textContent = value == null ? "" : String(value);
    return node.innerHTML;
  }
});
