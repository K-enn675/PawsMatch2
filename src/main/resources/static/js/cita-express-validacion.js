(() => {
  const form = document.getElementById("guest-appointment-form");
  if (!form) return;

  const requiredFields = [
    document.getElementById("nombreDueno"),
    document.getElementById("telefono"),
    document.getElementById("nombreMascota"),
    document.getElementById("especieRaza"),
    document.getElementById("servicio"),
    document.getElementById("fechaPreferida"),
    document.getElementById("horaPreferida")
  ];
  const errorBox = document.getElementById("appointment-error");
  const errorText = errorBox.querySelector("span");

  function fieldContainer(field) {
    return field.closest(".form-group") || field.parentElement;
  }

  function markError(field) {
    fieldContainer(field).classList.add("campo-error");
    field.setAttribute("aria-invalid", "true");
  }

  function clearError(field) {
    fieldContainer(field).classList.remove("campo-error");
    field.setAttribute("aria-invalid", "false");
  }

  function hasValue(field) {
    return Boolean(String(field.value || "").trim());
  }

  function showRequiredMessage() {
    errorText.textContent = "Completa los campos obligatorios antes de enviar la solicitud.";
    errorBox.hidden = false;
    errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  requiredFields.forEach(field => {
    const clearWhenCorrected = () => {
      if (hasValue(field)) clearError(field);
    };
    field.addEventListener("input", clearWhenCorrected);
    field.addEventListener("change", clearWhenCorrected);
  });

  form.addEventListener("submit", event => {
    const emptyFields = requiredFields.filter(field => !hasValue(field));
    requiredFields.forEach(field => {
      if (!hasValue(field)) markError(field);
    });

    if (!emptyFields.length) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    showRequiredMessage();
    emptyFields[0].focus();
  }, true);

  form.addEventListener("reset", () => {
    requiredFields.forEach(clearError);
    errorBox.hidden = true;
  });
})();
