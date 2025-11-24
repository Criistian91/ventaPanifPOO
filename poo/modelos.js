// MODELOS - PROGRAMACIÓN ORIENTADA A OBJETOS

export class Producto {
    constructor(id, nombre, categoria, precioCosto, precioVenta, stockInicial, stock, vendido = 0) {
        this.id = id;
        this.nombre = nombre;
        this.categoria = categoria;
        this.precioCosto = precioCosto || 0;
        this.precioVenta = precioVenta || 0;
        this.stockInicial = (typeof stockInicial === 'number') ? stockInicial : (typeof stock === 'number' ? stock : 0);
        this.stock = (typeof stock === 'number') ? stock : (this.stockInicial || 0);
        this.vendido = vendido || 0;
    }

    calcularGananciaUnidad() {
        return (this.precioVenta || 0) - (this.precioCosto || 0);
    }

    calcularGananciaTotal() {
        return (this.vendido || 0) * this.calcularGananciaUnidad();
    }

    calcularIngresoEsperado() {
        return (this.stockInicial || 0) * (this.precioVenta || 0);
    }

    disminuirStock() {
        if ((this.stock || 0) <= 0) return false;
        this.stock = (this.stock || 0) - 1;
        // this.vendido = (this.vendido || 0) + 1;
        return true;
    }

    aumentarStock(cantidad) {
        cantidad = Number(cantidad) || 0;
        this.stock = (this.stock || 0) + cantidad;
        this.stockInicial = (this.stockInicial || 0) + cantidad;
    }

    registrarVenta() {
        return this.disminuirStock();
    }

    devolverVenta() {
        // if ((this.vendido || 0) <= 0) return false; → Esto duplicaba la venta
        // this.vendido = (this.vendido || 0) - 1;
        this.stock = (this.stock || 0) + 1;
        return true;
    }

    reiniciarVendidos() {
        this.vendido = 0;
    }
}

export class Inventario {
    constructor(usuarioActivo) {
        this.clave = `productos_${usuarioActivo}`;
        this.productos = this.cargar();
    }

    cargar() {
        const guardados = JSON.parse(localStorage.getItem(this.clave)) || [];
        return guardados.map(p => Object.assign(new Producto(), p));
    }

    guardar() {
        localStorage.setItem(this.clave, JSON.stringify(this.productos));
    }

    obtenerTodos() {
        return this.productos;
    }

    buscarPorId(id) {
        return this.productos.find(p => p.id === id);
    }

    agregarProducto(producto) {
        this.productos.push(producto);
        this.guardar();
    }

    eliminarProducto(id) {
        this.productos = this.productos.filter(p => p.id !== id);
        this.guardar();
    }

    registrarVenta(id) {
        const prod = this.buscarPorId(id);
        if (prod && prod.registrarVenta()) {
            this.guardar();
            return true;
        }
        return false;
    }

    devolverVenta(id) {
        const prod = this.buscarPorId(id);
        if (prod && prod.devolverVenta()) {
            this.guardar();
            return true;
        }
        return false;
    }

    sumarStock(id, cantidad) {
        const prod = this.buscarPorId(id);
        if (!prod) return false;
        prod.aumentarStock(cantidad);
        this.guardar();
    }

    calcularTotales() {
        let costoTotal = 0;
        let ventaEsperada = 0;
        let ingresoReal = 0;
        let gananciaReal = 0;

        this.productos.forEach(p => {
            costoTotal += (p.stockInicial || 0) * (p.precioCosto || 0);
            ventaEsperada += (typeof p.calcularIngresoEsperado === 'function') ? p.calcularIngresoEsperado() : ((p.stockInicial || 0) * (p.precioVenta || 0));
            ingresoReal += (p.vendido || 0) * (p.precioVenta || 0);
            gananciaReal += (typeof p.calcularGananciaTotal === 'function') ? p.calcularGananciaTotal() : ((p.vendido || 0) * ((p.precioVenta || 0) - (p.precioCosto || 0)));
        });

        return { costoTotal, ventaEsperada, ingresoReal, gananciaReal };
    }
}

export class UsuarioSesion {
    constructor() {
        this.usuarioActivo = localStorage.getItem("usuarioActivo") || null;
        this._claveUltimaActividad = "ultimaActividad";
        this._monitorId = null;
        this._listenersAct = [];
    }

    login(usuario, password) {
        const usuariosValidos = {
            "admin": "1234",
            "vendedor": "1234",
            "cristian": "1234",
            "karen": "1234"
        };

        if (usuariosValidos[usuario] === password) {
            localStorage.setItem("usuarioActivo", usuario);
            const ahora = Date.now();
            localStorage.setItem(this._claveUltimaActividad, String(ahora));
            this.usuarioActivo = usuario;
            return true;
        }
        return false;
    }

    cerrarSesion() {
        this.detenerMonitor();
        localStorage.removeItem("usuarioActivo");
        localStorage.removeItem(this._claveUltimaActividad);
        location.href = "login.html";
    }

    estaLogueado() {
        this.usuarioActivo = localStorage.getItem("usuarioActivo") || null;
        return this.usuarioActivo !== null;
    }

