/* =============================================================================
   Cafetería Origen — lógica del panel de administración
   -----------------------------------------------------------------------------
   Habla solamente con /graphql a través de consultar() (public/js/graphql.js).
   La única excepción es la subida de imágenes, que usa subirImagen() del mismo
   módulo. Cada operación es una constante con nombre y los valores del
   usuario viajan siempre en variables. Todo texto se pinta con textContent.
   ============================================================================= */
(function () {
  'use strict';

  var usuario = null;
  var productosCache = {};

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function money(valor) {
    return Number(valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  function feedback(el, mensaje, ok) {
    el.className = 'form-feedback ' + (ok ? 'is-ok' : 'is-error');
    el.textContent = mensaje;
  }

  /** Arma una tabla con encabezados y filas de texto. */
  function llenarTabla(tabla, encabezados, filas) {
    tabla.replaceChildren();

    var thead = document.createElement('thead');
    var tr = document.createElement('tr');
    encabezados.forEach(function (texto) {
      var th = document.createElement('th');
      th.textContent = texto;
      tr.appendChild(th);
    });
    thead.appendChild(tr);

    var tbody = document.createElement('tbody');
    filas.forEach(function (fila) { tbody.appendChild(fila); });

    tabla.appendChild(thead);
    tabla.appendChild(tbody);
  }

  function filaDeTextos(datos) {
    var tr = document.createElement('tr');
    datos.forEach(function (dato) {
      var td = document.createElement('td');
      td.textContent = dato == null ? '' : String(dato);
      tr.appendChild(td);
    });
    return tr;
  }

  function mensajeEnTabla(tabla, texto) {
    var p = document.createElement('p');
    p.className = 'empty';
    p.textContent = texto;
    tabla.replaceChildren(p);
  }

  function pintarKpis(contenedor, kpis) {
    contenedor.replaceChildren();
    kpis.forEach(function (k) {
      var tarjeta = document.createElement('div');
      tarjeta.className = 'kpi';

      var etiqueta = document.createElement('div');
      etiqueta.className = 'kpi-label';
      etiqueta.textContent = k.label;

      var valor = document.createElement('div');
      valor.className = 'kpi-value';
      valor.textContent = k.value;

      tarjeta.appendChild(etiqueta);
      tarjeta.appendChild(valor);
      contenedor.appendChild(tarjeta);
    });
  }

  /* ------------------------------------------------------------- operaciones */
  var LOGIN = `
    mutation Login($usuario: String!, $contrasena: String!) {
      login(usuario: $usuario, contrasena: $contrasena) { id usuario rol }
    }
  `;

  var LOGOUT = `
    mutation Logout {
      logout
    }
  `;

  var YO = `
    query Yo {
      yo { id usuario rol }
    }
  `;

  // La lista de pedidos no pide los ítems: solo lo que muestra la tabla.
  var PEDIDOS = `
    query PedidosPanel {
      pedidos(limit: 100) {
        id
        cliente
        estado
        total
        creadoEn
        mesa { numero }
      }
    }
  `;

  var CAMBIAR_ESTADO = `
    mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) {
      cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
    }
  `;

  // Una sola consulta reemplaza a las cinco rutas REST de reportes del TP4.
  var REPORTE = `
    query ReportePorOrigen($desde: String, $hasta: String) {
      reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
    }
  `;

  var PRODUCTOS = `
    query ProductosPanel {
      productos {
        id
        nombre
        tipo
        variedad
        tamano
        gramos
        precioBase
        precioPorGramo
        precio
        descripcion
      }
    }
  `;

  var CREAR_PRODUCTO = `
    mutation CrearProducto($input: ProductoInput!) {
      crearProducto(input: $input) { id }
    }
  `;

  var EDITAR_PRODUCTO = `
    mutation EditarProducto($id: ID!, $input: ProductoInput!) {
      editarProducto(id: $id, input: $input) { id }
    }
  `;

  var ELIMINAR_PRODUCTO = `
    mutation EliminarProducto($id: ID!) {
      eliminarProducto(id: $id)
    }
  `;

  var USUARIOS = `
    query UsuariosPanel {
      usuarios { id usuario rol }
    }
  `;

  var CAMBIAR_ROL = `
    mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
      cambiarRol(usuarioId: $usuarioId, rol: $rol) { id rol }
    }
  `;

  var CAMBIAR_CONTRASENA = `
    mutation CambiarContrasena($actual: String!, $nueva: String!) {
      cambiarContrasena(actual: $actual, nueva: $nueva)
    }
  `;

  var PROBAR_CONEXION = `
    mutation ProbarConexion($host: String!) {
      probarConexion(host: $host)
    }
  `;

  /* ------------------------------------------------------------------ login */
  function iniciarSesion(evento) {
    evento.preventDefault();
    var caja = $('#login-feedback');
    caja.className = 'form-feedback';

    consultar(LOGIN, {
      usuario: $('#login-usuario').value,
      contrasena: $('#login-password').value,
    })
      .then(function (data) {
        usuario = data.login;
        mostrarPanel();
      })
      .catch(function (error) {
        feedback(caja, 'No pudimos iniciar sesión: ' + error.message, false);
      });
  }

  function cerrarSesion() {
    consultar(LOGOUT)
      .catch(function () {
        /* aunque falle, limpiamos la vista */
      })
      .then(function () {
        usuario = null;
        $('#vista-login').hidden = false;
        $('#vista-panel').hidden = true;
        $('#admin-user').textContent = '';
      });
  }

  function mostrarPanel() {
    $('#vista-login').hidden = true;
    $('#vista-panel').hidden = false;
    $('#admin-user').textContent = 'Sesión de ' + usuario.usuario + ' · rol: ' + usuario.rol.toLowerCase();
    $('#panel-bienvenida').textContent = 'Hola, ' + usuario.usuario;
    cargarTodo();
  }

  function cargarTodo() {
    cargarResumen();
    cargarPedidos();
    cargarProductos();
    consultarReporte();
    cargarUsuarios();
  }

  /* ---------------------------------------------------------------- reportes */
  function resumirReporte(filas) {
    var total = { facturado: 0, unidades: 0, masVendido: null };
    filas.forEach(function (f) {
      total.facturado += f.facturado;
      total.unidades += f.unidades;
      if (!total.masVendido || f.unidades > total.masVendido.unidades) total.masVendido = f;
    });
    return total;
  }

  function kpisDeReporte(filas) {
    var r = resumirReporte(filas);
    return [
      { label: 'Facturación', value: money(r.facturado) },
      { label: 'Unidades vendidas', value: r.unidades },
      { label: 'Origen más vendido', value: r.masVendido ? r.masVendido.origen + ' (' + r.masVendido.unidades + ')' : '—' },
    ];
  }

  function cargarResumen() {
    consultar(REPORTE)
      .then(function (data) {
        pintarKpis($('#kpis'), kpisDeReporte(data.reportePorOrigen));
      })
      .catch(function (error) {
        pintarKpis($('#kpis'), [{ label: 'Reportes', value: error.message }]);
      });
  }

  function consultarReporte() {
    var caja = $('#reporte-feedback');
    var tabla = $('#tabla-ventas');

    consultar(REPORTE, {
      desde: $('#reporte-desde').value || null,
      hasta: $('#reporte-hasta').value || null,
    })
      .then(function (data) {
        var filas = data.reportePorOrigen;
        pintarKpis($('#kpis-reportes'), kpisDeReporte(filas));

        llenarTabla(
          tabla,
          ['Origen', 'Unidades', 'Facturado'],
          filas.map(function (f) { return filaDeTextos([f.origen, f.unidades, money(f.facturado)]); })
        );
        caja.className = 'form-feedback';
        caja.textContent = filas.length === 0 ? 'No hay ventas en ese período.' : '';
      })
      .catch(function (error) {
        tabla.replaceChildren();
        feedback(caja, 'Error: ' + error.message, false);
      });
  }

  /* ----------------------------------------------------------------- pedidos */
  function tablaPedidos(filas, conAcciones) {
    var tabla = document.createElement('table');

    if (!filas || filas.length === 0) {
      mensajeEnTabla(tabla, 'No hay pedidos.');
      return tabla;
    }

    var encabezados = ['#', 'Mesa', 'Cliente', 'Estado', 'Total', 'Fecha'];
    if (conAcciones) encabezados.push('Acciones');

    llenarTabla(tabla, encabezados, filas.map(function (p) {
      var fila = filaDeTextos([
        p.id,
        p.mesa ? p.mesa.numero : 'Barra',
        p.cliente,
        '',
        money(p.total),
        new Date(p.creadoEn).toLocaleString('es-AR'),
      ]);

      var insignia = document.createElement('span');
      insignia.className = 'badge badge-' + p.estado;
      insignia.textContent = p.estado;
      fila.children[3].appendChild(insignia);

      if (conAcciones) {
        var td = document.createElement('td');
        var select = document.createElement('select');
        select.dataset.pedido = String(p.id);
        select.className = 'sel-estado';

        ['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO', 'CANCELADO'].forEach(function (estado) {
          var opcion = document.createElement('option');
          opcion.value = estado;
          opcion.textContent = estado;
          opcion.selected = estado === p.estado;
          select.appendChild(opcion);
        });

        td.appendChild(select);
        fila.appendChild(td);
      }
      return fila;
    }));

    return tabla;
  }

  function cargarPedidos() {
    consultar(PEDIDOS)
      .then(function (data) {
        $('#tabla-pedidos').replaceChildren(tablaPedidos(data.pedidos, true));
        $('#tabla-ultimos').replaceChildren(tablaPedidos(data.pedidos.slice(0, 5), false));
      })
      .catch(function (error) {
        mensajeEnTabla($('#tabla-pedidos'), error.message);
        mensajeEnTabla($('#tabla-ultimos'), error.message);
      });
  }

  function cambiarEstado(evento) {
    var select = evento.target.closest('.sel-estado');
    if (!select) return;

    consultar(CAMBIAR_ESTADO, { id: select.dataset.pedido, estado: select.value })
      .catch(function (error) {
        alert('No se pudo cambiar el estado: ' + error.message);
      })
      .then(cargarPedidos);
  }

  /* --------------------------------------------------------------- productos */
  function boton(texto, clase, atributo, valor) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = clase;
    b.dataset[atributo] = valor;
    b.textContent = texto;
    return b;
  }

  function cargarProductos() {
    consultar(PRODUCTOS)
      .then(function (data) {
        productosCache = {};

        llenarTabla($('#tabla-productos'), ['#', 'Nombre', 'Tipo', 'Origen', 'Precio', 'Acciones'],
          data.productos.map(function (p) {
            productosCache[p.id] = p;
            var fila = filaDeTextos([p.id, p.nombre, p.tipo, p.variedad || '—', money(p.precio)]);

            var acciones = document.createElement('td');
            acciones.appendChild(boton('Editar', 'link', 'editar', p.id));
            acciones.appendChild(document.createTextNode(' · '));
            acciones.appendChild(boton('Borrar', 'link-danger', 'borrar', p.id));
            fila.appendChild(acciones);
            return fila;
          }));
      })
      .catch(function (error) {
        mensajeEnTabla($('#tabla-productos'), error.message);
      });
  }

  function numeroONull(valor) {
    return valor === '' ? null : Number(valor);
  }

  function guardarProducto(evento) {
    evento.preventDefault();
    var caja = $('#producto-feedback');
    var id = $('#producto-id').value;

    var input = {
      nombre: $('#p-nombre').value,
      tipo: $('#p-tipo').value,
      variedad: $('#p-variedad').value || null,
      tamano: $('#p-tamano').value || null,
      gramos: numeroONull($('#p-gramos').value),
      precioBase: Number($('#p-precio-base').value || 0),
      precioPorGramo: Number($('#p-precio-gramo').value || 0),
      descripcion: $('#p-descripcion').value,
    };

    var operacion = id ? consultar(EDITAR_PRODUCTO, { id: id, input: input }) : consultar(CREAR_PRODUCTO, { input: input });

    operacion
      .then(function () {
        feedback(caja, 'Producto guardado correctamente.', true);
        limpiarFormularioProducto();
        cargarProductos();
      })
      .catch(function (error) {
        // El formulario conserva lo escrito para poder corregirlo.
        feedback(caja, 'No se pudo guardar: ' + error.message, false);
      });
  }

  function editarProducto(id) {
    var p = productosCache[id];
    if (!p) return;
    $('#producto-id').value = p.id;
    $('#p-nombre').value = p.nombre;
    $('#p-tipo').value = p.tipo;
    $('#p-variedad').value = p.variedad || '';
    $('#p-tamano').value = p.tamano || '';
    $('#p-gramos').value = p.gramos == null ? '' : p.gramos;
    $('#p-precio-base').value = p.precioBase;
    $('#p-precio-gramo').value = p.precioPorGramo;
    $('#p-descripcion').value = p.descripcion || '';
    $('#producto-feedback').textContent = 'Editando el producto #' + p.id + '.';
    $('#p-nombre').focus();
  }

  function accionProducto(evento) {
    var editar = evento.target.closest('[data-editar]');
    if (editar) {
      editarProducto(editar.dataset.editar);
      return;
    }

    var borrar = evento.target.closest('[data-borrar]');
    if (!borrar) return;
    var id = borrar.dataset.borrar;
    if (!confirm('¿Borrar el producto #' + id + '?')) return;

    consultar(ELIMINAR_PRODUCTO, { id: id })
      .catch(function (error) {
        alert('No se pudo borrar: ' + error.message);
      })
      .then(cargarProductos);
  }

  function limpiarFormularioProducto() {
    $('#form-producto').reset();
    $('#producto-id').value = '';
  }

  /* ------------------------------------------------------------------ upload */
  function subirArchivo(evento) {
    evento.preventDefault();
    var caja = $('#upload-feedback');
    var input = $('#archivo-subida');
    if (!input.files || !input.files[0]) {
      feedback(caja, 'Elegí un archivo primero.', false);
      return;
    }

    var archivo = input.files[0];
    var lector = new FileReader();

    lector.onload = function () {
      var base64 = String(lector.result).split(',')[1] || '';
      subirImagen(archivo.name, base64)
        .then(function (resp) {
          feedback(caja, 'Archivo subido a ' + resp.url, true);
        })
        .catch(function (error) {
          feedback(caja, 'No se pudo subir: ' + error.message, false);
        });
    };

    lector.readAsDataURL(archivo);
  }

  /* ---------------------------------------------------------------- usuarios */
  function cargarUsuarios() {
    consultar(USUARIOS)
      .then(function (data) {
        llenarTabla($('#tabla-usuarios'), ['#', 'Usuario', 'Rol', 'Cambiar rol'],
          data.usuarios.map(function (u) {
            var fila = filaDeTextos([u.id, u.usuario, '']);

            var badge = document.createElement('span');
            badge.className = 'badge' + (u.rol === 'ADMIN' ? ' badge-admin' : '');
            badge.textContent = u.rol.toLowerCase();
            fila.children[2].appendChild(badge);

            var td = document.createElement('td');
            var select = document.createElement('select');
            select.dataset.usuario = String(u.id);
            select.className = 'sel-rol';
            // Nadie puede cambiarse su propio rol (falla 19): el servidor lo
            // rechaza igual, acá solo evitamos ofrecerlo.
            select.disabled = usuario && String(usuario.id) === String(u.id);

            ['CLIENTE', 'MOZO', 'BARISTA', 'ADMIN'].forEach(function (rol) {
              var opcion = document.createElement('option');
              opcion.value = rol;
              opcion.textContent = rol.toLowerCase();
              opcion.selected = rol === u.rol;
              select.appendChild(opcion);
            });

            td.appendChild(select);
            fila.appendChild(td);
            return fila;
          }));
      })
      .catch(function (error) {
        mensajeEnTabla($('#tabla-usuarios'), error.message);
      });
  }

  function cambiarRol(evento) {
    var select = evento.target.closest('.sel-rol');
    if (!select) return;

    consultar(CAMBIAR_ROL, { usuarioId: select.dataset.usuario, rol: select.value })
      .catch(function (error) {
        alert('No se pudo actualizar: ' + error.message);
      })
      .then(cargarUsuarios);
  }

  function cambiarPassword(evento) {
    evento.preventDefault();
    var caja = $('#password-feedback');

    consultar(CAMBIAR_CONTRASENA, {
      actual: $('#actual-password').value,
      nueva: $('#nueva-password').value,
    })
      .then(function () {
        feedback(caja, 'Contraseña actualizada.', true);
        $('#form-password').reset();
      })
      .catch(function (error) {
        feedback(caja, 'No se pudo cambiar: ' + error.message, false);
      });
  }

  /* ------------------------------------------------------------ herramientas */
  function probarConexion(evento) {
    evento.preventDefault();
    var salida = $('#salida-conexion');
    salida.textContent = 'Probando…';

    consultar(PROBAR_CONEXION, { host: $('#conexion-host').value })
      .then(function (data) {
        salida.textContent = data.probarConexion ? 'El servidor responde.' : 'El servidor no respondió.';
      })
      .catch(function (error) {
        salida.textContent = 'Error: ' + error.message;
      });
  }

  /* -------------------------------------------------------------------- tabs */
  function activarTab(evento) {
    var tab = evento.target.closest('.tab');
    if (!tab) return;
    var vista = tab.getAttribute('data-vista');
    $$('.tab').forEach(function (t) { t.classList.remove('is-active'); });
    tab.classList.add('is-active');
    $$('.tab-panel').forEach(function (p) {
      p.classList.toggle('is-active', p.getAttribute('data-panel') === vista);
    });
  }

  /* -------------------------------------------------------------------- init */
  function init() {
    // El parámetro ?vista= se muestra con textContent: no se interpreta como HTML.
    var objetivo = new URLSearchParams(window.location.search).get('vista');
    if (objetivo) {
      $('#panel-bienvenida').textContent = 'Panel ' + objetivo;
    }

    $('#form-login').addEventListener('submit', iniciarSesion);
    $('#btn-logout').addEventListener('click', cerrarSesion);
    $('#btn-refrescar').addEventListener('click', cargarTodo);
    $('#tabs').addEventListener('click', activarTab);
    $('#tabla-pedidos').addEventListener('change', cambiarEstado);
    $('#tabla-productos').addEventListener('click', accionProducto);
    $('#form-producto').addEventListener('submit', guardarProducto);
    $('#btn-limpiar-producto').addEventListener('click', limpiarFormularioProducto);
    $('#form-upload').addEventListener('submit', subirArchivo);
    $('#form-password').addEventListener('submit', cambiarPassword);
    $('#btn-reporte').addEventListener('click', consultarReporte);
    $('#tabla-usuarios').addEventListener('change', cambiarRol);
    $('#form-conexion').addEventListener('submit', probarConexion);

    // ¿Ya hay sesión?
    consultar(YO)
      .then(function (data) {
        if (data.yo) {
          usuario = data.yo;
          mostrarPanel();
        }
      })
      .catch(function () {
        /* sin sesión: queda visible el formulario de login */
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
