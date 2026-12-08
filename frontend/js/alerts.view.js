// Componente: Modulo 4 - Alertas de Mantenimiento (HU-10, HU-11, HU-12)
// Sprint 4 (HU-12): panel con el reporte de alertas y renovaciones.
const AlertsView = {
  props: ["user"],
  data() {
    return {
      alerts: [],
      contracts: [],
      clients: [],
      loading: false,
      errorMsg: "",
      successMsg: "",
      message: "",
      sortByDate: false,
      showContractModal: false,
      contractForm: { client: "", service: "", dueDate: "" },
      // Buscador, filtro y paginacion de ambos listados (correccion de evaluacion)
      alertsSearch: "",
      alertsStatusFilter: "",
      alertsPage: 1,
      contractsSearch: "",
      contractsStatusFilter: "",
      contractsPage: 1,
      pageSize: 5,
      // Reporte de alertas y renovaciones (HU-12)
      showReport: false,
      report: null,
      reportLoading: false,
      reportError: "",
      reportFilters: { from: "", to: "" },
      reportChart: null,
    };
  },
  computed: {
    hasInvalidReportRange() {
      return !!(this.reportFilters.from && this.reportFilters.to && this.reportFilters.from > this.reportFilters.to);
    },
    isAdmin() {
      return this.user.role === "administrador";
    },
    filteredAlerts() {
      const q = this.alertsSearch.trim().toLowerCase();
      return this.alerts.filter((alert) => {
        const matchesQuery =
          !q ||
          (alert.client && alert.client.name && alert.client.name.toLowerCase().includes(q)) ||
          (alert.message || "").toLowerCase().includes(q);
        const matchesStatus = !this.alertsStatusFilter || alert.status === this.alertsStatusFilter;
        return matchesQuery && matchesStatus;
      });
    },
    alertsTotalPages() {
      return Math.max(1, Math.ceil(this.filteredAlerts.length / this.pageSize));
    },
    paginatedAlerts() {
      const start = (this.alertsPage - 1) * this.pageSize;
      return this.filteredAlerts.slice(start, start + this.pageSize);
    },
    filteredContracts() {
      const q = this.contractsSearch.trim().toLowerCase();
      return this.contracts.filter((c) => {
        const matchesQuery =
          !q ||
          (c.client && c.client.name && c.client.name.toLowerCase().includes(q)) ||
          (c.service || "").toLowerCase().includes(q);
        const matchesStatus = !this.contractsStatusFilter || c.status === this.contractsStatusFilter;
        return matchesQuery && matchesStatus;
      });
    },
    contractsTotalPages() {
      return Math.max(1, Math.ceil(this.filteredContracts.length / this.pageSize));
    },
    paginatedContracts() {
      const start = (this.contractsPage - 1) * this.pageSize;
      return this.filteredContracts.slice(start, start + this.pageSize);
    },
  },
  watch: {
    alertsSearch() {
      this.alertsPage = 1;
    },
    alertsStatusFilter() {
      this.alertsPage = 1;
    },
    contractsSearch() {
      this.contractsPage = 1;
    },
    contractsStatusFilter() {
      this.contractsPage = 1;
    },
  },
  mounted() {
    this.loadAlerts();
    this.loadContracts();
    this.loadClients();
  },
  beforeUnmount() {
    if (this.reportChart) this.reportChart.destroy();
  },
  methods: {
    // ---- HU-12: reporte de alertas y renovaciones
    async toggleReport() {
      this.showReport = !this.showReport;
      if (this.showReport && !this.report) await this.loadReport();
    },
    async loadReport() {
      if (this.hasInvalidReportRange) {
        this.reportError = "La fecha inicial no puede ser posterior a la fecha final";
        return;
      }
      this.reportLoading = true;
      this.reportError = "";
      try {
        this.report = await ApiClient.getAlertsReport(this.reportFilters);
      } catch (error) {
        this.reportError = error.message;
      } finally {
        this.reportLoading = false;
      }
      await this.$nextTick();
      this.renderReportChart();
    },
    clearReportFilters() {
      this.reportFilters = { from: "", to: "" };
      this.loadReport();
    },
    renderReportChart() {
      if (this.reportChart) {
        this.reportChart.destroy();
        this.reportChart = null;
      }
      const canvas = this.$refs.alertsReportCanvas;
      if (!canvas || !this.report || !this.report.porMes || this.report.porMes.length === 0 || typeof Chart === "undefined") return;
      const rows = this.report.porMes;
      this.reportChart = new Chart(canvas.getContext("2d"), {
        type: "bar",
        data: {
          labels: rows.map((r) => r.mes),
          datasets: [
            { label: "Atendidas", data: rows.map((r) => r.atendidas), backgroundColor: "#2ecc71", borderRadius: 4 },
            { label: "Pendientes", data: rows.map((r) => r.generadas - r.atendidas), backgroundColor: "#f39c12", borderRadius: 4 },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { stepSize: 1 } } },
        },
      });
    },
    descargarReporteCSV() {
      const rows = (this.report && this.report.alerts) || [];
      if (rows.length === 0) return;
      const esc = (v) => `"${String(v === undefined || v === null ? "" : v).replace(/"/g, '""')}"`;
      const lines = [
        ["Cliente", "Servicio", "Estado", "Vencimiento", "Dias para vencer"].map(esc).join(","),
        ...rows.map((a) =>
          [a.client ? a.client.name : "N/D", a.contract ? a.contract.service : "N/D", a.status, this.formatDate(a.dueDate), a.daysToDue].map(esc).join(",")
        ),
      ];
      const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "reporte_alertas_zenith.csv";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    },
    formatPercent(value) {
      return value === null || value === undefined ? "N/D" : `${value}%`;
    },
    async loadClients() {
      try {
        this.clients = await ApiClient.getClients();
      } catch (error) {
        this.errorMsg = error.message;
      }
    },
    async loadContracts() {
      try {
        this.contracts = await ApiClient.getContracts();
      } catch (error) {
        this.errorMsg = error.message;
      }
    },
    async loadAlerts() {
      this.loading = true;
      this.message = "";
      try {
        const data = await ApiClient.getAlerts(this.sortByDate ? "dueDate" : null);
        if (Array.isArray(data)) {
          this.alerts = data;
        } else {
          this.alerts = data.alerts || [];
          this.message = data.message || "";
        }
      } catch (error) {
        this.errorMsg = error.message;
      } finally {
        this.loading = false;
      }
    },
    async toggleSort() {
      this.sortByDate = !this.sortByDate;
      await this.loadAlerts();
    },
    async generarAlertas() {
      this.errorMsg = "";
      try {
        const res = await ApiClient.generateAlerts();
        this.successMsg = res.message;
        await this.loadAlerts();
        await this.loadContracts();
      } catch (error) {
        this.errorMsg = error.message;
      }
    },
    async resolverAlerta(alert) {
      try {
        await ApiClient.resolveAlert(alert._id);
        await this.loadAlerts();
      } catch (error) {
        this.errorMsg = error.message;
      }
    },
    openContractModal() {
      this.contractForm = { client: this.clients[0] ? this.clients[0]._id : "", service: "", dueDate: "" };
      this.showContractModal = true;
    },
    async saveContract() {
      this.errorMsg = "";
      try {
        await ApiClient.createContract(this.contractForm);
        this.successMsg = "Contrato de mantenimiento registrado correctamente";
        this.showContractModal = false;
        await this.loadContracts();
      } catch (error) {
        this.errorMsg = error.message;
      }
    },
    diasRestantes(dueDate) {
      const hoy = new Date();
      const venc = new Date(dueDate);
      return Math.ceil((venc - hoy) / (1000 * 60 * 60 * 24));
    },
    formatDate(dateStr) {
      return new Date(dateStr).toLocaleDateString("es-CR");
    },
    statusClass(status) {
      if (status === "Vencido") return "text-bg-danger";
      if (status === "Por Vencer") return "text-bg-warning";
      if (status === "Renovado") return "text-bg-success";
      return "text-bg-secondary";
    },
  },
  template: `
    <div>
      <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2 action-toolbar">
        <h4 class="mb-0"><i class="bi bi-bell-fill me-2"></i>Alertas de Mantenimiento</h4>
        <div class="d-flex flex-wrap gap-2 action-buttons">
          <button class="btn btn-outline-dark" @click="toggleReport" data-test="toggle-report">
            <i class="bi bi-clipboard-data me-1"></i>{{ showReport ? 'Ocultar reporte' : 'Ver reporte' }}
          </button>
          <button class="btn btn-outline-secondary" @click="toggleSort">
            <i class="bi bi-sort-down me-1"></i>Ordenar por vencimiento
          </button>
          <button class="btn btn-outline-primary" @click="openContractModal">
            <i class="bi bi-plus-lg me-1"></i>Nuevo contrato
          </button>
          <button v-if="isAdmin" class="btn btn-primary" @click="generarAlertas">
            <i class="bi bi-arrow-repeat me-1"></i>Generar alertas ahora
          </button>
        </div>
      </div>

      <div v-if="successMsg" class="alert alert-success py-2">{{ successMsg }}</div>
      <div v-if="errorMsg" class="alert alert-danger py-2">{{ errorMsg }}</div>

      <!-- HU-12: reporte de alertas y renovaciones -->
      <div v-if="showReport" class="card p-3 mb-3" data-test="alerts-report">
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <h6 class="mb-0"><i class="bi bi-clipboard-data me-1"></i>Reporte de alertas y renovaciones</h6>
          <button class="btn btn-sm btn-outline-secondary" @click="descargarReporteCSV" :disabled="!(report && report.alerts && report.alerts.length)">
            <i class="bi bi-download me-1"></i>Descargar CSV
          </button>
        </div>
        <form class="row g-2 align-items-end mb-3" @submit.prevent="loadReport">
          <div class="col-6 col-md-3">
            <label class="form-label small mb-1">Alertas desde</label>
            <input type="date" class="form-control form-control-sm" v-model="reportFilters.from" />
          </div>
          <div class="col-6 col-md-3">
            <label class="form-label small mb-1">Hasta</label>
            <input type="date" class="form-control form-control-sm" v-model="reportFilters.to" />
          </div>
          <div class="col-12 col-md-4 d-flex gap-2 action-buttons">
            <button type="submit" class="btn btn-sm btn-primary" :disabled="reportLoading || hasInvalidReportRange">Aplicar</button>
            <button type="button" class="btn btn-sm btn-outline-secondary" @click="clearReportFilters" :disabled="reportLoading">Limpiar</button>
          </div>
        </form>
        <div v-if="hasInvalidReportRange" class="text-danger small mb-2">La fecha inicial no puede ser posterior a la fecha final.</div>
        <div v-if="reportError" class="alert alert-danger py-2">{{ reportError }}</div>
        <div v-if="reportLoading" class="text-center py-3"><span class="spinner-border spinner-border-sm"></span></div>
        <div v-else-if="report">
          <div v-if="report.message" class="alert alert-info py-2 mb-0">{{ report.message }}</div>
          <div v-else class="row g-3">
            <div class="col-6 col-md-3"><div class="border rounded p-2 h-100"><small class="text-muted">Alertas generadas</small><div class="h4 mb-0" data-test="report-total">{{ report.total }}</div></div></div>
            <div class="col-6 col-md-3"><div class="border rounded p-2 h-100"><small class="text-muted">Atendidas</small><div class="h4 mb-0 text-success">{{ report.atendidas }} <small class="text-muted fs-6">({{ formatPercent(report.porcentajeAtencion) }})</small></div></div></div>
            <div class="col-6 col-md-3"><div class="border rounded p-2 h-100"><small class="text-muted">Pendientes</small><div class="h4 mb-0 text-warning">{{ report.pendientes }}</div><small class="text-danger">{{ report.vencidasSinAtender }} ya vencida(s)</small></div></div>
            <div class="col-6 col-md-3"><div class="border rounded p-2 h-100"><small class="text-muted">Tiempo medio de atencion</small><div class="h4 mb-0">{{ report.tiempoPromedioAtencionDias === null ? 'N/D' : report.tiempoPromedioAtencionDias + ' d' }}</div></div></div>
            <div class="col-md-7">
              <div style="position: relative; height: 220px"><canvas ref="alertsReportCanvas"></canvas></div>
            </div>
            <div class="col-md-5">
              <div class="border rounded p-3 h-100">
                <h6 class="mb-2">Renovaciones</h6>
                <div>Renovados: <strong class="text-success">{{ report.renovaciones.renovados }}</strong></div>
                <div>Vencidos sin renovar: <strong class="text-danger">{{ report.renovaciones.vencidos }}</strong></div>
                <div class="mt-2">Tasa de renovacion: <strong>{{ formatPercent(report.renovaciones.tasaRenovacion) }}</strong></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="row g-3">
        <div class="col-md-7">
          <h6>Alertas pendientes</h6>
          <div v-if="message" class="alert alert-info py-2">{{ message }}</div>
          <div v-if="loading" class="text-center py-3"><span class="spinner-border"></span></div>
          <div v-else class="bg-white rounded shadow-sm p-2">
            <div class="d-flex flex-wrap gap-2 align-items-center p-2 table-toolbar">
              <div class="input-group input-group-sm" style="max-width: 240px">
                <span class="input-group-text"><i class="bi bi-search"></i></span>
                <input type="text" class="form-control" placeholder="Buscar cliente o mensaje" v-model="alertsSearch" />
              </div>
              <select class="form-select form-select-sm" style="max-width: 170px" v-model="alertsStatusFilter">
                <option value="">Todos los estados</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Atendida">Atendida</option>
              </select>
            </div>

            <div v-if="filteredAlerts.length === 0" class="text-center text-muted py-3">
              No se encontraron alertas con los filtros seleccionados
            </div>
            <div
              class="card mb-2 p-2 alert-card"
              :class="diasRestantes(alert.dueDate) < 0 ? 'vencido' : 'pendiente'"
              v-for="alert in paginatedAlerts"
              :key="alert._id"
            >
              <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
                <div>
                  <strong>{{ alert.client ? alert.client.name : 'Cliente eliminado' }}</strong>
                  <div class="small">{{ alert.message }}</div>
                  <div class="small text-muted">Vence: {{ formatDate(alert.dueDate) }}</div>
                </div>
                <div class="text-end">
                  <span class="badge" :class="alert.status === 'Atendida' ? 'text-bg-success' : 'text-bg-warning'">
                    {{ alert.status }}
                  </span>
                  <div v-if="alert.status === 'Pendiente'" class="mt-1">
                    <button class="btn btn-sm btn-outline-success" @click="resolverAlerta(alert)">
                      <i class="bi bi-check-lg me-1"></i>Marcar atendida
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <pagination-bar :current-page="alertsPage" :total-pages="alertsTotalPages" @change="alertsPage = $event"></pagination-bar>
          </div>
        </div>

        <div class="col-md-5">
          <h6>Contratos de mantenimiento</h6>
          <div class="bg-white rounded shadow-sm p-2">
            <div class="d-flex flex-wrap gap-2 align-items-center p-2 table-toolbar">
              <div class="input-group input-group-sm" style="max-width: 220px">
                <span class="input-group-text"><i class="bi bi-search"></i></span>
                <input type="text" class="form-control" placeholder="Buscar cliente o servicio" v-model="contractsSearch" />
              </div>
              <select class="form-select form-select-sm" style="max-width: 160px" v-model="contractsStatusFilter">
                <option value="">Todos los estados</option>
                <option value="Activo">Activo</option>
                <option value="Por Vencer">Por Vencer</option>
                <option value="Vencido">Vencido</option>
                <option value="Renovado">Renovado</option>
              </select>
            </div>

            <div v-if="filteredContracts.length === 0" class="text-center text-muted py-3">
              No se encontraron contratos con los filtros seleccionados
            </div>
            <div class="list-group list-group-flush">
              <div class="list-group-item" v-for="c in paginatedContracts" :key="c._id">
                <div class="d-flex justify-content-between flex-wrap gap-1">
                  <span>{{ c.client ? c.client.name : 'N/D' }} - {{ c.service }}</span>
                  <span class="badge" :class="statusClass(c.status)">{{ c.status }}</span>
                </div>
                <small class="text-muted">Vence: {{ formatDate(c.dueDate) }}</small>
              </div>
            </div>

            <pagination-bar :current-page="contractsPage" :total-pages="contractsTotalPages" @change="contractsPage = $event"></pagination-bar>
          </div>
        </div>
      </div>

      <!-- Modal nuevo contrato -->
      <div v-if="showContractModal" class="modal d-block" style="background: rgba(0,0,0,0.5)">
        <div class="modal-dialog">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Nuevo contrato de mantenimiento</h5>
              <button class="btn-close" @click="showContractModal = false"></button>
            </div>
            <div class="modal-body">
              <div v-if="errorMsg" class="alert alert-danger py-2">{{ errorMsg }}</div>
              <form @submit.prevent="saveContract">
                <div class="mb-3">
                  <label class="form-label">Cliente *</label>
                  <select class="form-select" v-model="contractForm.client" required>
                    <option v-for="c in clients" :key="c._id" :value="c._id">{{ c.name }}</option>
                  </select>
                </div>
                <div class="mb-3">
                  <label class="form-label">Servicio *</label>
                  <input class="form-control" v-model="contractForm.service" required placeholder="Ej: Mantenimiento preventivo mensual" />
                </div>
                <div class="mb-3">
                  <label class="form-label">Fecha de vencimiento *</label>
                  <input type="date" class="form-control" v-model="contractForm.dueDate" required />
                </div>
                <div class="text-end action-buttons d-flex justify-content-end">
                  <button type="button" class="btn btn-secondary" @click="showContractModal = false">Cancelar</button>
                  <button type="submit" class="btn btn-primary">Guardar contrato</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
};
