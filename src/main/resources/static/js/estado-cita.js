document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("appointment-status-form");
  const folioInput = document.getElementById("folio");
  const submitButton = document.getElementById("status-submit");
  const errorBox = document.getElementById("status-error");
  const resultCard = document.getElementById("status-result");
  const folioPattern = /^PM-CE-\d{4}-\d{3,}$/;

  if (!form || !folioInput || !submitButton) {
    return;
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    consultarFolio(folioInput.value);
  });

  const queryFolio = new URLSearchParams(window.location.search).get("folio");

  if (queryFolio) {
    folioInput.value = normalizarFolio(queryFolio);
    consultarFolio(folioInput.value);
  }

  async function consultarFolio(rawFolio) {
    const folio = normalizarFolio(rawFolio);
    const match = folio.match(folioPattern);

    folioInput.value = folio;
    ocultarError();
    resultCard.hidden = true;

    if (!folio) {
      mostrarError("Ingresa el folio de tu cita.");
      folioInput.focus();
      return;
    }

    if (!match) {
      mostrarError("Ingresa un folio válido con el formato PM-CE-2026-XXX.");
      folioInput.focus();
      return;
    }

    const originalButtonContent = submitButton.innerHTML;
    submitButton.disabled = true;
    submitButton.textContent = "Consultando...";

    try {
      let response;

      try {
        response = await fetch(
          `/api/citas/estado/folio/${encodeURIComponent(folio)}`
        );
      } catch (error) {
        throw new Error("No se pudo consultar el estado de la cita.");
      }

      const contentType = response.headers.get("content-type") || "";
      let data = null;

      if (contentType.includes("application/json")) {
        try {
          data = await response.json();
        } catch (error) {
          throw new Error("No se pudo consultar el estado de la cita.");
        }
      }

      if (!response.ok) {
        throw new Error(
          response.status === 404
            ? "No encontramos una cita con ese folio."
            : data?.message || "No se pudo consultar el estado de la cita."
        );
      }

      if (!data) {
        throw new Error("No se pudo consultar el estado de la cita.");
      }

      renderizarResultado(data);
      actualizarUrl(folio);
    } catch (error) {
      mostrarError(
        error.message || "No se pudo consultar el estado de la cita."
      );
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = originalButtonContent;
    }
  }

  function renderizarResultado(data) {
    const estado = data.estado || "Pendiente";
    const cancelada = ["Cancelada", "Rechazada"].includes(estado);
    const badge = document.getElementById("status-badge");

    badge.className = `appointment-status ${claseEstado(estado)}`;
    badge.textContent = ["Confirmada", "PROGRAMADA"].includes(estado) ? "Cita confirmada"
      : estado === "EN_ESPERA" ? "En espera"
      : estado === "EN_CONSULTA" ? "En atención"
      : ["COMPLETADA", "Completada"].includes(estado) ? "Consulta completada"
      : cancelada ? "Cita cancelada" : "Pendiente";
    asignarTexto("status-message", mensajeEstado(estado));
    asignarTexto("result-folio", data.folio || folioInput.value);
    asignarTexto("result-pet", data.mascota || "Sin mascota");
    asignarTexto("result-service", data.servicio || "Sin servicio");
    asignarTexto("result-date", formatearFecha(data.fecha));
    asignarTexto("result-time", formatearHora(data.hora));

    const commentBlock = document.getElementById("reception-comment-block");
    const newButton = document.getElementById("new-appointment-button");
    const receptionComment = String(data.comentarioRecepcion || "").trim();
    const fallback = estado === "Confirmada"
      ? "Tu cita fue aceptada. Te esperamos en la fecha y hora indicada."
      : cancelada ? "" : "Aún no hay comentarios de recepción.";
    document.getElementById("reception-comment-title").textContent =
      cancelada ? "Motivo de cancelación" : "Comentario de recepción";
    document.getElementById("reception-comment-text").textContent = receptionComment || fallback;
    commentBlock.hidden = !(receptionComment || fallback);
    newButton.hidden = !cancelada;

    resultCard.hidden = false;
    resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function mensajeEstado(estado) {
    return {
      Pendiente: "Tu solicitud está en revisión. Nos comunicaremos contigo pronto.",
      Confirmada: "Tu cita ha sido aceptada.",
      PROGRAMADA: "Cita confirmada.",
      EN_ESPERA: "Tu mascota ya está registrada en recepción.",
      EN_CONSULTA: "Tu mascota se encuentra en atención.",
      COMPLETADA: "Consulta completada.",
      Completada: "Consulta completada.",
      Cancelada: "Tu cita ha sido cancelada.",
      Rechazada: "Tu cita ha sido cancelada."
    }[estado] || "Consulta los datos actuales de tu solicitud.";
  }

  function claseEstado(estado) {
    return {
      Pendiente: "status-pendiente",
      Confirmada: "status-confirmada",
      PROGRAMADA: "status-confirmada",
      EN_ESPERA: "status-pendiente",
      EN_CONSULTA: "status-confirmada",
      COMPLETADA: "status-confirmada",
      Completada: "status-confirmada",
      Cancelada: "status-cancelada",
      Rechazada: "status-cancelada"
    }[estado] || "status-pendiente";
  }

  function mostrarError(texto) {
    errorBox.textContent = texto;
    errorBox.hidden = false;
  }

  function ocultarError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function normalizarFolio(valor) {
    return String(valor || "").trim().toUpperCase();
  }

  function actualizarUrl(folio) {
    const url = new URL(window.location.href);
    url.searchParams.set("folio", folio);
    window.history.replaceState({}, "", url);
  }

  function formatearFecha(valor) {
    if (!valor) {
      return "Sin fecha";
    }

    return new Intl.DateTimeFormat("es-MX", {
      day: "2-digit",
      month: "long",
      year: "numeric"
    }).format(new Date(`${valor}T00:00:00`));
  }

  function formatearHora(valor) {
    if (!valor) {
      return "Sin hora";
    }

    const [horas, minutos] = String(valor).split(":").map(Number);
    const fecha = new Date();
    fecha.setHours(horas, minutos, 0, 0);
    return new Intl.DateTimeFormat("es-MX", {
      hour: "2-digit",
      minute: "2-digit"
    }).format(fecha);
  }

  function asignarTexto(id, valor) {
    const elemento = document.getElementById(id);
    if (elemento) {
      elemento.textContent = valor;
    }
  }
});
