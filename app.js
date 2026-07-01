const supabaseClient = window.supabase.createClient('https://xzszecmzvgmvvdlhwuxl.supabase.co', 'sb_publishable_WuGNEtBLisKlmd4IcPzuZA_ooE4FD_7');
let todosLosClientes = [], atencionesCargadas = [];
const formatPesos = (n) => '$' + Number(n).toLocaleString('es-CL');

// --- MANEJO DE FECHAS (24H LOCAL) ---
function dateToInputString(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getAhoraLocal() {
    return dateToInputString(new Date());
}

function formatHora24(isoString) {
    return new Date(isoString).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatFechaCorta(isoString) {
    return new Date(isoString).toLocaleDateString('es-CL');
}

// --- NAVEGACIÓN ---
function mostrarVista(id) {
    document.querySelectorAll('.vista').forEach(v => v.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
    if (id === 'inicio') cargarHoy();
    if (id === 'resumen') cargarResumenEstadistico();
    if (id === 'clientes') cargarClientes();
}

function actualizarMesEnPantalla() {
    const meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    const ahora = new Date();
    document.getElementById('nombreMesActual').textContent = `${meses[ahora.getMonth()]} ${ahora.getFullYear()}`;
    const fechaMesPasado = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1);
    document.getElementById('nombreMesPasado').textContent = meses[fechaMesPasado.getMonth()];
}

// --- ATENCIONES ---
async function cargarHoy() {
    const hoy = new Date();
    const inicio = new Date(hoy.setHours(0,0,0,0)).toISOString(), fin = new Date(hoy.setHours(23,59,59,999)).toISOString();
    const { data } = await supabaseClient.from('atenciones').select('*').gte('fecha_hora', inicio).lte('fecha_hora', fin).eq('completada', false).order('fecha_hora', { ascending: true });
    atencionesCargadas = data || [];
    const lista = document.getElementById('listaHoy'), total = atencionesCargadas.reduce((s, a) => s + Number(a.total), 0);
    document.getElementById('hoyAtenciones').textContent = atencionesCargadas.length;
    document.getElementById('hoyTotal').textContent = formatPesos(total);
    lista.innerHTML = atencionesCargadas.length ? '' : '<li class="empty-msg">No hay trabajos pendientes</li>';
    atencionesCargadas.forEach(a => {
        const li = document.createElement('li'); li.className = 'item-lista';
        li.innerHTML = `<div class="info-lista"><span class="atencion-hora">🕐 ${formatHora24(a.fecha_hora)}</span><span class="atencion-nombre">${a.client_name}</span><span class="atencion-total">${formatPesos(a.total)}</span></div>
        <div class="acciones"><button class="btn-check" onclick="finalizarAtencion(${a.id})">✅</button><button class="btn-accion" onclick="editarAtencion(${a.id})">✏️</button><button class="btn-accion btn-del" onclick="eliminarAtencion(${a.id})">🗑️</button></div>`;
        lista.appendChild(li);
    });
}

async function cargarResumenEstadistico() {
    actualizarMesEnPantalla();
    const ahora = new Date();
    const inicioM = new Date(ahora.getFullYear(), ahora.getMonth(), 1).toISOString();
    const inicioMP = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1).toISOString(), finMP = new Date(ahora.getFullYear(), ahora.getMonth(), 0, 23, 59, 59).toISOString();
    const inicioS = new Date(new Date().setDate(ahora.getDate() - (ahora.getDay() || 7) + 1)); inicioS.setHours(0,0,0,0);
    const { data: dataM } = await supabaseClient.from('atenciones').select('*').gte('fecha_hora', inicioM).order('fecha_hora', { descending: true });
    const { data: dataP } = await supabaseClient.from('atenciones').select('total').gte('fecha_hora', inicioMP).lte('fecha_hora', finMP);
    atencionesCargadas = dataM || [];
    document.getElementById('mesTotal').textContent = formatPesos(atencionesCargadas.reduce((s, a) => s + Number(a.total), 0));
    document.getElementById('semanaTotal').textContent = formatPesos(atencionesCargadas.filter(a => new Date(a.fecha_hora) >= inicioS).reduce((s, a) => s + Number(a.total), 0));
    document.getElementById('mesPasadoTotal').textContent = formatPesos((dataP || []).reduce((s, a) => s + Number(a.total), 0));
    document.getElementById('resumenCitas').textContent = atencionesCargadas.length;
    const lista = document.getElementById('listaResumen');
    lista.innerHTML = atencionesCargadas.length ? '' : '<li class="empty-msg">Sin registros</li>';
    atencionesCargadas.forEach(a => {
        const li = document.createElement('li'); li.className = 'item-lista';
        li.innerHTML = `<div class="info-lista"><span class="atencion-hora">📅 ${formatFechaCorta(a.fecha_hora)} 🕐 ${formatHora24(a.fecha_hora)}</span><span class="atencion-nombre">${a.client_name}</span><span class="atencion-total">${formatPesos(a.total)}</span></div>
        <div class="acciones"><button class="btn-accion" onclick="editarAtencion(${a.id})">✏️</button><button class="btn-accion btn-del" onclick="eliminarAtencion(${a.id})">🗑️</button></div>`;
        lista.appendChild(li);
    });
}

function prepararNuevaAtencion() {
    mostrarVista('nueva-atencion');
    document.getElementById('titulo-atencion').textContent = "📋 Nueva Atención";
    document.getElementById('editAtencionId').value = "";
    document.getElementById('buscarClienteInput').value = "";
    document.getElementById('clienteIdSeleccionado').value = "";
    document.getElementById('clienteNombreSeleccionado').value = "";
    document.getElementById('servicio').value = "";
    document.getElementById('total').value = "";
    document.getElementById('fechaHoraInput').value = getAhoraLocal();
    cargarClientesParaBuscar();
}

function editarAtencion(id) {
    const a = atencionesCargadas.find(item => item.id == id);
    if (!a) return;
    mostrarVista('nueva-atencion');
    document.getElementById('titulo-atencion').textContent = "✏️ Editar Atención";
    document.getElementById('editAtencionId').value = a.id;
    document.getElementById('buscarClienteInput').value = a.client_name;
    document.getElementById('clienteNombreSeleccionado').value = a.client_name;
    document.getElementById('clienteIdSeleccionado').value = a.client_id;
    document.getElementById('fechaHoraInput').value = dateToInputString(new Date(a.fecha_hora));
    document.getElementById('servicio').value = a.service;
    document.getElementById('total').value = a.total;
}

async function guardarAtencion() {
    const id = document.getElementById('editAtencionId').value;
    const valFecha = document.getElementById('fechaHoraInput').value;
    const datos = {
        client_name: document.getElementById('clienteNombreSeleccionado').value || document.getElementById('buscarClienteInput').value,
        client_id: document.getElementById('clienteIdSeleccionado').value || null,
        fecha_hora: new Date(valFecha).toISOString(), // Convertimos el valor local del input a ISO para la DB
        service: document.getElementById('servicio').value,
        total: parseFloat(document.getElementById('total').value)
    };
    if (id) await supabaseClient.from('atenciones').update(datos).eq('id', parseInt(id));
    else { datos.completada = false; await supabaseClient.from('atenciones').insert([datos]); }
    mostrarVista('inicio');
}

async function finalizarAtencion(id) {
    if (confirm("¿Finalizar trabajo?")) { await supabaseClient.from('atenciones').update({ completada: true }).eq('id', id); cargarHoy(); }
}

async function eliminarAtencion(id) {
    if (confirm("¿Borrar?")) { await supabaseClient.from('atenciones').delete().eq('id', id); cargarHoy(); cargarResumenEstadistico(); }
}

// --- CLIENTES ---
async function cargarClientes() {
    const { data } = await supabaseClient.from('clients').select('*').order('name');
    todosLosClientes = data || [];
    const lista = document.getElementById('listaClientes');
    lista.innerHTML = todosLosClientes.length ? '' : '<li class="empty-msg">Sin clientes</li>';
    todosLosClientes.forEach(c => {
        const li = document.createElement('li'); li.className = 'item-lista';
        li.innerHTML = `<div class="info-lista"><span class="atencion-nombre">👤 ${c.name}</span><span class="atencion-servicio">📞 ${c.phone || 'S/W'}</span></div>
        <div class="acciones">${c.phone ? `<button class="btn-accion" style="color:#25D366" onclick="window.open('https://wa.me/${c.phone.replace(/\\D/g,'')}')">💬</button>` : ''}
        <button class="btn-accion" onclick="prepararEdicionCliente(${c.id})">✏️</button><button class="btn-accion btn-del" onclick="eliminarCliente(${c.id})">🗑️</button></div>`;
        lista.appendChild(li);
    });
}

function prepararNuevoCliente() {
    mostrarVista('form-cliente'); document.getElementById('titulo-cliente').textContent = "👤 Nuevo Cliente";
    document.getElementById('editClienteId').value = ""; document.getElementById('nombreCliente').value = "";
    document.getElementById('telCliente').value = "+569"; document.getElementById('notasCliente').value = "";
}

function prepararEdicionCliente(id) {
    const c = todosLosClientes.find(item => item.id == id);
    if (!c) return;
    mostrarVista('form-cliente'); document.getElementById('titulo-cliente').textContent = "✏️ Editar Cliente";
    document.getElementById('editClienteId').value = c.id; document.getElementById('nombreCliente').value = c.name;
    document.getElementById('telCliente').value = c.phone || "+569"; document.getElementById('notasCliente').value = c.notes || "";
}

async function guardarCliente() {
    const id = document.getElementById('editClienteId').value;
    const datos = { name: document.getElementById('nombreCliente').value, phone: document.getElementById('telCliente').value, notes: document.getElementById('notasCliente').value };
    if (id) await supabaseClient.from('clients').update(datos).eq('id', parseInt(id));
    else await supabaseClient.from('clients').insert([datos]);
    mostrarVista('clientes');
}

async function eliminarCliente(id) { if (confirm("¿Borrar?")) { await supabaseClient.from('clients').delete().eq('id', id); cargarClientes(); } }

async function cargarClientesParaBuscar() { const { data } = await supabaseClient.from('clients').select('*').order('name'); todosLosClientes = data || []; }

function buscarClienteEnLista() {
    const texto = document.getElementById('buscarClienteInput').value.toLowerCase(), ul = document.getElementById('sugerenciasClientes');
    if (!texto) { ul.style.display = 'none'; return; }
    const filtrados = todosLosClientes.filter(c => c.name.toLowerCase().includes(texto));
    ul.innerHTML = '';
    filtrados.forEach(c => {
        const li = document.createElement('li'); li.textContent = c.name;
        li.onclick = () => { document.getElementById('buscarClienteInput').value = c.name; document.getElementById('clienteIdSeleccionado').value = c.id; document.getElementById('clienteNombreSeleccionado').value = c.name; ul.style.display = 'none'; };
        ul.appendChild(li);
    });
    ul.style.display = filtrados.length ? 'block' : 'none';
}

function filtrarClientes() {
    const texto = document.getElementById('buscadorClientes').value.toLowerCase();
    const filtrados = todosLosClientes.filter(c => c.name.toLowerCase().includes(texto));
    const lista = document.getElementById('listaClientes');
    lista.innerHTML = '';
    filtrados.forEach(c => {
        const li = document.createElement('li'); li.className = 'item-lista';
        li.innerHTML = `<div class="info-lista"><span class="atencion-nombre">👤 ${c.name}</span><span class="atencion-servicio">📞 ${c.phone || 'S/W'}</span></div>
        <div class="acciones"><button class="btn-accion" onclick="prepararEdicionCliente(${c.id})">✏️</button></div>`;
        lista.appendChild(li);
    });
}

if ('serviceWorker' in navigator) { window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js'); }); }
mostrarVista('inicio');