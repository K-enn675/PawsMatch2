(() => {
  const form = document.getElementById("registro-cliente-form");
  if (!form) return;

  const fields = {
    nombre: document.getElementById("nombre"),
    telefono: document.getElementById("telefono"),
    correo: document.getElementById("correo"),
    password: document.getElementById("password"),
    confirmarPassword: document.getElementById("confirmarPassword")
  };
  const requiredFields = Object.values(fields);
  const message = document.getElementById("registro-message");
  const passwordError = document.getElementById("password-error");
  const initialStatus = typeof registroStatus === "string" ? registroStatus : null;

  passwordError.textContent = "La contraseña debe tener mínimo 6 caracteres.";

  function showMessage(text, type) {
    message.textContent = text;
    message.className = `registro-message registro-message-${type}`;
  }

  function fieldContainer(field) {
    return field.closest(".input-icon") || field.parentElement;
  }

  function markError(field) {
    fieldContainer(field).classList.add("campo-error");
    field.setAttribute("aria-invalid", "true");
  }

  function clearError(field) {
    fieldContainer(field).classList.remove("campo-error");
    field.setAttribute("aria-invalid", "false");
  }

  function validEmail() {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.correo.value.trim());
  }

  function validPhone() {
    const value = fields.telefono.value.trim();
    const digits = value.replace(/\D/g, "");
    return /^[+\d\s()-]+$/.test(value) && digits.length >= 10 && digits.length <= 20;
  }

  function isCorrected(field) {
    if (field === fields.correo) return validEmail();
    if (field === fields.telefono) return validPhone();
    if (field === fields.password) return fields.password.value.length >= 6;
    if (field === fields.confirmarPassword) {
      return Boolean(fields.confirmarPassword.value)
        && fields.confirmarPassword.value === fields.password.value;
    }
    return Boolean(field.value.trim());
  }

  requiredFields.forEach(field => {
    field.addEventListener("input", () => {
      if (isCorrected(field)) clearError(field);
      if (field === fields.password && fields.password.value.length >= 6) {
        passwordError.classList.add("hidden");
      }
      if (fields.confirmarPassword.value
          && fields.confirmarPassword.value === fields.password.value) {
        clearError(fields.confirmarPassword);
      }
    });
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    event.stopImmediatePropagation();

    const emptyFields = requiredFields.filter(field => !field.value.trim());
    requiredFields.forEach(field => {
      if (!field.value.trim()) markError(field);
    });

    if (emptyFields.length) {
      showMessage("Completa todos los campos obligatorios.", "error");
      emptyFields[0].focus();
      return;
    }

    if (!validPhone()) {
      markError(fields.telefono);
      showMessage("Ingresa un teléfono válido.", "error");
      fields.telefono.focus();
      return;
    }

    if (!validEmail()) {
      markError(fields.correo);
      showMessage("Ingresa un correo electrónico válido.", "error");
      fields.correo.focus();
      return;
    }

    if (fields.password.value.length < 6) {
      markError(fields.password);
      passwordError.classList.remove("hidden");
      showMessage("La contraseña debe tener mínimo 6 caracteres.", "error");
      fields.password.focus();
      return;
    }

    if (fields.password.value !== fields.confirmarPassword.value) {
      markError(fields.confirmarPassword);
      showMessage("Las contraseñas no coinciden.", "error");
      fields.confirmarPassword.focus();
      return;
    }

    requiredFields.forEach(clearError);
    passwordError.classList.add("hidden");
    form.submit();
  }, true);

  if (initialStatus === "registrado") {
    showMessage("Cuenta creada correctamente. Ahora puedes iniciar sesión.", "success");
  } else if (initialStatus === "campos-obligatorios") {
    showMessage("Completa todos los campos obligatorios.", "error");
  } else if (initialStatus === "correo-invalido") {
    showMessage("Ingresa un correo electrónico válido.", "error");
  } else if (initialStatus === "telefono-invalido") {
    markError(fields.telefono);
    showMessage("Ingresa un teléfono válido.", "error");
  }
})();