    registrarActividad() {
        localStorage.setItem(this._claveUltimaActividad, String(Date.now()));
    }

    obtenerUltimaActividad() {
        const v = localStorage.getItem(this._claveUltimaActividad);
        return v ? parseInt(v, 10) : null;
    }

    iniciarMonitor(inactividadMinutos = 15, onExpirar = null) {
        if (this._monitorId) return;

        const actualizar = () => this.registrarActividad();
        this._listenersAct = ["click", "keydown", "mousemove", "touchstart"];
        this._listenersAct.forEach(ev => window.addEventListener(ev, actualizar));

        const intervalo = 15000;
        const timeout = inactividadMinutos * 60000;

        this._monitorId = setInterval(() => {
            const ultima = this.obtenerUltimaActividad();
            if (!ultima) {
                this.registrarActividad();
                return;
            }

            if (Date.now() - ultima > timeout) {
                this.detenerMonitor();
                localStorage.removeItem("usuarioActivo");
                localStorage.removeItem(this._claveUltimaActividad);
                if (onExpirar) onExpirar();
                else {
                    alert("Sesión expirada por inactividad.");
                    location.href = "login.html";
                }
            }
        }, intervalo);
    }

    detenerMonitor() {
        if (this._monitorId) clearInterval(this._monitorId);
        this._monitorId = null;
        const actualizar = () => this.registrarActividad();
        this._listenersAct.forEach(ev => window.removeEventListener(ev, actualizar));
        this._listenersAct = [];
    }
}

export class Turnos {
    constructor(usuario) {
        this.clave = `turnos_${usuario}`;
        this.default = {
            mañana: { inicio: "06:00", fin: "14:00" },
            tarde: { inicio: "15:00", fin: "23:00" }
        };
        this.config = JSON.parse(localStorage.getItem(this.clave)) || this.default;
    }

    guardar() {
        localStorage.setItem(this.clave, JSON.stringify(this.config));
    }

    obtenerTurnoActual() {
        const ahora = new Date();
        const hora = ahora.getHours() + ahora.getMinutes() / 60;

        const m = this.config.mañana;
        const t = this.config.tarde;

        // convertir "HH:MM" en número decimal (por ejemplo "06:30" -> 6.5)
        const parseHora = (str) => {
            if (!str) return 0;
            const parts = String(str).split(":");
            return parseInt(parts[0]||0,10) + (parseInt(parts[1]||0,10)/60);
        };

        const hM1 = parseHora(m.inicio);
        const hM2 = parseHora(m.fin);
        const hT1 = parseHora(t.inicio);
        const hT2 = parseHora(t.fin);

        if (hora >= hM1 && hora <= hM2) return "mañana";
        if (hora >= hT1 && hora <= hT2) return "tarde";

        return "fuera";
    }
}

// ---------------------------
// Clase Estadisticas (modificada)
// ---------------------------
export class Estadisticas {
    constructor(usuario) {
        this.usuario = usuario;
        this.prefijoDiario = `registro_diario_${this.usuario}_`;
    }

    _fechaHoyStr() {
        const fecha = new Date();
        const yyyy = fecha.getFullYear();
        const mm = String(fecha.getMonth() + 1).padStart(2, "0");
        const dd = String(fecha.getDate()).padStart(2, "0");
        return `${yyyy}-${mm}-${dd}`;
    }

    obtenerRegistroDiario(fechaStr) {
        const fecha = fechaStr || this._fechaHoyStr();
        const clave = this.prefijoDiario + fecha;
        const guardado = JSON.parse(localStorage.getItem(clave)) || null;
        return guardado;
    }

    _crearRegistroDiarioBase(fechaStr) {
        const fecha = fechaStr || this._fechaHoyStr();
        return {
            fecha,
            turnos: {
                mañana: { venta: 0, ganancia: 0 },
                tarde: { venta: 0, ganancia: 0 }
            },
            productos: {} // map id -> { id,nombre,categoria, vendidosHoy, gananciaHoy, precioVenta, ingreso }
        };
    }

    guardarRegistroDiario(registro, fechaStr) {
        const fecha = fechaStr || registro.fecha || this._fechaHoyStr();
        const clave = this.prefijoDiario + fecha;
        localStorage.setItem(clave, JSON.stringify(registro));
    }

