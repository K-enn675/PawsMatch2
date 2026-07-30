document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page !== "veterinarioPacientesFunctional") return;
  const $ = id => document.getElementById(id);
  const list = $("patient-list"), search = $("patient-search"), toast = $("patients-toast");
  const modal = $("clinical-modal"), recordForm = $("record-form"), vaccineForm = $("vaccine-form");
  let patients = [], selected = null, record = null, timer = null;

  function markField(field) {
    field.closest("label")?.classList.add("campo-error");
    field.setAttribute("aria-invalid", "true");
  }
  function clearField(field) {
    field.closest("label")?.classList.remove("campo-error");
    field.setAttribute("aria-invalid", "false");
  }
  [$("vaccine-name"), $("vaccine-date")].forEach(field => {
    ["input", "change"].forEach(eventName => field.addEventListener(eventName, () => {
      if (field.value.trim()) clearField(field);
    }));
  });

  search.addEventListener("input", filterPatients);
  $("view-all-patients").addEventListener("click", () => { search.value = ""; renderPatients(patients); });
  list.addEventListener("click", event => {
    const item = event.target.closest("[data-patient-id]");
    if (item) selectPatient(Number(item.dataset.patientId));
  });
  $("edit-record").addEventListener("click", () => selected ? openRecordForm() : notify("Selecciona un paciente primero.", "error"));
  $("history-button").addEventListener("click", () => selected ? openHistory() : notify("Selecciona un paciente primero.", "error"));
  $("apply-vaccine").addEventListener("click", () => selected ? openVaccineForm() : notify("Selecciona un paciente primero.", "error"));
  document.querySelectorAll("[data-close-modal]").forEach(button => button.addEventListener("click", closeModal));
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  recordForm.addEventListener("submit", saveRecord);
  vaccineForm.addEventListener("submit", saveVaccine);
  loadPatients();

  async function loadPatients() {
    try {
      patients = await api("/api/veterinario/pacientes");
      renderPatients(patients);
      const requestedId = Number(new URLSearchParams(window.location.search).get("idMascota"));
      if (Number.isSafeInteger(requestedId) && requestedId > 0) {
        await selectPatient(requestedId);
      }
    } catch (error) {
      list.innerHTML = `<div class="patient-error">${escapeHtml(error.message)}</div>`;
    }
  }
  function renderPatients(items) {
    if (!items.length) {
      list.innerHTML = `<div class="patient-empty">${patients.length ? "No se encontraron pacientes." : "No tienes pacientes asignados por el momento."}</div>`;
      return;
    }
    list.innerHTML = items.map(patient => {
      const code = `PAC-${String(patient.idMascota).padStart(6, "0")}`;
      return `<button type="button" class="patient-item${selected?.idMascota === patient.idMascota ? " active-patient" : ""}" data-patient-id="${patient.idMascota}">
        <span class="patient-avatar ${isCat(patient.especie) ? "cat-avatar" : "dog-avatar"}"><i class="fa-solid ${isCat(patient.especie) ? "fa-cat" : "fa-dog"}"></i></span>
        <span><h3>${escapeHtml(patient.nombre || "Sin nombre")} <small>${escapeHtml(code)}</small></h3>
        <p>${escapeHtml([patient.especie, patient.raza].filter(Boolean).join(" · ") || "Sin información")}</p>
        <p>${escapeHtml(patient.propietario || "Sin propietario")}</p></span></button>`;
    }).join("");
  }
  function filterPatients() {
    const query = normalize(search.value);
    const filtered = patients.filter(p => normalize([
      p.nombre, p.propietario, `PAC-${String(p.idMascota).padStart(6, "0")}`, p.especie, p.raza
    ].join(" ")).includes(query));
    renderPatients(filtered);
  }
  async function selectPatient(id) {
    selected = patients.find(p => Number(p.idMascota) === id);
    if (!selected) return;
    renderPatients(patients.filter(p => normalize([
      p.nombre, p.propietario, `PAC-${String(p.idMascota).padStart(6, "0")}`, p.especie, p.raza
    ].join(" ")).includes(normalize(search.value))));
    $("record-empty").hidden = true; $("record-content").hidden = false;
    set("record-pet-name", selected.nombre || "Sin nombre");
    set("record-pet-species", [selected.especie, selected.raza].filter(Boolean).join(" · ") || "Sin información.");
    set("record-age", selected.edad != null ? `${selected.edad} años` : "Sin información.");
    set("record-owner", selected.propietario || "Sin información.");
    set("record-phone", selected.telefono || "Sin información.");
    set("record-code", `PAC-${String(selected.idMascota).padStart(6, "0")}`);
    document.querySelector(".record-photo i").className = `fa-solid ${isCat(selected.especie) ? "fa-cat" : "fa-dog"}`;
    await loadRecord();
    notify("Paciente cargado correctamente.", "success");
  }
  async function loadRecord() {
    try {
      record = await api(`/api/veterinario/pacientes/${selected.idMascota}/expediente`);
      renderRecord();
    } catch (error) {
      notify(error.message || "No se pudo cargar la información.", "error");
    }
  }
  function renderRecord() {
    const visits = record?.visitas || [], vaccines = record?.vacunas || [];
    $("record-visits").innerHTML = visits.length ? visits.slice(0, 4).map(v =>
      `<p><strong>${escapeHtml(formatDate(v.fecha))}</strong> · ${escapeHtml(v.servicio || "Consulta")} <span>${escapeHtml(status(v.estado))}</span></p>`
    ).join("") : `<div class="card-content-empty">Este paciente aún no tiene historial clínico registrado.</div>`;
    $("record-vaccines").innerHTML = vaccines.length ? vaccines.map(v =>
      `<p class="success-line"><i class="fa-solid fa-check"></i> ${escapeHtml(v.nombre)} <span>(${escapeHtml(formatDate(v.fechaAplicacion))})</span></p>`
    ).join("") : `<div class="card-content-empty">Sin vacunas registradas.</div>`;
    $("record-notes").textContent = record?.historial || "Sin notas registradas.";
  }
  function openRecordForm() {
    showForm("Editar expediente", recordForm);
    $("edit-notes").value = record?.historial || "";
    $("edit-diagnosis").value = record?.diagnostico || "";
    $("edit-treatment").value = record?.tratamiento || "";
  }
  function openVaccineForm() {
    showForm("Aplicar vacuna", vaccineForm);
    vaccineForm.reset();
    vaccineForm.querySelectorAll(".campo-error").forEach(field => field.classList.remove("campo-error"));
    $("vaccine-form-error").textContent = "";
    $("vaccine-date").value = new Date().toISOString().slice(0, 10);
  }
  function openHistory() {
    showForm("Historial clínico", $("history-content"));
    const visits = record?.visitas || [];
    $("history-content").innerHTML = `<div class="history-section"><h3>Visitas</h3>${visits.length ? visits.map(v =>
      `<div class="history-item"><strong>${escapeHtml(formatDate(v.fecha))} · ${escapeHtml(v.servicio || "Consulta")}</strong><span>${escapeHtml(status(v.estado))}</span></div>`
    ).join("") : `<div class="history-item">Este paciente aún no tiene historial clínico registrado.</div>`}</div>
    <div class="history-section"><h3>Diagnóstico y tratamiento</h3><p>${escapeHtml(record?.diagnostico || "Sin diagnóstico registrado.")}</p><p>${escapeHtml(record?.tratamiento || "Sin tratamiento registrado.")}</p><p>${escapeHtml(record?.historial || "Sin notas registradas.")}</p></div>`;
    notify("Historial cargado correctamente.", "success");
  }
  function showForm(title, visible) {
    $("modal-title").textContent = title;
    [recordForm, vaccineForm, $("history-content")].forEach(node => node.hidden = node !== visible);
    modal.classList.remove("hidden");
  }
  function closeModal() { modal.classList.add("hidden"); }
  async function saveRecord(event) {
    event.preventDefault();
    try {
      record = await api(`/api/veterinario/pacientes/${selected.idMascota}/expediente`, {
        method: "PUT", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ historial: $("edit-notes").value.trim(), diagnostico: $("edit-diagnosis").value.trim(), tratamiento: $("edit-treatment").value.trim() })
      });
      record.visitas = (await api(`/api/veterinario/pacientes/${selected.idMascota}/expediente`)).visitas || [];
      renderRecord(); closeModal(); notify("Expediente actualizado correctamente.", "success");
    } catch (error) { $("record-form-error").textContent = error.message || "No se pudo actualizar el expediente."; }
  }
  async function saveVaccine(event) {
    event.preventDefault();
    const requiredFields = [$("vaccine-name"), $("vaccine-date")];
    const invalidFields = requiredFields.filter(field => !field.value.trim());
    requiredFields.forEach(field => field.value.trim() ? clearField(field) : markField(field));
    if (invalidFields.length) {
      $("vaccine-form-error").textContent = "Nombre y fecha de aplicación son obligatorios.";
      invalidFields[0].focus();
      return;
    }
    try {
      await api(`/api/veterinario/pacientes/${selected.idMascota}/vacunas`, {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ nombre: $("vaccine-name").value.trim(), fechaAplicacion: $("vaccine-date").value, proximaAplicacion: $("vaccine-next-date").value || null })
      });
      await loadRecord(); closeModal(); notify("Vacuna registrada correctamente.", "success");
    } catch (error) { $("vaccine-form-error").textContent = error.message || "No se pudo registrar la vacuna."; }
  }
  async function api(url, options={}) {
    const response = await fetch(url, {credentials:"include", ...options});
    if ([401,403].includes(response.status) && response.status === 401) { location.replace("/login.html"); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || (response.status === 403 ? "No tienes permiso para modificar este expediente." : "No se pudo cargar la información."));
    return data;
  }
  function notify(text, type) {
    clearTimeout(timer); toast.textContent = text; toast.className = `patients-toast is-${type}`;
    timer = setTimeout(() => toast.className = "patients-toast hidden", 3800);
  }
  function set(id, value) { $(id).textContent = value; }
  function isCat(value) { return /gato|felin/i.test(value || ""); }
  function normalize(value) { return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(); }
  function formatDate(value) { return value ? new Intl.DateTimeFormat("es-MX").format(new Date(`${value}T12:00:00`)) : "Sin fecha"; }
  function status(value) { return value === "EN_ESPERA" ? "En espera" : value === "EN_CONSULTA" ? "En consulta" : value === "COMPLETADA" ? "Completada" : value || "Sin estado"; }
  function escapeHtml(value) { const node=document.createElement("div"); node.textContent=value ?? ""; return node.innerHTML; }
});
