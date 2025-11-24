import { Inventario, Estadisticas as EstadModel, UsuarioSesion, Producto } from './modelos.js';

class VistaEstadisticas {
  constructor() {
    this.sesion = new UsuarioSesion();
    if (!this.sesion.estaLogueado()) {
      alert('Debes iniciar sesión para ver las estadísticas.');
      location.href = 'login.html';
      return;
    }

    this.inventario = new Inventario(this.sesion.usuarioActivo);
    this.estadisticasModel = new EstadModel(this.sesion.usuarioActivo);

    this.resumenTotales = document.getElementById('resumenTotales');
    this.tablaBody = document.querySelector('#tablaProductos tbody');

    this.chartTopProductos = null;
    this.chartCategorias = null;
    this.chartIngresos = null;
    this.chartPromedios = null;
    this.chartDia = null;

    this.init();
  }

  init() {
    const volver = document.getElementById('volverBtn');
    if (volver) volver.addEventListener('click', () => location.href = 'index.html');
    const expBtn = document.getElementById('exportarCSVBtn');
    if (expBtn) expBtn.addEventListener('click', () => this.exportarCSV());
    this.renderizarTodo();
  }

  obtenerDatosCompletos() {
    const productos = this.inventario.obtenerTodos().map(p => Object.assign(new Producto(), p));
    const registros = this.estadisticasModel.obtenerRegistros().map(r => ({
      clave: r.clave,
      datos: (r.datos || []).map(p => Object.assign(new Producto(), p))
    }));
    return { productos, registros };
  }

  renderizarTodo() {
    const { productos, registros } = this.obtenerDatosCompletos();

    const totalesInventario = this.inventario.calcularTotales();
    const totalesDia = this.estadisticasModel.calcularTotalesDelDia();

    if (this.resumenTotales) {
      this.resumenTotales.innerHTML = `
        <p><strong>Costo total:</strong> $${totalesInventario.costoTotal}</p>
        <p><strong>Venta esperada:</strong> $${totalesInventario.ventaEsperada}</p>
        <p><strong>Ingreso real (hoy):</strong> $${totalesDia.ingresoReal || 0}</p>
        <p><strong>Ganancia real (hoy):</strong> $${totalesDia.gananciaReal || 0}</p>
      `;
    }

    // 1) acumulado por producto desde registros historicos
    const acumuladoPorProducto = {};
    registros.forEach(r => {
      (r.datos || []).forEach(p => {
        acumuladoPorProducto[p.nombre] = (acumuladoPorProducto[p.nombre] || 0) + (p.vendido || 0);
      });
    });

    // 2) añadir valores del registro diario (si existe)
    const registroDiario = this.estadisticasModel.obtenerRegistroDiario();
    const idsEnRegistroDiario = new Set();
    if (registroDiario && registroDiario.productos) {
      Object.values(registroDiario.productos).forEach(p => {
        acumuladoPorProducto[p.nombre] = (acumuladoPorProducto[p.nombre] || 0) + (p.vendidosHoy || 0);
        idsEnRegistroDiario.add(String(p.id));
      });
    }

    // 3) sumar vendidos que estén solo en inventario (no duplicar los que ya están en el registro diario)
    productos.forEach(p => {
      const pid = String(p.id);
      if (!idsEnRegistroDiario.has(pid)) {
        acumuladoPorProducto[p.nombre] = (acumuladoPorProducto[p.nombre] || 0) + (p.vendido || 0);
      }
    });

    // Top productos
    const topEntries = Object.entries(acumuladoPorProducto).sort((a,b)=>b[1]-a[1]).slice(0,10);
    const topLabels = topEntries.map(e=>e[0]);
    const topValues = topEntries.map(e=>e[1]);
    this._dibujarGraficoBarras('chartTopProductos', topLabels, topValues, 'Unidades vendidas');

    // categorias: sumar historico + diario + inventario (sin duplicar diario)
    const categoriasMap = {};
    registros.forEach(r => {
      (r.datos || []).forEach(p => {
        categoriasMap[p.categoria] = (categoriasMap[p.categoria] || 0) + (p.vendido || 0);
      });
    });
    if (registroDiario && registroDiario.productos) {
      Object.values(registroDiario.productos).forEach(p => {
        categoriasMap[p.categoria] = (categoriasMap[p.categoria] || 0) + (p.vendidosHoy || 0);
      });
    }
    productos.forEach(p => {
      const pid = String(p.id);
      if (!idsEnRegistroDiario.has(pid)) {
        categoriasMap[p.categoria] = (categoriasMap[p.categoria] || 0) + (p.vendido || 0);
      }
    });

    const catLabels = Object.keys(categoriasMap);
    const catValues = Object.values(categoriasMap);
    this._dibujarGraficoDona('chartCategorias', catLabels, catValues);

    // ingresos vs venta esperada - ahora ingresoReal viene directo del calculo diario
    const ingresoReal = totalesDia.ingresoReal || 0;
    const ventaEsperada = totalesInventario.ventaEsperada || 0;
    this._dibujarGraficoDona('chartIngresos', ['Ingreso real','Venta esperada'], [ingresoReal, ventaEsperada]);

    // Promedios (se mantiene sobre registros históricos)
    const resumenPromedios = this.estadisticasModel.calcularPromedios();
    const promLabels = Object.keys(resumenPromedios);
    const promValues = promLabels.map(k => (resumenPromedios[k].sesiones > 0 ? (resumenPromedios[k].total / resumenPromedios[k].sesiones) : 0).toFixed(2));
    this._dibujarGraficoBarras('chartPromedios', promLabels, promValues, 'Promedio unidades');

    // gráficos por turno (si hay registro diario)
    if (registroDiario) {
      const labels = ['Mañana','Tarde'];
      const values = [
        registroDiario.turnos.mañana.ganancia || 0,
        registroDiario.turnos.tarde.ganancia || 0
      ];
      this._dibujarGraficoBarras('chartDia', labels, values, 'Ganancia por turno (hoy)');
    }

    this._llenarTabla(productos, acumuladoPorProducto);
  }

