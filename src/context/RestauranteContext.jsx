// src/context/RestauranteContext.jsx
import { createContext, useContext, useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

const RestauranteContext = createContext();

export const useRestaurante = () => {
  const context = useContext(RestauranteContext);
  if (!context) {
    throw new Error("useRestaurante debe usarse dentro de RestauranteProvider");
  }
  return context;
};

// Estado inicial de mesas (47 mesas)
const crearEstadoInicialMesas = () => {
  const mesas = {};
  for (let i = 1; i <= 47; i++) {
    mesas[i] = {
      id: i,
      estado: "disponible",
      adultos: 0,
      menores: 0,
      consumos: {},
      reservaId: null,
      reservaNombre: "",
      pedidoId: null,
      mozoId: null,
      mozoNombre: "",
    };
  }
  return mesas;
};

export const RestauranteProvider = ({ children }) => {
  const [mesas, setMesas] = useState(crearEstadoInicialMesas);
  const [reservas, setReservas] = useState([]);
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [pedidosActivos, setPedidosActivos] = useState({});
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState(null);
  const [mozos, setMozos] = useState([]);
  const [mozosActivos, setMozosActivos] = useState({});

  // Obtener sesión del usuario
  useEffect(() => {
    const getSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
    };
    getSession();
  }, []);

  // Cargar datos al iniciar
  useEffect(() => {
    if (session) {
      cargarDatosIniciales();
    }
  }, [session]);

  // --- FUNCIÓN: Cargar pedidos activos ---
  const cargarPedidosActivos = async () => {
    try {
      console.log("🔄 Cargando pedidos activos...");

      const { data, error } = await supabase
        .from("pedidos")
        .select("id_pedido, id_mesa, total")
        .eq("estado", "activo");

      if (error) {
        console.error("❌ Error cargando pedidos:", error);
        return;
      }

      console.log("📊 Pedidos activos encontrados:", data);

      // Actualizar pedidosActivos
      const nuevosPedidosActivos = {};
      data.forEach((pedido) => {
        nuevosPedidosActivos[pedido.id_mesa] = pedido.id_pedido;

        // Actualizar estado de las mesas
        setMesas((prev) => {
          const newState = {
            ...prev,
            [pedido.id_mesa]: {
              ...prev[pedido.id_mesa],
              estado: "ocupada",
              pedidoId: pedido.id_pedido,
            },
          };
          return newState;
        });
      });

      setPedidosActivos(nuevosPedidosActivos);
      console.log("✅ pedidosActivos actualizados:", nuevosPedidosActivos);
    } catch (error) {
      console.error("❌ Error cargando pedidos activos:", error);
    }
  };

  // --- FUNCIÓN: Cargar datos iniciales ---
  const cargarDatosIniciales = async () => {
    setLoading(true);
    try {
      console.log("🔄 Cargando datos iniciales...");

      // 1. Cargar categorías
      const { data: categoriasData, error: catError } = await supabase
        .from("categorias")
        .select("*")
        .order("orden");

      if (catError) throw catError;
      setCategorias(categoriasData || []);
      console.log("✅ Categorías cargadas:", categoriasData?.length || 0);

      // 2. Cargar productos
      const { data: productosData, error: prodError } = await supabase
        .from("productos")
        .select("*")
        .order("nombre");

      if (prodError) throw prodError;
      setProductos(productosData || []);
      console.log("✅ Productos cargados:", productosData?.length || 0);

      // 3. Cargar reservas activas
      const { data: reservasData, error: resError } = await supabase
        .from("reservas")
        .select("*")
        .in("estado", ["pendiente", "confirmada"]);

      if (resError) throw resError;
      console.log("📊 Reservas activas encontradas:", reservasData);

      // ✅ GUARDAR reservas en el estado
      setReservas(reservasData || []);
      console.log("✅ Reservas cargadas:", reservasData?.length || 0);

      // 4. Cargar pedidos activos
      const { data: pedidosData, error: pedError } = await supabase
        .from("pedidos")
        .select("id_pedido, id_mesa, total")
        .eq("estado", "activo");

      if (pedError) throw pedError;
      console.log("📊 Pedidos activos encontrados:", pedidosData?.length || 0);

      //5. asignar mozo

      const { data: mozosData, error: mozosError } = await supabase
        .from("mozos")
        .select("id_mozo, nombre, activo, deleted_at")
        .order("nombre"); // ← Trae todos, sin filtro

      if (mozosError) throw mozosError;
      setMozos(mozosData || []);
      console.log("✅ Mozos cargados:", mozosData?.length || 0);

      // 6. ✅ CREAR EL ESTADO DE LAS MESAS DESDE CERO
      const nuevasMesas = {};

      // Inicializar todas las mesas (1-47)
      for (let i = 1; i <= 47; i++) {
        nuevasMesas[i] = {
          id: i,
          estado: "disponible",
          adultos: 0,
          menores: 0,
          consumos: {},
          reservaId: null,
          reservaNombre: "",
          pedidoId: null,
        };
      }

      // ✅ APLICAR RESERVAS (prioridad 1)
      reservasData.forEach((reserva) => {
        if (nuevasMesas[reserva.id_mesa]) {
          nuevasMesas[reserva.id_mesa] = {
            ...nuevasMesas[reserva.id_mesa],
            estado: "reservada",
            reservaId: reserva.id_reserva,
            reservaNombre: reserva.nombre_cliente,
          };
          console.log(
            `📌 Mesa ${reserva.id_mesa} → RESERVADA (${reserva.nombre_cliente})`,
          );
        }
      });

      // ✅ APLICAR PEDIDOS ACTIVOS (prioridad 2 - SOBREESCRIBE reservas)
      const nuevosPedidosActivos = {};
      pedidosData.forEach((pedido) => {
        nuevosPedidosActivos[pedido.id_mesa] = pedido.id_pedido;

        if (nuevasMesas[pedido.id_mesa]) {
          nuevasMesas[pedido.id_mesa] = {
            ...nuevasMesas[pedido.id_mesa],
            estado: "ocupada", // ← OCUPADA prevalece sobre RESERVADA
            pedidoId: pedido.id_pedido,
          };
          console.log(
            `🪑 Mesa ${pedido.id_mesa} → OCUPADA (Pedido #${pedido.id_pedido})`,
          );
        }
      });

      // ✅ ACTUALIZAR ESTADOS FINALES
      setMesas(nuevasMesas);
      setPedidosActivos(nuevosPedidosActivos);

      console.log("✅ Todos los datos cargados correctamente");
      console.log("📊 Estado final de mesas:", nuevasMesas);
    } catch (error) {
      console.error("❌ Error cargando datos:", error);
    } finally {
      setLoading(false);
    }
  };

  // --- FUNCIÓN: Crear nuevo pedido ---
  const crearPedido = async (mesaId) => {
    try {
      console.log("📝 Creando pedido para mesa:", mesaId);

      const { data, error } = await supabase
        .from("pedidos")
        .insert([
          {
            id_mesa: mesaId,
            estado: "activo",
            total: 0,
            creado_por: session?.user?.id,
          },
        ])
        .select();

      if (error) {
        console.error("❌ Error en Supabase:", error);
        throw error;
      }

      if (!data || data.length === 0) {
        throw new Error("No se pudo crear el pedido");
      }

      const nuevoPedido = data[0];
      console.log("✅ Pedido creado:", nuevoPedido);

      // Actualizar estado local
      setPedidosActivos((prev) => {
        const newState = {
          ...prev,
          [mesaId]: nuevoPedido.id_pedido,
        };
        console.log("📊 pedidosActivos actualizado:", newState);
        return newState;
      });

      setMesas((prev) => {
        const newState = {
          ...prev,
          [mesaId]: {
            ...prev[mesaId],
            estado: "ocupada", // Cambiar a ocupada automáticamente
            pedidoId: nuevoPedido.id_pedido,
          },
        };
        console.log("🪑 Mesa actualizada:", newState[mesaId]);
        return newState;
      });

      return { success: true, data: nuevoPedido };
    } catch (error) {
      console.error("❌ Error creando pedido:", error);
      return { success: false, error: error.message };
    }
  };

  // --- FUNCIÓN: Agregar item al pedido ---
  const agregarItemPedido = async (mesaId, productoId, cantidad) => {
    try {
      console.log("📝 Agregando item:", { mesaId, productoId, cantidad });

      // Validaciones básicas
      if (!mesaId || !productoId || !cantidad || cantidad <= 0) {
        throw new Error("Los datos del producto o de la mesa son inválidos");
      }

      // Ejecutar operación transaccional en PostgreSQL
      const { data, error } = await supabase.rpc("agregar_item_pedido", {
        p_mesa_id: mesaId,
        p_producto_id: productoId,
        p_cantidad: cantidad,
      });

      if (error) {
        console.error("❌ Error en RPC agregar_item_pedido:", error);
        throw error;
      }

      const pedidoId = data.pedidoId;

      console.log("✅ Item agregado correctamente:", data);

      // Actualizar estado local de pedidos activos
      setPedidosActivos((prev) => ({
        ...prev,
        [mesaId]: pedidoId,
      }));

      // Actualizar estado local de la mesa
      setMesas((prev) => ({
        ...prev,
        [mesaId]: {
          ...prev[mesaId],
          estado: "ocupada",
          pedidoId,
        },
      }));

      return {
        success: true,
        pedidoId,
      };
    } catch (error) {
      console.error("❌ Error agregando item:", error);

      return {
        success: false,
        error: error.message,
      };
    }
  };

  // --- FUNCIÓN: Actualizar pedido completo (para edición) ---
  const actualizarPedido = async (mesaId, itemsActualizados) => {
    try {
      console.log("🔄 actualizarPedido - mesaId:", mesaId);
      console.log("📦 items actualizados:", itemsActualizados);

      if (!Array.isArray(itemsActualizados)) {
        throw new Error("La lista de productos no es válida");
      }

      const { data, error } = await supabase.rpc("actualizar_pedido", {
        p_mesa_id: mesaId,
        p_items: itemsActualizados.map((item) => ({
          id_producto: item.id_producto,
          cantidad: item.cantidad,
        })),
      });

      if (error) throw error;

      if (!data || !data.success) {
        throw new Error("No se pudo actualizar el pedido");
      }

      if (data.pedidoCancelado) {
        // Buscar si la mesa tiene una reserva activa
        const reservaActiva = reservas.find((r) => r.id_mesa === mesaId);

        // Liberar la mesa o restaurar su reserva
        setMesas((prev) => ({
          ...prev,
          [mesaId]: {
            id: mesaId,
            estado: reservaActiva ? "reservada" : "disponible",
            adultos: 0,
            menores: 0,
            consumos: {},
            reservaId: reservaActiva?.id_reserva ?? null,
            reservaNombre: reservaActiva?.nombre_cliente ?? "",
            pedidoId: null,
          },
        }));

        // Eliminar el pedido del estado local
        setPedidosActivos((prev) => {
          const nuevos = { ...prev };
          delete nuevos[mesaId];
          return nuevos;
        });

        console.log(`✅ Pedido #${data.pedidoId} cancelado por quedar vacío`);
      } else {
        // Mantener sincronizado el pedido activo
        setPedidosActivos((prev) => ({
          ...prev,
          [mesaId]: data.pedidoId,
        }));
      }

      console.log(
        `✅ Pedido #${data.pedidoId} actualizado. Total: $${data.total}`,
      );

      return {
        success: true,
        pedidoId: data.pedidoId,
        total: Number(data.total),
        pedidoCancelado: data.pedidoCancelado,
      };
    } catch (error) {
      console.error("❌ Error actualizando pedido:", error);

      return {
        success: false,
        error: error.message,
      };
    }
  };

  // --- FUNCIÓN: Actualizar total del pedido ---
  const actualizarTotalPedido = async (pedidoId) => {
    try {
      // Calcular total desde los detalles
      const { data: detalles, error: detError } = await supabase
        .from("detalle_pedido")
        .select("subtotal")
        .eq("id_pedido", pedidoId);

      if (detError) throw detError;

      const total = detalles.reduce(
        (sum, item) => sum + (parseFloat(item.subtotal) || 0),
        0,
      );

      const { error } = await supabase
        .from("pedidos")
        .update({ total: total })
        .eq("id_pedido", pedidoId);

      if (error) throw error;

      console.log(`💰 Total actualizado: $${total}`);
      return { success: true, total };
    } catch (error) {
      console.error("❌ Error actualizando total:", error);
      return { success: false, error: error.message };
    }
  };

  // --- FUNCIÓN: Obtener items del pedido ---
  const obtenerItemsPedido = async (mesaId, pedidoIdOverride = null) => {
    try {
      const pedidoId = pedidoIdOverride || pedidosActivos[mesaId];
      console.log("🔍 Buscando items para pedido:", pedidoId, "Mesa:", mesaId);

      if (!pedidoId) {
        console.log("⚠️ No hay pedido activo para la mesa:", mesaId);
        return { success: true, data: [] };
      }

      const { data, error } = await supabase
        .from("detalle_pedido")
        .select(
          `
          *,
          productos (id_producto, nombre, precio)
        `,
        )
        .eq("id_pedido", pedidoId);

      if (error) {
        console.error("❌ Error en Supabase:", error);
        throw error;
      }

      console.log(`✅ ${data?.length || 0} items encontrados:`, data);
      return { success: true, data: data || [] };
    } catch (error) {
      console.error("❌ Error obteniendo items:", error);
      return { success: false, error: error.message };
    }
  };

  // --- FUNCIÓN: Cobrar pedido ---

  const cobrarPedido = async (mesaId) => {
    try {
      console.log("🔄 cobrarPedido - mesaId:", mesaId);

      const pedidoId = pedidosActivos[mesaId];
      if (!pedidoId) {
        throw new Error("No hay pedido activo para esta mesa");
      }

      // 1. Obtener el total
      const { data: pedido, error: pedError } = await supabase
        .from("pedidos")
        .select("total")
        .eq("id_pedido", pedidoId)
        .single();

      if (pedError) throw pedError;

      // 2. Marcar pedido como pagado + registrar fecha de pago
      const { error } = await supabase
        .from("pedidos")
        .update({
          estado: "pagado",
          fecha_pago: new Date().toISOString(),
        })
        .eq("id_pedido", pedidoId);

      if (error) throw error;

      // 3. ✅ BUSCAR SI LA MESA TIENE RESERVA ACTIVA
      const reservaActiva = reservas.find((r) => r.id_mesa === mesaId);
      console.log("📌 Reserva activa encontrada:", reservaActiva);

      // 4. ✅ SI HAY RESERVA → MARCARLA COMO COMPLETADA
      if (reservaActiva) {
        console.log(
          `📌 Completando reserva de ${reservaActiva.nombre_cliente} en mesa ${mesaId}`,
        );

        const { error: resError } = await supabase
          .from("reservas")
          .update({ estado: "completada" })
          .eq("id_reserva", reservaActiva.id_reserva);

        if (resError) {
          console.error("❌ Error completando reserva:", resError);
        } else {
          // ✅ Eliminar reserva del estado local
          setReservas((prev) =>
            prev.filter((r) => r.id_reserva !== reservaActiva.id_reserva),
          );
          console.log("✅ Reserva completada y eliminada del estado local");
        }
      }

      // 5. ✅ ACTUALIZAR MESA A DISPONIBLE (SIEMPRE)
      console.log(`🪑 Mesa ${mesaId} → DISPONIBLE`);
      setMesas((prev) => ({
        ...prev,
        [mesaId]: {
          id: mesaId,
          estado: "disponible",
          adultos: 0,
          menores: 0,
          consumos: {},
          reservaId: null,
          reservaNombre: "",
          pedidoId: null,
        },
      }));

      // 6. Eliminar pedido activo
      const newPedidosActivos = { ...pedidosActivos };
      delete newPedidosActivos[mesaId];
      setPedidosActivos(newPedidosActivos);

      console.log("✅ Pedido cobrado correctamente. Total:", pedido.total);
      return { success: true, total: pedido.total, pedidoId: pedidoId };
    } catch (error) {
      console.error("❌ Error cobrando pedido:", error);
      return { success: false, error: error.message };
    }
  };

  // --- FUNCIÓN: Cancelar pedido ---
  const cancelarPedido = async (mesaId) => {
    try {
      console.log("🔄 cancelarPedido - mesaId:", mesaId);

      const pedidoId = pedidosActivos[mesaId];
      if (!pedidoId) {
        throw new Error("No hay pedido activo");
      }

      // 1. Cancelar el pedido en la base de datos
      const { error } = await supabase
        .from("pedidos")
        .update({ estado: "cancelado" })
        .eq("id_pedido", pedidoId);

      if (error) throw error;

      // 2. ✅ BUSCAR SI LA MESA TIENE RESERVA ACTIVA
      const reservaActiva = reservas.find((r) => r.id_mesa === mesaId);
      console.log("📌 Reserva activa encontrada:", reservaActiva);

      // 3. ✅ ACTUALIZAR ESTADO DE LA MESA
      setMesas((prev) => {
        // Si tiene reserva activa → volver a RESERVADA
        if (reservaActiva) {
          console.log(
            `📌 Mesa ${mesaId} → RESTAURANDO RESERVA (${reservaActiva.nombre_cliente})`,
          );
          return {
            ...prev,
            [mesaId]: {
              id: mesaId,
              estado: "reservada",
              adultos: 0,
              menores: 0,
              consumos: {},
              reservaId: reservaActiva.id_reserva,
              reservaNombre: reservaActiva.nombre_cliente,
              pedidoId: null,
            },
          };
        }
        // Si NO tiene reserva → disponible
        else {
          console.log(`🪑 Mesa ${mesaId} → DISPONIBLE (sin reserva)`);
          return {
            ...prev,
            [mesaId]: {
              id: mesaId,
              estado: "disponible",
              adultos: 0,
              menores: 0,
              consumos: {},
              reservaId: null,
              reservaNombre: "",
              pedidoId: null,
            },
          };
        }
      });

      // 4. Eliminar pedido activo
      const newPedidosActivos = { ...pedidosActivos };
      delete newPedidosActivos[mesaId];
      setPedidosActivos(newPedidosActivos);

      console.log("✅ Pedido cancelado correctamente");
      return { success: true };
    } catch (error) {
      console.error("❌ Error cancelando pedido:", error);
      return { success: false, error: error.message };
    }
  };

  // --- FUNCIÓN: Crear reserva ---
  const crearReserva = async (mesaId, nombreCliente) => {
    try {
      if (!nombreCliente || !nombreCliente.trim()) {
        throw new Error("El nombre del cliente es obligatorio");
      }

      const ahora = new Date();
      const { data, error } = await supabase
        .from("reservas")
        .insert([
          {
            id_mesa: mesaId,
            nombre_cliente: nombreCliente.trim(),
            fecha_reserva: ahora.toISOString().split("T")[0],
            hora_reserva: ahora.toTimeString().slice(0, 5),
            cantidad_personas: 1,
            estado: "pendiente",
            creado_por: session?.user?.id,
          },
        ])
        .select();

      if (error) throw error;

      const nuevaReserva = data[0];
      setReservas((prev) => [...prev, nuevaReserva]);

      setMesas((prev) => ({
        ...prev,
        [mesaId]: {
          ...prev[mesaId],
          estado: "reservada",
          reservaId: nuevaReserva.id_reserva,
          reservaNombre: nombreCliente.trim(),
        },
      }));

      return { success: true, data: nuevaReserva };
    } catch (error) {
      console.error("❌ Error creando reserva:", error);
      return { success: false, error: error.message };
    }
  };

  // --- FUNCIÓN: Cancelar reserva ---
  const cancelarReserva = async (mesaId, reservaId) => {
    try {
      console.log(
        "🔄 cancelarReserva - mesaId:",
        mesaId,
        "reservaId:",
        reservaId,
      );

      if (!reservaId) {
        const reserva = reservas.find((r) => r.id_mesa === mesaId);
        if (!reserva) throw new Error("No se encontró la reserva");
        reservaId = reserva.id_reserva;
      }

      // 1. Cancelar reserva en Supabase
      const { error } = await supabase
        .from("reservas")
        .update({ estado: "cancelada" })
        .eq("id_reserva", reservaId);

      if (error) throw error;

      // 2. ✅ ELIMINAR RESERVA DEL ESTADO LOCAL
      setReservas((prev) => prev.filter((r) => r.id_reserva !== reservaId));

      // 3. ✅ ACTUALIZAR MESA A DISPONIBLE (si no tiene pedido activo)
      setMesas((prev) => {
        const mesaActual = prev[mesaId];

        // Si la mesa tiene pedido activo → mantener OCUPADA
        if (mesaActual.pedidoId) {
          console.log(`🪑 Mesa ${mesaId} → OCUPADA (pedido activo)`);
          return {
            ...prev,
            [mesaId]: {
              ...mesaActual,
              reservaId: null,
              reservaNombre: "",
            },
          };
        }
        // Si no tiene pedido → DISPONIBLE
        else {
          console.log(`🪑 Mesa ${mesaId} → DISPONIBLE (sin reserva)`);
          return {
            ...prev,
            [mesaId]: {
              id: mesaId,
              estado: "disponible",
              adultos: 0,
              menores: 0,
              consumos: {},
              reservaId: null,
              reservaNombre: "",
              pedidoId: null,
            },
          };
        }
      });

      console.log("✅ Reserva cancelada correctamente");
      return { success: true };
    } catch (error) {
      console.error("❌ Error cancelando reserva:", error);
      return { success: false, error: error.message };
    }
  };

  // --- FUNCIÓN: Asignar mozo a una mesa ---
  const asignarMozo = (mesaId, mozoId) => {
    const mozo = mozos.find((m) => m.id_mozo === mozoId);
    if (!mozo) {
      console.error("❌ Mozo no encontrado");
      return { success: false, error: "Mozo no encontrado" };
    }

    setMesas((prev) => ({
      ...prev,
      [mesaId]: {
        ...prev[mesaId],
        mozoId: mozo.id_mozo,
        mozoNombre: mozo.nombre,
      },
    }));

    setMozosActivos((prev) => ({
      ...prev,
      [mesaId]: mozo.id_mozo,
    }));

    console.log(`✅ Mozo ${mozo.nombre} asignado a mesa ${mesaId}`);
    return { success: true };
  };

  // --- FUNCIÓN: Remover mozo de una mesa ---
  const removerMozo = (mesaId) => {
    setMesas((prev) => ({
      ...prev,
      [mesaId]: {
        ...prev[mesaId],
        mozoId: null,
        mozoNombre: "",
      },
    }));

    const newMozosActivos = { ...mozosActivos };
    delete newMozosActivos[mesaId];
    setMozosActivos(newMozosActivos);

    console.log(`✅ Mozo removido de mesa ${mesaId}`);
    return { success: true };
  };

  // --- FUNCIÓN: Obtener reserva por mesa ---
  const obtenerReservaPorMesa = (mesaId) => {
    return reservas.find((r) => r.id_mesa === mesaId);
  };

  // ==========================================
  // CRUD DE PRODUCTOS
  // ==========================================

  // --- Crear producto ---
  const crearProducto = async (datos) => {
    try {
      const { nombre, precio, id_categoria } = datos;

      if (!nombre || !precio) {
        throw new Error("Nombre y precio son obligatorios");
      }

      const { data, error } = await supabase
        .from("productos")
        .insert([
          {
            nombre: nombre.trim(),
            precio: parseFloat(precio),
            id_categoria: parseInt(id_categoria),
            activo: true,
            disponible: true,
          },
        ])
        .select();

      if (error) throw error;

      setProductos((prev) => [...prev, data[0]]);
      console.log("✅ Producto creado:", data[0]);
      return { success: true, data: data[0] };
    } catch (error) {
      console.error("❌ Error creando producto:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Actualizar producto ---
  const actualizarProducto = async (id, datos) => {
    try {
      const { nombre, precio, id_categoria } = datos;

      if (!nombre || !precio) {
        throw new Error("Nombre y precio son obligatorios");
      }

      const { data, error } = await supabase
        .from("productos")
        .update({
          nombre: nombre.trim(),
          precio: parseFloat(precio),
          id_categoria: parseInt(id_categoria),
          updated_at: new Date().toISOString(),
        })
        .eq("id_producto", id)
        .select();

      if (error) throw error;

      setProductos((prev) =>
        prev.map((p) => (p.id_producto === id ? data[0] : p)),
      );
      console.log("✅ Producto actualizado:", data[0]);
      return { success: true, data: data[0] };
    } catch (error) {
      console.error("❌ Error actualizando producto:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Eliminar producto (borrado lógico) ---
  const eliminarProducto = async (id) => {
    try {
      const { data, error } = await supabase
        .from("productos")
        .update({
          activo: false,
          deleted_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id_producto", id)
        .select();

      if (error) throw error;

      setProductos((prev) =>
        prev.map((p) => (p.id_producto === id ? data[0] : p)),
      );
      console.log("✅ Producto eliminado lógicamente:", data[0]);
      return { success: true, data: data[0] };
    } catch (error) {
      console.error("❌ Error eliminando producto:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Restaurar producto ---
  const restaurarProducto = async (id) => {
    try {
      const { data, error } = await supabase
        .from("productos")
        .update({
          activo: true,
          deleted_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id_producto", id)
        .select();

      if (error) throw error;

      setProductos((prev) =>
        prev.map((p) => (p.id_producto === id ? data[0] : p)),
      );
      console.log("✅ Producto restaurado:", data[0]);
      return { success: true, data: data[0] };
    } catch (error) {
      console.error("❌ Error restaurando producto:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Recargar productos desde la BD ---
  const recargarProductos = async () => {
    try {
      const { data, error } = await supabase
        .from("productos")
        .select("*")
        .order("nombre");

      if (error) throw error;
      setProductos(data || []);
      return { success: true };
    } catch (error) {
      console.error("❌ Error recargando productos:", error);
      return { success: false, error: error.message };
    }
  };

  // ==========================================
  // CRUD DE MOZOS
  // ==========================================

  // --- Crear mozo ---
  const crearMozo = async (datos) => {
    try {
      const { nombre } = datos;

      if (!nombre || !nombre.trim()) {
        throw new Error("El nombre es obligatorio");
      }

      const { data, error } = await supabase
        .from("mozos")
        .insert([
          {
            nombre: nombre.trim(),
            activo: true,
          },
        ])
        .select();

      if (error) throw error;

      setMozos((prev) => [...prev, data[0]]);
      console.log("✅ Mozo creado:", data[0]);
      return { success: true, data: data[0] };
    } catch (error) {
      console.error("❌ Error creando mozo:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Actualizar mozo ---
  const actualizarMozo = async (id, datos) => {
    try {
      const { nombre } = datos;

      if (!nombre || !nombre.trim()) {
        throw new Error("El nombre es obligatorio");
      }

      const { data, error } = await supabase
        .from("mozos")
        .update({
          nombre: nombre.trim(),
        })
        .eq("id_mozo", id)
        .select();

      if (error) throw error;

      setMozos((prev) => prev.map((m) => (m.id_mozo === id ? data[0] : m)));
      console.log("✅ Mozo actualizado:", data[0]);
      return { success: true, data: data[0] };
    } catch (error) {
      console.error("❌ Error actualizando mozo:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Eliminar mozo (borrado lógico) ---
  const eliminarMozo = async (id) => {
    try {
      const { data, error } = await supabase
        .from("mozos")
        .update({
          activo: false,
          deleted_at: new Date().toISOString(),
        })
        .eq("id_mozo", id)
        .select();

      if (error) throw error;

      setMozos((prev) => prev.map((m) => (m.id_mozo === id ? data[0] : m)));
      console.log("✅ Mozo eliminado lógicamente:", data[0]);
      return { success: true, data: data[0] };
    } catch (error) {
      console.error("❌ Error eliminando mozo:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Restaurar mozo ---
  const restaurarMozo = async (id) => {
    try {
      const { data, error } = await supabase
        .from("mozos")
        .update({
          activo: true,
          deleted_at: null,
        })
        .eq("id_mozo", id)
        .select();

      if (error) throw error;

      setMozos((prev) => prev.map((m) => (m.id_mozo === id ? data[0] : m)));
      console.log("✅ Mozo restaurado:", data[0]);
      return { success: true, data: data[0] };
    } catch (error) {
      console.error("❌ Error restaurando mozo:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Recargar mozos desde la BD ---
  const recargarMozos = async () => {
    try {
      const { data, error } = await supabase
        .from("mozos")
        .select("*")
        .order("nombre");

      if (error) throw error;
      setMozos(data || []);
      return { success: true };
    } catch (error) {
      console.error("❌ Error recargando mozos:", error);
      return { success: false, error: error.message };
    }
  };

  // ==========================================
  // CIERRE DE CAJA — TURNOS
  // ==========================================

  // --- Helper: calcular rango UTC de un turno ---
  // - mediodia: fecha T11:00 → fecha T19:59:59.999 (ART)
  // - noche:    fecha T20:00 → fecha+1 T04:59:59.999 (ART)
  const calcularRangoTurno = (fecha, turno) => {
    const esMediodia = turno === "mediodia";
    const horaInicio = esMediodia ? "11:00:00" : "20:00:00";
    const horaFin = esMediodia ? "19:59:59.999" : "04:59:59.999";

    // Para turno noche, la fecha fin es el día siguiente
    const fechaFin = esMediodia
      ? fecha
      : new Date(
          new Date(`${fecha}T12:00:00-03:00`).getTime() + 24 * 60 * 60 * 1000,
        )
          .toISOString()
          .slice(0, 10);

    return {
      desde: new Date(`${fecha}T${horaInicio}-03:00`).toISOString(),
      hasta: new Date(`${fechaFin}T${horaFin}-03:00`).toISOString(),
    };
  };

  // --- Obtener ventas del turno (solo lectura) ---
  const obtenerVentasDelTurno = async (fecha, turno) => {
    try {
      const { desde, hasta } = calcularRangoTurno(fecha, turno);
      console.log("🔍 Buscando ventas del turno:", {
        fecha,
        turno,
        desde,
        hasta,
      });

      const { data, error } = await supabase
        .from("pedidos")
        .select(
          `
          id_pedido,
          id_mesa,
          fecha_hora,
          fecha_pago,
          total,
          detalle_pedido (
            cantidad,
            subtotal,
            precio_unitario,
            productos ( id_producto, nombre, id_categoria, categorias ( nombre ) )
          )
        `,
        )
        .eq("estado", "pagado")
        .gte("fecha_pago", desde)
        .lte("fecha_pago", hasta)
        .order("fecha_pago", { ascending: true });

      if (error) throw error;

      const pedidos = data || [];
      const totalDia = pedidos.reduce(
        (s, p) => s + (parseFloat(p.total) || 0),
        0,
      );
      const cantidadPedidos = pedidos.length;
      const ticketPromedio =
        cantidadPedidos > 0 ? totalDia / cantidadPedidos : 0;

      // Top productos
      const productosMap = {};
      pedidos.forEach((pedido) => {
        (pedido.detalle_pedido || []).forEach((item) => {
          const prod = item.productos;
          if (!prod) return;
          const key = prod.id_producto;
          if (!productosMap[key]) {
            productosMap[key] = {
              id_producto: key,
              nombre: prod.nombre,
              cantidad: 0,
              total: 0,
            };
          }
          productosMap[key].cantidad += item.cantidad;
          productosMap[key].total += parseFloat(item.subtotal) || 0;
        });
      });
      const topProductos = Object.values(productosMap)
        .sort((a, b) => b.total - a.total)
        .slice(0, 10);

      // Desglose por categoría
      const categoriasMap = {};
      pedidos.forEach((pedido) => {
        (pedido.detalle_pedido || []).forEach((item) => {
          const cat = item.productos?.categorias?.nombre || "Sin categoría";
          if (!categoriasMap[cat]) {
            categoriasMap[cat] = { nombre: cat, cantidad: 0, total: 0 };
          }
          categoriasMap[cat].cantidad += item.cantidad;
          categoriasMap[cat].total += parseFloat(item.subtotal) || 0;
        });
      });
      const desgloseCategorias = Object.values(categoriasMap).sort(
        (a, b) => b.total - a.total,
      );

      return {
        success: true,
        data: {
          fecha,
          turno,
          pedidos,
          totalDia,
          cantidadPedidos,
          ticketPromedio,
          topProductos,
          desgloseCategorias,
        },
      };
    } catch (error) {
      console.error("❌ Error obteniendo ventas del turno:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Obtener cierre por fecha + turno ---
  const obtenerCierrePorFechaTurno = async (fecha, turno) => {
    try {
      const { data, error } = await supabase
        .from("cierres_caja")
        .select("*")
        .eq("fecha", fecha)
        .eq("turno", turno)
        .maybeSingle();

      if (error) throw error;
      return { success: true, data: data || null };
    } catch (error) {
      console.error("❌ Error obteniendo cierre:", error);
      return { success: false, error: error.message };
    }
  };

  // --- Cerrar turno (snapshot inmutable) ---
  const cerrarCajaDelTurno = async (fecha, turno) => {
    try {
      const existente = await obtenerCierrePorFechaTurno(fecha, turno);
      if (existente.success && existente.data) {
        return {
          success: false,
          error: `El turno ${turno} del ${fecha} ya fue cerrado el ${new Date(
            existente.data.cerrado_at,
          ).toLocaleString("es-AR")}`,
        };
      }

      const ventas = await obtenerVentasDelTurno(fecha, turno);
      if (!ventas.success) {
        return { success: false, error: ventas.error };
      }

      if (ventas.data.cantidadPedidos === 0) {
        return {
          success: false,
          error: "No hay ventas registradas para este turno",
        };
      }

      const { data, error } = await supabase
        .from("cierres_caja")
        .insert([
          {
            fecha,
            turno,
            total_dia: ventas.data.totalDia,
            cantidad_pedidos: ventas.data.cantidadPedidos,
            ticket_promedio: ventas.data.ticketPromedio,
            snapshot: ventas.data,
            cerrado_por: session?.user?.id,
            cerrado_por_email: session?.user?.email || null,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      console.log("✅ Turno cerrado:", data);
      return { success: true, data };
    } catch (error) {
      console.error("❌ Error cerrando turno:", error);
      if (error.code === "23505") {
        return {
          success: false,
          error: "Ya existe un cierre para ese turno y fecha",
        };
      }
      return { success: false, error: error.message };
    }
  };

  // --- Detectar turno actual según hora ART (para default en UI) ---
  const detectarTurnoActual = () => {
    const now = new Date();
    const art = new Date(now.getTime() - 3 * 60 * 60 * 1000);
    const hora = art.getUTCHours();
    const fechaHoy = art.toISOString().slice(0, 10);

    if (hora >= 11 && hora < 20) {
      return { fecha: fechaHoy, turno: "mediodia" };
    }
    if (hora >= 20) {
      return { fecha: fechaHoy, turno: "noche" };
    }
    if (hora < 5) {
      const ayer = new Date(art.getTime() - 24 * 60 * 60 * 1000);
      return { fecha: ayer.toISOString().slice(0, 10), turno: "noche" };
    }
    // 05:00–10:59 → no hay turno activo, default al mediodía de hoy
    return { fecha: fechaHoy, turno: "mediodia" };
  };

  const value = {
    mesas,
    reservas,
    productos,
    categorias,
    pedidosActivos,
    loading,
    session,
    crearPedido,
    agregarItemPedido,
    obtenerItemsPedido,
    cobrarPedido,
    cancelarPedido,
    crearReserva,
    cancelarReserva,
    obtenerReservaPorMesa,
    actualizarPedido,
    mozos,
    mozosActivos,
    asignarMozo,
    removerMozo,
    // CRUD Productos
    crearProducto,
    actualizarProducto,
    eliminarProducto,
    restaurarProducto,
    recargarProductos,
    // CRUD Mozos
    crearMozo,
    actualizarMozo,
    eliminarMozo,
    restaurarMozo,
    recargarMozos,
    // Cierre de Caja (turnos)
    obtenerVentasDelTurno,
    obtenerCierrePorFechaTurno,
    cerrarCajaDelTurno,
    detectarTurnoActual,
    calcularRangoTurno,
  };

  return (
    <RestauranteContext.Provider value={value}>
      {children}
    </RestauranteContext.Provider>
  );
};
