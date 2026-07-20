// common.js

// ------------------- LOGOUT -------------------
function logout() {
  apiFetch("/api/auth/logout", { method: "POST" })
    .then(() => {
      window.location.href = "/login.html";
    })
    .catch(() => {
      alert("Error al cerrar sesión.");
    });
}

// ------------------- MENSAJES -------------------
function showMessage(id, text, type = "info") {
  const box = document.getElementById(id);
  if (!box) return;
  box.textContent = text;
  box.classList.remove("hidden");
  box.style.marginTop = "10px";

  switch (type) {
    case "error":
      box.style.color = "red";
      break;
    case "success":
      box.style.color = "green";
      break;
    default:
      box.style.color = "black";
  }
}

// ------------------- API FETCH -------------------
async function apiFetch(url, options = {}) {
  const defaultHeaders = {
    "Content-Type": "application/json"
  };

  options.headers = { ...defaultHeaders, ...(options.headers || {}) };

  try {
    const res = await fetch(url, options);
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || "Error en la petición");
    }
    // Si la respuesta es JSON, la devolvemos; si no, regresamos null
    const contentType = res.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      return await res.json();
    }
    return null;
  } catch (err) {
    console.error("API error:", err);
    throw err;
  }
}

// ------------------- FORM HANDLER -------------------
function handleForm(formId, endpoint, messageId) {
  const form = document.getElementById(formId);
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());

    try {
      await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify(data)
      });
      showMessage(messageId, "✅ Registro exitoso", "success");
      form.reset();
    } catch (err) {
      showMessage(messageId, "❌ Error: " + err.message, "error");
    }
  });
}