  _dibujarGraficoBarras(canvasId, labels, data, labelDataset='') {
    if (!document.getElementById(canvasId)) return;
    const ctx = document.getElementById(canvasId).getContext('2d');
    if (this[canvasId]) {
      try { this[canvasId].destroy(); } catch (e) {}
    }
    this[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{ label: labelDataset, data }]
      },
      options: { responsive: true }
    });
  }

  _dibujarGraficoDona(canvasId, labels, data) {
    if (!document.getElementById(canvasId)) return;
    const ctx = document.getElementById(canvasId).getContext('2d');
    if (this[canvasId]) {
      try { this[canvasId].destroy(); } catch (e) {}
    }
    this[canvasId] = new Chart(ctx, {
      type: 'doughnut',
      data: { labels, datasets: [{ data }] },
      options: { responsive: true }
    });
  }

  _llenarTabla(productos, acumuladoPorProducto) {
      if (!this.tablaBody) return;
      this.tablaBody.innerHTML = '';

      productos.forEach(p => {
        const vendidos = acumuladoPorProducto[p.nombre] || 0;
        const ganancia = vendidos * (p.precioVenta - p.precioCosto);

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${p.nombre}</td>
          <td>${p.categoria || '(sin categoría)'}</td>
          <td>${p.stock}</td>
          <td>${vendidos}</td>
          <td>$${p.precioVenta}</td>
          <td>$${ganancia}</td>
        `;
        this.tablaBody.appendChild(tr);
      });
  }


  exportarCSV() {
    const { productos } = this.obtenerDatosCompletos();
    let csv = 'Nombre,Categoría,Stock,Vendidos,PrecioVenta,GananciaTotal\n';
    productos.forEach(p => {
      const vendidos = p.vendido || 0;
      csv += `${p.nombre},${p.categoria},${p.stock},${vendidos},${p.precioVenta},${p.calcularGananciaTotal()}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'estadisticas_productos.csv';
    link.click();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new VistaEstadisticas();
});
