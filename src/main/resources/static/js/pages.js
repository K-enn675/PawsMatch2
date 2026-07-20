// pages.js
document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;

  // ---------------- INICIO ----------------
  if (page === "inicio") {
    const params = new URLSearchParams(window.location.search);
    if (params.has("error")) {
      const msgBox = document.getElementById("login-message");
      msgBox.textContent = "❌ Credenciales incorrectas. Intenta de nuevo.";
      msgBox.classList.remove("hidden");
      msgBox.style.color = "red";
    }
    // Mostrar saludo si está logueado
    fetch("/api/auth/me")
      .then(res => res.ok ? res.json() : null)
      .then(user => {
        if (user) {
          const msgBox = document.getElementById("login-message");
          msgBox.textContent = "👋 Bienvenido de nuevo, " + user.nombre;
          msgBox.classList.remove("hidden");
          msgBox.style.color = "green";
        }
      });
  }

  // ---------------- DASHBOARD CLIENTE ----------------
  if (page === "clienteDashboard") {
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(user => {
        document.querySelector("[data-user-name]").textContent = user.nombre;
      });

    fetch("/api/dashboard/cliente")
      .then(res => res.json())
      .then(data => {
        document.getElementById("metric-pets").textContent = data.mascotas;
        document.getElementById("metric-citas").textContent = data.citas;
        document.getElementById("metric-pending").textContent = data.pendientes;
      });
  }

  // ---------------- MASCOTAS CLIENTE ----------------
  if (page === "clienteMascotas") {
    fetch("/api/mascotas/cliente")
      .then(res => res.json())
      .then(mascotas => {
        const grid = document.getElementById("pets-grid");
        grid.innerHTML = "";
        mascotas.forEach(m => {
          const card = document.createElement("article");
          card.className = "card";
          card.innerHTML = `
            <h3>${m.nombre}</h3>
            <p>${m.especie} · ${m.raza || "Sin raza"}</p>
            <p>Edad: ${m.edad} años</p>
          `;
          grid.appendChild(card);
        });
      });
  }

  // ---------------- CITAS CLIENTE ----------------
  if (page === "clienteCitas") {
    fetch("/api/citas/cliente")
      .then(res => res.json())
      .then(citas => {
        const tbody = document.getElementById("client-citas-body");
        tbody.innerHTML = "";
        citas.forEach(c => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${c.fecha} ${c.hora}</td>
            <td>${c.mascota}</td>
            <td>${c.servicio || c.motivo}</td>
            <td>${c.estado}</td>
            <td>${c.veterinario || "-"}</td>
          `;
          tbody.appendChild(tr);
        });
      });
  }

  // ---------------- DASHBOARD RECEPCIÓN ----------------
  if (page === "recepcionDashboard") {
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(user => {
        document.querySelector("[data-user-name]").textContent = user.nombre;
      });

    fetch("/api/dashboard/recepcion")
      .then(res => res.json())
      .then(data => {
        document.getElementById("metric-total").textContent = data.totalCitas;
        document.getElementById("metric-pending").textContent = data.pendientes;
        document.getElementById("metric-confirmed").textContent = data.confirmadas;
      });
  }

  // ---------------- CITAS RECEPCIÓN ----------------
  if (page === "recepcionCitas") {
    fetch("/api/citas/recepcion")
      .then(res => res.json())
      .then(citas => {
        const tbody = document.getElementById("citas-body");
        tbody.innerHTML = "";
        citas.forEach(c => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${c.idCita}</td>
            <td>${c.fecha} ${c.hora}</td>
            <td>${c.mascota} / ${c.propietario}</td>
            <td>${c.servicio || c.motivo}</td>
            <td>${c.estado}</td>
            <td>${c.veterinario || "-"}</td>
            <td>
              <button class="btn-confirm" data-id="${c.idCita}">Confirmar</button>
              <button class="btn-cancel" data-id="${c.idCita}">Cancelar</button>
            </td>
          `;
          tbody.appendChild(tr);
        });
      });
  }

  // ---------------- DASHBOARD VETERINARIO ----------------
  if (page === "veterinarioDashboard") {
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(user => {
        document.querySelector("[data-user-name]").textContent = user.nombre;
      });

    fetch("/api/dashboard/veterinario")
      .then(res => res.json())
      .then(data => {
        document.getElementById("metric-assigned").textContent = data.asignadas;
        document.getElementById("metric-today").textContent = data.hoy;
        document.getElementById("metric-completed").textContent = data.completadas;
      });
  }

  // ---------------- PACIENTES VETERINARIO ----------------
  if (page === "veterinarioPacientes") {
    fetch("/api/veterinario/pacientes")
      .then(res => res.json())
      .then(pacientes => {
        const tbody = document.getElementById("patients-body");
        tbody.innerHTML = "";
        pacientes.forEach(p => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${p.idMascota}</td>
            <td>${p.nombre}</td>
            <td>${p.especie}</td>
            <td>${p.propietario}</td>
            <td><a href="/expediente-veterinario.html?idMascota=${p.idMascota}">Ver expediente</a></td>
          `;
          tbody.appendChild(tr);
        });
      });
  }

  // ---------------- EXPEDIENTE VETERINARIO ----------------
  if (page === "veterinarioExpediente") {
    const params = new URLSearchParams(window.location.search);
    const idMascota = params.get("idMascota");

    // Cargar vacunas
    fetch(`/api/vacunas/${idMascota}`)
      .then(res => res.json())
      .then(vacunas => {
        const tbody = document.getElementById("vaccines-body");
        tbody.innerHTML = "";
        vacunas.forEach(v => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${v.nombre}</td>
            <td>${v.fechaAplicacion}</td>
            <td>${v.proximaAplicacion || "-"}</td>
          `;
          tbody.appendChild(tr);
        });
      });
  }

  // ---------------- REPORTES ADMIN ----------------
  if (page === "adminReportes") {
    fetch("/api/reportes")
      .then(res => res.json())
      .then(reportes => {
        const tbody = document.getElementById("reports-body");
        tbody.innerHTML = "";
        reportes.forEach(r => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${r.idReporte}</td>
            <td>${r.tipo}</td>
            <td>${r.fecha}</td>
            <td>${r.administrador}</td>
          `;
          tbody.appendChild(tr);
        });
      });
  }

  // ---------------- USUARIOS ADMIN ----------------
  if (page === "adminUsuarios") {
    fetch("/api/usuarios")
      .then(res => res.json())
      .then(usuarios => {
        const tbody = document.getElementById("users-body");
        tbody.innerHTML = "";
        usuarios.forEach(u => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${u.idUsuario}</td>
            <td>${u.nombre}</td>
            <td>${u.correo}</td>
            <td>${u.rol}</td>
          `;
          tbody.appendChild(tr);
        });
      });
  }
});