    /**
     * Actualiza el registro diario:
     * productoInfo = { id, nombre, categoria, cantidad, ganancia, precioVenta? }
     * turno = 'mañana' | 'tarde'
     */
    actualizarVentaEnDiario(productoInfo, turno = 'mañana') {
        const fecha = this._fechaHoyStr();
        const clave = this.prefijoDiario + fecha;
        let registro = JSON.parse(localStorage.getItem(clave));
        if (!registro) registro = this._crearRegistroDiarioBase(fecha);

        const t = (turno === 'tarde') ? 'tarde' : 'mañana';

        // normalizar valores numéricos
        const cantidad = Number(productoInfo.cantidad) || 0;
        const ganancia = Number(productoInfo.ganancia) || 0;
        const precioVenta = (typeof productoInfo.precioVenta !== 'undefined') ? Number(productoInfo.precioVenta) : null;

        // actualizar totales por turno
        registro.turnos[t].venta = (registro.turnos[t].venta || 0) + cantidad;
        registro.turnos[t].ganancia = (registro.turnos[t].ganancia || 0) + ganancia;

        // actualizar producto dentro del registro diario
        const pid = String(productoInfo.id);
        registro.productos[pid] = registro.productos[pid] || {
            id: productoInfo.id,
            nombre: productoInfo.nombre,
            categoria: productoInfo.categoria || '',
            vendidosHoy: 0,
            gananciaHoy: 0,
            precioVenta: precioVenta || 0,
            ingreso: 0
        };

        registro.productos[pid].vendidosHoy = (registro.productos[pid].vendidosHoy || 0) + cantidad;
        registro.productos[pid].gananciaHoy = (registro.productos[pid].gananciaHoy || 0) + ganancia;

        // si vino precioVenta, mantenerlo; siempre actualizamos ingreso (vendidosHoy * precioVenta)
        if (precioVenta) registro.productos[pid].precioVenta = precioVenta;
        const pv = Number(registro.productos[pid].precioVenta) || 0;
        registro.productos[pid].ingreso = (registro.productos[pid].vendidosHoy || 0) * pv;

        this.guardarRegistroDiario(registro, fecha);
    }

    /**
     * Retorna totales del día:
     * - ingresoReal: sum(vendidosHoy * precioVenta)
     * - gananciaReal: sum(turnos.*.ganancia)
     * - ventaTotal: sum(turnos.*.venta)
     */
    calcularTotalesDelDia(fechaStr) {
        const registro = this.obtenerRegistroDiario(fechaStr);
        if (!registro) return { ingresoReal: 0, gananciaReal: 0, ventaTotal: 0 };

        let ingresoReal = 0;
        const prodVals = Object.values(registro.productos || {});
        prodVals.forEach(p => {
            const vendidos = Number(p.vendidosHoy) || 0;
            const pv = Number(p.precioVenta) || 0;
            ingresoReal += vendidos * pv;
        });

        const gananciaReal = (Number(registro.turnos.mañana.ganancia) || 0) + (Number(registro.turnos.tarde.ganancia) || 0);
        const ventaTotal = (Number(registro.turnos.mañana.venta) || 0) + (Number(registro.turnos.tarde.venta) || 0);

        return { ingresoReal, gananciaReal, ventaTotal, registro };
    }

    // Mantengo los métodos anteriores que usabas para historiales (no tocados)
    obtenerRegistros() {
        const registros = Object.keys(localStorage)
            .filter(k => k.startsWith(`registro_${this.usuario}_`))
            .map(k => ({
                clave: k,
                datos: JSON.parse(localStorage.getItem(k)) || []
            }));
        registros.forEach(r => {
            r.datos = (r.datos || []).map(obj => Object.assign({}, obj));
        });
        return registros;
    }

    cerrarDia(fechaStr) {
        const fecha = fechaStr || this._fechaHoyStr();
        const claveDiario = this.prefijoDiario + fecha;
        const registro = JSON.parse(localStorage.getItem(claveDiario));
        if (!registro) {
            console.warn("No hay registro diario para cerrar:", fecha);
            return;
        }

        // Generar clave con timestamp
        const ahora = new Date();
        const hh = String(ahora.getHours()).padStart(2, "0");
        const mm = String(ahora.getMinutes()).padStart(2, "0");
        const ss = String(ahora.getSeconds()).padStart(2, "0");

        const claveHist = `registro_${this.usuario}_${fecha}_${hh}${mm}${ss}`;

        // Transformar registro diario en un historial real
        const historial = Object.values(registro.productos).map(p => ({
            id: p.id,
            nombre: p.nombre,
            categoria: p.categoria,
            vendido: p.vendidosHoy,
            precioVenta: p.precioVenta,
            gananciaDia: p.gananciaHoy
        }));

        localStorage.setItem(claveHist, JSON.stringify(historial));

        // Eliminar registro diario solo después de guardarlo correctamente
        localStorage.removeItem(claveDiario);
    }

    calcularPromedios() {
        const registros = this.obtenerRegistros();
        const resumen = {}; 
        registros.forEach(r => {
        (r.datos || []).forEach(p => {
            if (!resumen[p.nombre]) resumen[p.nombre] = { total: 0, sesiones: 0 };
            resumen[p.nombre].total += (p.vendido || 0);
        });
        // cada registro histórico es una "sesión"
        Object.keys(resumen).forEach(nombre => {
            resumen[nombre].sesiones++;
        });
        });
        return resumen;
    }

}


export class Exportador {
    static exportarCSV(productos) {
        let csv = "Nombre,Categoría,Stock,Precio Costo,Precio Venta,Vendidos\n";
        productos.forEach(p => {
            csv += `${p.nombre},${p.categoria},${p.stock},${p.precioCosto},${p.precioVenta},${p.vendido}\n`;
        });
        return csv;
    }

    static descargarArchivo(contenido, nombre, tipo) {
        const blob = new Blob([contenido], { type: tipo });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = nombre;
        link.click();
    }
}
