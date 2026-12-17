// src/pages/CierreCaja.jsx
import React, { useState, useEffect } from "react";
import { useRestaurante } from "../context/RestauranteContext";
import { generarPDFCierreCaja } from "../services/cierreCajaService";
import "./CierreCaja.css";
import Swal from "sweetalert2";

const TURNO_LABEL = {
  mediodia: "🌞 Mediodía (11:00–19:59)",
  noche: "🌙 Noche (20:00–04:59)",
};

const CierreCaja = ({ onVolver }) => {
  const {
    obtenerVentasDelTurno,
    obtenerCierrePorFechaTurno,
    cerrarCajaDelTurno,
    detectarTurnoActual,
    session,
  } = useRestaurante();

  const turnoInicial = detectarTurnoActual();
  const [fecha, setFecha] = useState(turnoInicial.fecha);
  const [turno, setTurno] = useState(turnoInicial.turno);
  const [resumen, setResumen] = useState(null);
  const [cierre, setCierre] = useState(null);
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [cerrando, setCerrando] = useState(false);

  const cargar = async (f, t) => {
    setLoading(true);
    setMensaje("🔄 Cargando...");
    setResumen(null);
    setCierre(null);

    const cierreResult = await obtenerCierrePorFechaTurno(f, t);

    if (cierreResult.success && cierreResult.data) {
      setCierre(cierreResult.data);
      setResumen(cierreResult.data.snapshot);
      setMensaje(`🔒 El turno ${t} del ${f} ya fue cerrado`);
    } else {
      const ventasResult = await obtenerVentasDelTurno(f, t);
      if (ventasResult.success) {
        setResumen(ventasResult.data);
        setMensaje(
          ventasResult.data.cantidadPedidos === 0
            ? "ℹ️ Sin ventas registradas para este turno"
            : `✅ ${ventasResult.data.cantidadPedidos} pedidos en el turno`,
        );
      } else {
        setMensaje(`❌ Error: ${ventasResult.error}`);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    cargar(fecha, turno);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fecha, turno]);

  const handleCerrarCaja = async () => {
    if (!resumen || resumen.cantidadPedidos === 0) return;

    const result = await Swal.fire({
      title: "¿Cerrar turno?",
      html: `
      ¿Cerrar el turno <strong>${turno}</strong> del <strong>${fecha}</strong>?<br><br>
      Total: <strong>$${resumen.totalDia.toLocaleString("es-AR")}</strong><br>
      Pedidos: <strong>${resumen.cantidadPedidos}</strong><br><br>
      <span style="color:#c62828; font-weight:600;">⚠️ El cierre es INMUTABLE: no se puede deshacer.</span>
    `,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#c62828",
      cancelButtonColor: "#444",
      confirmButtonText: "Sí, cerrar turno",
      cancelButtonText: "Cancelar",
    });

    if (!result.isConfirmed) return;

    setCerrando(true);
    setMensaje("🔄 Cerrando turno...");

    const resultCierre = await cerrarCajaDelTurno(fecha, turno);
    if (resultCierre.success) {
      setMensaje("✅ Turno cerrado correctamente");
      await cargar(fecha, turno);
    } else {
      setMensaje(`❌ ${resultCierre.error}`);
    }
    setCerrando(false);
  };

  const handleExportar = () => {
    if (!resumen || resumen.cantidadPedidos === 0) return;
    generarPDFCierreCaja(resumen, {
      esCierreOficial: !!cierre,
      cerradoPor: cierre?.cerrado_por_email || null,
      cerradoAt: cierre?.cerrado_at || null,
    });
  };

  return (
    <div className="cierre-caja-container">
      <div className="cierre-header">
        <button className="btn-volver" onClick={onVolver}>
          ⬅ Volver al Menú
        </button>
        <h1>💰 Cierre de Caja</h1>
        {cierre && <span className="badge-cerrado">🔒 Cerrado</span>}
      </div>

      <div className="filtro-fecha">
        <label>Fecha:</label>
        <input
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
        />
        <button
          onClick={() => {
            const t = detectarTurnoActual();
            setFecha(t.fecha);
            setTurno(t.turno);
          }}
        >
          Hoy
        </button>

        <label style={{ marginLeft: "12px" }}>Turno:</label>
        <select value={turno} onChange={(e) => setTurno(e.target.value)}>
          <option value="mediodia">{TURNO_LABEL.mediodia}</option>
          <option value="noche">{TURNO_LABEL.noche}</option>
        </select>
      </div>

      {mensaje && <div className="mensaje-estado">{mensaje}</div>}
      {loading && <div className="loading">⏳ Cargando...</div>}

      {!loading && resumen && (
        <>
          {cierre && (
            <div className="aviso-cierre">
              🔒 Turno {cierre.turno === "mediodia" ? "Mediodía" : "Noche"} del{" "}
              {fecha} cerrado el{" "}
              {new Intl.DateTimeFormat("es-AR", {
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
              }).format(new Date(cierre.cerrado_at))}
              {cierre.cerrado_por_email && ` por ${cierre.cerrado_por_email}`}
            </div>
          )}

          <div className="resumen-cards">
            <div className="card-total">
              <span>Total del turno</span>
              <strong>$ {resumen.totalDia.toLocaleString("es-AR")}</strong>
            </div>
            <div className="card-pedidos">
              <span>Pedidos</span>
              <strong>{resumen.cantidadPedidos}</strong>
            </div>
            <div className="card-promedio">
              <span>Ticket promedio</span>
              <strong>
                $ {Math.round(resumen.ticketPromedio).toLocaleString("es-AR")}
              </strong>
            </div>
          </div>

          {resumen.cantidadPedidos === 0 ? (
            <div className="sin-ventas">
              📭 No hay ventas registradas para este turno.
            </div>
          ) : (
            <>
              <div className="seccion">
                <h2>📂 Por categoría</h2>
                <table className="tabla-cierre tabla-categorias">
                  <thead>
                    <tr>
                      <th>Categoría</th>
                      <th>Cantidad</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumen.desgloseCategorias.map((c) => (
                      <tr key={c.nombre}>
                        <td>{c.nombre}</td>
                        <td>{c.cantidad}</td>
                        <td>$ {c.total.toLocaleString("es-AR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="seccion">
                <h2>🏆 Top productos</h2>
                <table className="tabla-cierre">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Producto</th>
                      <th>Cant.</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumen.topProductos.map((p, i) => (
                      <tr key={p.id_producto}>
                        <td>{i + 1}</td>
                        <td>{p.nombre}</td>
                        <td>{p.cantidad}</td>
                        <td>$ {p.total.toLocaleString("es-AR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="seccion">
                <h2>🧾 Pedidos del turno</h2>
                <table className="tabla-cierre">
                  <thead>
                    <tr>
                      <th>Pedido</th>
                      <th>Hora pago</th>
                      <th>Mesa</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumen.pedidos.map((p) => (
                      <tr key={p.id_pedido}>
                        <td>#{p.id_pedido}</td>
                        <td>
                          {new Intl.DateTimeFormat("es-AR", {
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: false,
                          }).format(new Date(p.fecha_pago || p.fecha_hora))}
                        </td>
                        <td>{p.id_mesa}</td>
                        <td>$ {parseFloat(p.total).toLocaleString("es-AR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="acciones-cierre">
                {!cierre && (
                  <button
                    className="btn-cerrar-caja"
                    onClick={handleCerrarCaja}
                    disabled={cerrando}
                  >
                    {cerrando
                      ? "⏳ Cerrando..."
                      : `🔒 Cerrar Turno ${turno === "mediodia" ? "Mediodía" : "Noche"}`}
                  </button>
                )}
                <button className="btn-exportar" onClick={handleExportar}>
                  📄 {cierre ? "Exportar PDF Oficial" : "Exportar Vista Previa"}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default CierreCaja;
