// Componente: Modulo 5 - Reportes (HU-13, HU-14, HU-15)
// Sprint 4: filtros por periodo y servicio, indicadores clave (ticket promedio,
// tasa de conversion y de renovacion), graficos, descarga en CSV y medicion del
// tiempo de carga (requisito de rendimiento: menos de 2 segundos).
const ReportsView = {
  props: ["user"],
  data() {
    return {
      loading: true,
      errorMsg: "",
      sales: null,
      maintenance: null,
      active: null,
      // Filtros del reporte de ventas (HU-13) y de oportunidades activas (HU-15)
      filters: { from: "", to: "", serviceType: "" },
      serviceTypes: ["Pagina Web", "Sistema a la Medida", "Codigo QR", "Hosting", "Mantenimiento"],
      // Tiempo total de carga de los tres reportes, en milisegundos
      loadMs: null,
      charts: {},
      chartError: "",
      // Buscador y paginacion de las tablas de detalle
      salesSearch: "",
      salesPage: 1,
      activeSearch: "",
      activePage: 1,
      proximosSearch: "",
      proximosPage: 1,
      pageSize: 5,
    };
  },
  computed: {
    loadSeconds() {
      return this.loadMs === null ? "" : (this.loadMs / 1000).toFixed(2);
    },
    withinTarget() {
      return this.loadMs !== null && this.loadMs < 2000;
    },
    filteredSales() {
      const list = (this.sales && this.sales.opportunities) || [];
      const q = this.salesSearch.trim().toLowerCase();
      if (!q) return list;
      return list.filter(
        (op) =>
          (op.title || "").toLowerCase().includes(q) ||
          (op.client && op.client.name && op.client.name.toLowerCase().includes(q))
      );
    },
    salesTotalPages() {
      return Math.max(1, Math.ceil(this.filteredSales.length / this.pageSize));
    },
    paginatedSales() {
      const start = (this.salesPage - 1) * this.pageSize;
      return this.filteredSales.slice(start, start + this.pageSize);
    },
    filteredActive() {
      const list = (this.active && this.active.opportunities) || [];
      const q = this.activeSearch.trim().toLowerCase();
      if (!q) return list;
      return list.filter(
        (op) =>
          (op.title || "").toLowerCase().includes(q) ||
          (op.client && op.client.name && op.client.name.toLowerCase().includes(q))
      );
    },
    activeTotalPages() {
      return Math.max(1, Math.ceil(this.filteredActive.length / this.pageSize));
    },
    paginatedActive() {
      const start = (this.activePage - 1) * this.pageSize;
      return this.filteredActive.slice(start, start + this.pageSize);
    },
    filteredProximos() {
      const list = (this.maintenance && this.maintenance.proximosVencimientos) || [];
      const q = this.proximosSearch.trim().toLowerCase();
      if (!q) return list;
      return list.filter(
        (c) =>
          (c.service || "").toLowerCase().includes(q) ||
          (c.client && c.client.name && c.client.name.toLowerCase().includes(q))
      );
    },
    proximosTotalPages() {
      return Math.max(1, Math.ceil(this.filteredProximos.length / this.pageSize));
    },
    paginatedProximos() {
      const start = (this.proximosPage - 1) * this.pageSize;
      return this.filteredProximos.slice(start, start + this.pageSize);
    },
    // Porcentaje de contratos vigentes (activos + por vencer + renovados)
    maintenanceHealthPercent() {
      if (!this.maintenance || !this.maintenance.total) return 0;
      const r = this.maintenance.resumen;
      return Math.round(((r.activos + r.porVencer + r.renovados) / this.maintenance.total) * 100);
    },
    hasInvalidRange() {
      return !!(this.filters.from && this.filters.to && this.filters.from > this.filters.to);
    },
  },
  watch: {
    salesSearch() {
      this.salesPage = 1;
    },
    activeSearch() {
      this.activePage = 1;
    },
    proximosSearch() {
      this.proximosPage = 1;
    },
  },
  async mounted() {
    await this.loadAll();
  },
  beforeUnmount() {
    // Los graficos de Chart.js se destruyen para no dejar canvas huerfanos en memoria
    Object.values(this.charts).forEach((chart) => chart && chart.destroy());
  },
  methods: {
    async loadAll() {
      if (this.hasInvalidRange) {
        this.errorMsg = "La fecha inicial no puede ser posterior a la fecha final";
        return;
      }
      this.loading = true;
      this.errorMsg = "";
      const started = performance.now();
      try {
        const [sales, maintenance, active] = await Promise.all([
          ApiClient.getSalesReport(this.filters),
          ApiClient.getMaintenanceReport(),
          ApiClient.getActiveOpportunitiesReport({ serviceType: this.filters.serviceType }),
        ]);
        this.sales = sales;
        this.maintenance = maintenance;
        this.active = active;
        this.salesPage = 1;
        this.activePage = 1;
      } catch (error) {
        this.errorMsg = error.message;
      } finally {
        this.loadMs = Math.round(performance.now() - started);
        this.loading = false;
      }
      // Los <canvas> solo existen cuando Vue termino de quitar el spinner
      await this.$nextTick();
      this.renderCharts();
    },
    clearFilters() {
      this.filters = { from: "", to: "", serviceType: "" };
      this.loadAll();
    },
    renderCharts() {
      if (!this.sales || !this.maintenance || !this.active) return;
      if (typeof Chart === "undefined") {
        this.chartError = "No se pudo cargar la libreria de graficos. Revise su conexion y recargue la pagina.";
        return;
      }
      this.chartError = "";

      this.drawChart("salesMonth", "salesMonthCanvas", this.sales.porMes && this.sales.porMes.length, () => {
        const rows = this.sales.porMes;
        return {
          type: "bar",
          data: {
            labels: rows.map((r) => r.mes),
            datasets: [{ label: "Monto vendido (CRC)", data: rows.map((r) => r.monto), backgroundColor: "#1f3b73", borderRadius: 4 }],
          },
          options: this.barOptions(),
        };
      });

      this.drawChart("salesService", "salesServiceCanvas", this.sales.porServicio && this.sales.porServicio.length, () => {
        const rows = this.sales.porServicio;
        return {
          type: "doughnut",
          data: {
            labels: rows.map((r) => r.serviceType),
            datasets: [{ data: rows.map((r) => r.monto), backgroundColor: ["#1f3b73", "#2ecc71", "#f39c12", "#e74c3c", "#8e44ad"] }],
          },
          options: { responsive: true, maintainAspectRatio: false },
        };
      });

      this.drawChart("maintenance", "maintenanceCanvas", this.maintenance.total, () => {
        const r = this.maintenance.resumen;
        return {
          type: "doughnut",
          data: {
            labels: ["Activos", "Por vencer", "Vencidos", "Renovados"],
            datasets: [{ data: [r.activos, r.porVencer, r.vencidos, r.renovados], backgroundColor: ["#2ecc71", "#f39c12", "#e74c3c", "#1f3b73"] }],
          },
          options: { responsive: true, maintainAspectRatio: false },
        };
      });

      this.drawChart("activeStage", "activeStageCanvas", this.active.total, () => {
        const rows = this.active.porEtapa;
        return {
          type: "bar",
          data: {
            labels: rows.map((r) => r.etapa),
            datasets: [{ label: "Valor del pipeline (CRC)", data: rows.map((r) => r.monto), backgroundColor: "#2ecc71", borderRadius: 4 }],
          },
          options: { ...this.barOptions(), indexAxis: "y" },
        };
      });
    },
    barOptions() {
      return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true }, x: { beginAtZero: true } },
      };
    },
    drawChart(key, refName, hasData, buildConfig) {
      if (this.charts[key]) {
        this.charts[key].destroy();
        this.charts[key] = null;
      }
      const canvas = this.$refs[refName];
      if (!canvas || !hasData) return;
      this.charts[key] = new Chart(canvas.getContext("2d"), buildConfig());
    },
    // ---- Descargas CSV (con BOM para que Excel respete las tildes)
    downloadCsv(filename, header, rows) {
      if (rows.length === 0) return;
      const esc = (value) => `"${String(value === undefined || value === null ? "" : value).replace(/"/g, '""')}"`;
      const csv = [header.map(esc).join(","), ...rows.map((row) => row.map(esc).join(","))].join("\n");
      const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    },
    descargarVentasCSV() {
      this.downloadCsv(
        "reporte_ventas_zenith.csv",
        ["Cliente", "Titulo", "Servicio", "Fecha de cierre", "Monto (CRC)"],
        (this.sales.opportunities || []).map((op) => [op.client ? op.client.name : "N/D", op.title, op.serviceType, this.formatDate(op.closedAt), op.amount || 0])
      );
    },
    descargarMantenimientosCSV() {
      this.downloadCsv(
        "reporte_mantenimientos_zenith.csv",
        ["Cliente", "Servicio", "Estado", "Vencimiento", "Dias restantes"],
        (this.maintenance.contracts || []).map((c) => [c.client ? c.client.name : "N/D", c.service, c.status, this.formatDate(c.dueDate), c.daysLeft])
      );
    },
    descargarActivasCSV() {
      this.downloadCsv(
        "reporte_oportunidades_activas_zenith.csv",
        ["Cliente", "Titulo", "Servicio", "Etapa", "Responsable", "Monto (CRC)"],
        (this.active.opportunities || []).map((op) => [op.client ? op.client.name : "N/D", op.title, op.serviceType, op.stage, op.assignedTo ? op.assignedTo.name : "Sin asignar", op.amount || 0])
      );
    },
    formatMoney(amount) {
      return new Intl.NumberFormat("es-CR", { style: "currency", currency: "CRC", maximumFractionDigits: 0 }).format(amount || 0);
    },
    formatPercent(value) {
      return value === null || value === undefined ? "N/D" : `${value}%`;
    },
    formatDate(dateStr) {
      return dateStr ? new Date(dateStr).toLocaleDateString("es-CR") : "N/D";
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
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <h4 class="mb-0"><i class="bi bi-bar-chart-fill me-2"></i>Reportes</h4>
        <span v-if="loadMs !== null" class="badge" :class="withinTarget ? 'text-bg-success' : 'text-bg-warning'" data-test="load-time">
          <i class="bi bi-stopwatch me-1"></i>Cargado en {{ loadSeconds }} s
        </span>
      </div>

      <!-- Filtros -->
      <div class="card p-3 mb-3">
        <form class="row g-2 align-items-end" @submit.prevent="loadAll">
          <div class="col-6 col-md-3">
            <label class="form-label small mb-1">Desde</label>
            <input type="date" class="form-control form-control-sm" v-model="filters.from" />
          </div>
          <div class="col-6 col-md-3">
            <label class="form-label small mb-1">Hasta</label>
            <input type="date" class="form-control form-control-sm" v-model="filters.to" />
          </div>
          <div class="col-12 col-md-3">
            <label class="form-label small mb-1">Tipo de servicio</label>
            <select class="form-select form-select-sm" v-model="filters.serviceType">
              <option value="">Todos</option>
              <option v-for="s in serviceTypes" :key="s" :value="s">{{ s }}</option>
            </select>
          </div>
          <div class="col-12 col-md-3 d-flex gap-2 action-buttons">
            <button type="submit" class="btn btn-sm btn-primary" :disabled="loading || hasInvalidRange">
              <i class="bi bi-funnel me-1"></i>Aplicar
            </button>
            <button type="button" class="btn btn-sm btn-outline-secondary" @click="clearFilters" :disabled="loading">Limpiar</button>
          </div>
        </form>
        <div v-if="hasInvalidRange" class="text-danger small mt-2">La fecha inicial no puede ser posterior a la fecha final.</div>
        <div class="text-muted small mt-2">
          El periodo aplica a las ventas; el tipo de servicio aplica a ventas y oportunidades activas. El reporte de mantenimientos muestra siempre el estado actual de los contratos.
        </div>
      </div>

      <div v-if="errorMsg" class="alert alert-danger py-2">{{ errorMsg }}</div>
      <div v-if="chartError" class="alert alert-warning py-2">{{ chartError }}</div>
      <div v-if="loading" class="text-center py-4"><span class="spinner-border"></span></div>

      <div v-else-if="sales && maintenance && active" class="row g-3">
        <!-- HU-13: ventas -->
        <div class="col-12"><h5 class="mb-0"><i class="bi bi-graph-up-arrow me-2"></i>Ventas</h5></div>
        <div class="col-6 col-md-3">
          <div class="card stat-card p-3 h-100">
            <small class="text-muted">Ventas cerradas</small>
            <h3 class="fw-bold mb-0" data-test="sales-total">{{ sales.totalVentas }}</h3>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card stat-card p-3 h-100">
            <small class="text-muted">Monto total</small>
            <h5 class="fw-bold mb-0" data-test="sales-amount">{{ formatMoney(sales.montoTotal) }}</h5>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card stat-card p-3 h-100">
            <small class="text-muted">Ticket promedio</small>
            <h5 class="fw-bold mb-0">{{ formatMoney(sales.ticketPromedio) }}</h5>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card stat-card p-3 h-100">
            <small class="text-muted">Tasa de conversion</small>
            <h3 class="fw-bold mb-0">{{ formatPercent(sales.tasaConversion) }}</h3>
            <small class="text-muted">{{ sales.oportunidadesPerdidas }} perdida(s)</small>
          </div>
        </div>

        <div v-if="sales.message" class="col-12"><div class="alert alert-info py-2 mb-0">{{ sales.message }}</div></div>
        <template v-else>
          <div class="col-md-7">
            <div class="card chart-card p-3 h-100">
              <h6 class="mb-2">Ventas por mes</h6>
              <div style="position: relative; height: 260px"><canvas ref="salesMonthCanvas"></canvas></div>
            </div>
          </div>
          <div class="col-md-5">
            <div class="card chart-card p-3 h-100">
              <h6 class="mb-2">Ventas por tipo de servicio</h6>
              <div style="position: relative; height: 260px"><canvas ref="salesServiceCanvas"></canvas></div>
            </div>
          </div>
        </template>

        <div class="col-12">
          <div class="card p-3">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
              <h6 class="mb-0">Detalle de ventas cerradas</h6>
              <button class="btn btn-sm btn-outline-secondary" @click="descargarVentasCSV" :disabled="!(sales.opportunities && sales.opportunities.length)">
                <i class="bi bi-download me-1"></i>Descargar CSV
              </button>
            </div>
            <div class="d-flex flex-wrap gap-2 align-items-center mb-2 table-toolbar">
              <div class="input-group input-group-sm" style="max-width: 280px">
                <span class="input-group-text"><i class="bi bi-search"></i></span>
                <input type="text" class="form-control" placeholder="Buscar por cliente o titulo" v-model="salesSearch" />
              </div>
              <span class="text-muted small ms-auto">{{ filteredSales.length }} resultado(s)</span>
            </div>
            <div class="table-responsive">
              <table class="table table-sm table-hover align-middle mb-0 table-stack">
                <thead><tr><th>Cliente</th><th>Titulo</th><th>Servicio</th><th>Cierre</th><th class="text-end">Monto</th></tr></thead>
                <tbody>
                  <tr v-if="filteredSales.length === 0"><td colspan="5" class="text-center text-muted py-3">No hay ventas para mostrar</td></tr>
                  <tr v-for="op in paginatedSales" :key="op._id">
                    <td data-label="Cliente">{{ op.client ? op.client.name : 'N/D' }}</td>
                    <td data-label="Titulo">{{ op.title }}</td>
                    <td data-label="Servicio">{{ op.serviceType }}</td>
                    <td data-label="Cierre">{{ formatDate(op.closedAt) }}</td>
                    <td data-label="Monto" class="text-end">{{ formatMoney(op.amount) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <pagination-bar :current-page="salesPage" :total-pages="salesTotalPages" @change="salesPage = $event"></pagination-bar>
          </div>
        </div>

        <!-- HU-14: mantenimientos -->
        <div class="col-12 mt-3"><h5 class="mb-0"><i class="bi bi-tools me-2"></i>Mantenimientos</h5></div>
        <div v-if="maintenance.message" class="col-12"><div class="alert alert-info py-2 mb-0">{{ maintenance.message }}</div></div>
        <template v-else>
          <div class="col-md-4">
            <div class="card stat-card p-3 h-100">
              <ul class="list-unstyled mb-2">
                <li>Activos: <strong>{{ maintenance.resumen.activos }}</strong></li>
                <li>Por vencer: <strong class="text-warning">{{ maintenance.resumen.porVencer }}</strong></li>
                <li>Vencidos: <strong class="text-danger">{{ maintenance.resumen.vencidos }}</strong></li>
                <li>Renovados: <strong class="text-success">{{ maintenance.resumen.renovados }}</strong></li>
              </ul>
              <div class="small text-muted mb-1">Contratos vigentes: {{ maintenanceHealthPercent }}%</div>
              <div class="progress mb-2" style="height: 8px">
                <div class="progress-bar bg-success" role="progressbar" :style="{ width: maintenanceHealthPercent + '%' }"></div>
              </div>
              <div class="small">Tasa de renovacion: <strong>{{ formatPercent(maintenance.tasaRenovacion) }}</strong></div>
            </div>
          </div>
          <div class="col-md-4">
            <div class="card chart-card p-3 h-100">
              <h6 class="mb-2">Estado de los contratos</h6>
              <div style="position: relative; height: 220px"><canvas ref="maintenanceCanvas"></canvas></div>
            </div>
          </div>
          <div class="col-md-4">
            <div class="card p-3 h-100">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="mb-0">Proximos vencimientos (30 dias)</h6>
                <button class="btn btn-sm btn-outline-secondary" @click="descargarMantenimientosCSV" title="Descargar todos los contratos">
                  <i class="bi bi-download"></i>
                </button>
              </div>
              <input v-if="maintenance.proximosVencimientos.length > 0" v-model="proximosSearch" type="search" class="form-control form-control-sm mb-2" placeholder="Buscar por cliente o servicio" aria-label="Buscar proximos vencimientos" />
              <div v-if="maintenance.proximosVencimientos.length === 0" class="text-muted small">No hay contratos por vencer en los proximos 30 dias.</div>
              <div v-else-if="filteredProximos.length === 0" class="text-muted small">Sin resultados para la busqueda.</div>
              <ul class="list-group list-group-flush">
                <li v-for="c in paginatedProximos" :key="c._id" class="list-group-item px-0 py-1 small">
                  <div class="d-flex justify-content-between">
                    <span>{{ c.client ? c.client.name : 'N/D' }}</span>
                    <span class="badge" :class="statusClass(c.status)">{{ c.daysLeft }} d</span>
                  </div>
                  <span class="text-muted">{{ c.service }} - {{ formatDate(c.dueDate) }}</span>
                </li>
              </ul>
              <pagination-bar v-if="filteredProximos.length > pageSize" class="mt-2" :current-page="proximosPage" :total-pages="proximosTotalPages" @change="proximosPage = $event"></pagination-bar>
            </div>
          </div>
        </template>

        <!-- HU-15: oportunidades activas -->
        <div class="col-12 mt-3"><h5 class="mb-0"><i class="bi bi-lightning-charge-fill me-2"></i>Oportunidades activas</h5></div>
        <div class="col-6 col-md-3">
          <div class="card stat-card p-3 h-100">
            <small class="text-muted">En proceso</small>
            <h3 class="fw-bold mb-0" data-test="active-total">{{ active.total }}</h3>
          </div>
        </div>
        <div class="col-6 col-md-3">
          <div class="card stat-card p-3 h-100">
            <small class="text-muted">Valor del pipeline</small>
            <h5 class="fw-bold mb-0">{{ formatMoney(active.valorTotal) }}</h5>
          </div>
        </div>
        <div class="col-12 col-md-6">
          <div class="card chart-card p-3 h-100">
            <h6 class="mb-2">Valor por etapa</h6>
            <div v-if="active.total" style="position: relative; height: 180px"><canvas ref="activeStageCanvas"></canvas></div>
            <div v-else class="text-muted small py-3 text-center">No hay oportunidades activas para el filtro seleccionado.</div>
          </div>
        </div>

        <div class="col-12">
          <div class="card p-3">
            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
              <h6 class="mb-0">Detalle de oportunidades activas</h6>
              <button class="btn btn-sm btn-outline-secondary" @click="descargarActivasCSV" :disabled="!active.total">
                <i class="bi bi-download me-1"></i>Descargar CSV
              </button>
            </div>
            <div class="d-flex flex-wrap gap-2 align-items-center mb-2 table-toolbar">
              <div class="input-group input-group-sm" style="max-width: 280px">
                <span class="input-group-text"><i class="bi bi-search"></i></span>
                <input type="text" class="form-control" placeholder="Buscar por cliente o titulo" v-model="activeSearch" />
              </div>
              <span class="text-muted small ms-auto">{{ filteredActive.length }} resultado(s)</span>
            </div>
            <div class="table-responsive">
              <table class="table table-sm table-hover align-middle mb-0 table-stack">
                <thead><tr><th>Cliente</th><th>Titulo</th><th>Etapa</th><th>Responsable</th><th class="text-end">Monto</th></tr></thead>
                <tbody>
                  <tr v-if="filteredActive.length === 0"><td colspan="5" class="text-center text-muted py-3">No hay oportunidades para mostrar</td></tr>
                  <tr v-for="op in paginatedActive" :key="op._id">
                    <td data-label="Cliente">{{ op.client ? op.client.name : 'N/D' }}</td>
                    <td data-label="Titulo">{{ op.title }}</td>
                    <td data-label="Etapa"><span class="badge text-bg-secondary">{{ op.stage }}</span></td>
                    <td data-label="Responsable">{{ op.assignedTo ? op.assignedTo.name : 'Sin asignar' }}</td>
                    <td data-label="Monto" class="text-end">{{ formatMoney(op.amount) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <pagination-bar :current-page="activePage" :total-pages="activeTotalPages" @change="activePage = $event"></pagination-bar>
          </div>
        </div>
      </div>
    </div>
  `,
};
