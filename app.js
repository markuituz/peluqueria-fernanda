const supabaseClient = window.supabase.createClient(
    'https://xzszecmzvgmvvdlhwuxl.supabase.co',
    'sb_publishable_WuGNEtBLisKlmd4IcPzuZA_ooE4FD_7'
);

let todosLosClientes = [];
let atencionesCargadas = []; 

const formatPesos = (n) => '$' + Number(n).toLocaleString('es-CL');

function getAhoraLocal() {
    const ahora = new Date();
    ahora.setMinutes(ahora.getMinutes() - ahora.getTimezoneOffset());
    return ahora.toISOString().slice(0, 16);
}

function actualizarMesEnPantalla() {
    const meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    const ahora = new Date();
    document.getElementById('nombreMesActual').textContent = `${meses[ahora.getMonth()]} ${ahora.getFullYear()}`;
    const fechaMesPasado = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1);
    document.getElementById('nombreMesPasado').textContent = meses[fechaMesPasado.getMonth()];
}

function mostrarVista(id) {
    document.querySelectorAll('.vista').forEach(v => v.classList.add('hidden'));
    const vista = document.getElementById(id);
    if (vista) vista.classList.remove('hidden');
    if (id === 'inicio') cargarHoy();
    if (id === 'resumen') cargarResumenEstadistico();
    if (id === 'clientes') cargarClientes();
}

// --- ATENCIONES ---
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

async function cargarHoy() {
    const hoy = new Date();
    const inicioDia = new Date(hoy.setHours(0,0,0,0)).toISOString();
    const finDia = new Date(hoy.setHours(23,59,59,999)).toISOString();
    const { data } = await supabaseClient.from('atenciones').select('*').gte('fecha_hora', inicioDia).lte('fecha_hora', finDia).eq('completada', false).order('fecha_hora', { ascending: true });
    atencionesCargadas = data || [];
    renderizarListaHoy(atencionesCargadas);
}

async function cargarResumenEstadistico() {
    actualizarMesEnPantalla();
    const ahora = new Date();
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1).toISOString();
    const inicioMesPasado = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1).toISOString();
    const finMesPasado = new Date(ahora.getFullYear(), ahora.getMonth(), 0, 23, 59, 59).toISOString();
    const tempDate = new Date();
    const inicioSemana = new Date(tempDate.setDate(tempDate.getDate() - (tempDate.getDay() || 7) + 1));
    inicioSemana.setHours(0,0,0,0);

    const { data: dataMes } = await supabaseClient.from('atenciones').select('*').gte('fecha_hora', inicioMes).order('fecha_hora', { descending: true });
    const { data: dataPasado } = await supabaseClient.from('atenciones').select('total').gte('fecha_hora', inicioMesPasado).lte('fecha_hora', finMesPasado);

    atencionesCargadas = dataMes || [];
    const totalMes = atencionesCargadas.reduce((s, a) => s + Number(a.total), 0);
    const totalSemana = atencionesCargadas.filter(a => new Date(a.fecha_hora) >= inicioSemana).reduce((s, a) => s + Number(a.total), 0);
    const totalMesPasado = (dataPasado || []).reduce((s, a) => s + Number(a.total), 0);

    document.getElementById('mesTotal').textContent = formatPesos(totalMes);
    document.getElementById('semanaTotal').textContent = formatPesos(totalSemana);
    document.getElementById('mesPasadoTotal').textContent = formatPesos(totalMesPasado);
    document.getElementById('resumenCitas').textContent = atencionesCargadas.length;
    renderizarListaResumen(atencionesCargadas);
}

function renderizarListaHoy(data) {
    const lista = document.getElementById('listaHoy');
    document.getElementById('hoyAtenciones').textContent = data.length;
    document.getElementById('hoyTotal').textContent = formatPesos(data.reduce((s, a) => s + Number(a.total), 0));
    lista.innerHTML = data.length ? '' : '<li class="empty-msg">No hay trabajos pendientes</li>';
    data.forEach(a => {
        const fechaObj = new Date(a.fecha_hora);
        const li = document.createElement('li');
        li.className = 'item-lista';
        li.innerHTML = `<div class="info-lista">
            <span class="atencion-hora">🕐 ${fechaObj.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
            <span class="atencion-nombre">${a.client_name}</span>
            <span class="atencion-total">${formatPesos(a.total)}</span>
        </div>
        <div class="acciones">
            <button class="btn-check" onclick="finalizarAtencion(${a.id})">✅</button>
            <button class="btn-accion" onclick="editarAtencion(${a.id})">✏️</button>
            <button class="btn-accion btn-del" onclick="eliminarAtencion(${a.id})">🗑️</button>
        </div>`;
        lista.appendChild(li);
    });
}

function renderizarListaResumen(data) {
    const lista = document.getElementById('listaResumen');
    lista.innerHTML = data.length ? '' : '<li class="empty-msg">Sin registros este mes</li>';
    data.forEach(a => {
        const fechaObj = new Date(a.fecha_hora);
        const li = document.createElement('li');
        li.className = 'item-lista'; // Clase fija para evitar bordes verdes
        li.innerHTML = `<div class="info-lista">
            <span class="atencion-hora">📅 ${fechaObj.toLocaleDateString()}</span>
            <span class="atencion-nombre">${a.client_name}</span>
            <span class="atencion-total">${formatPesos(a.total)}</span>
        </div>
        <div class="acciones">
            <button class="btn-accion" onclick="editarAtencion(${a.id})">✏️</button>
            <button class="btn-accion btn-del" onclick="eliminarAtencion(${a.id})">🗑️</button>
        </div>`;
        lista.appendChild(li);
    });
}

async function finalizarAtencion(id) {
    if (!confirm("¿Deseas finalizar este trabajo?")) return;
    const { error } = await supabaseClient.from('atenciones').update({ completada: true }).eq('id', id);
    if (!error) cargarHoy();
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
    document.getElementById('fechaHoraInput').value = a.fecha_hora.slice(0, 16);
    document.getElementById('servicio').value = a.service;
    document.getElementById('total').value = a.total;
}

async function guardarAtencion() {
    const id = document.getElementById('editAtencionId').value;
    const datos = {
        client_name: document.getElementById('clienteNombreSeleccionado').value || document.getElementById('buscarClienteInput').value,
        client_id: document.getElementById('clienteIdSeleccionado').value || null,
        fecha_hora: document.getElementById('fechaHoraInput').value,
        service: document.getElementById('servicio').value,
        total: parseFloat(document.getElementById('total').value)
    };
    if (id) await supabaseClient.from('atenciones').update(datos).eq('id', parseInt(id));
    else { datos.completada = false; await supabaseClient.from('atenciones').insert([datos]); }
    mostrarVista('inicio');
}

async function eliminarAtencion(id) {
    if (confirm("¿Borrar registro?")) {
        await supabaseClient.from('atenciones').delete().eq('id', id);
        cargarHoy(); cargarResumenEstadistico();
    }
}

// --- CLIENTES ---
async function cargarClientes() {
    const { data } = await supabaseClient.from('clients').select('*').order('name');
    todosLosClientes = data || [];
    renderizarClientes(todosLosClientes);
}

function renderizarClientes(clientes) {
    const lista = document.getElementById('listaClientes');
    lista.innerHTML = clientes.length ? '' : '<li class="empty-msg">Sin clientes</li>';
    clientes.forEach(c => {
        const li = document.createElement('li');
        li.className = 'item-lista';
        li.innerHTML = `<div class="info-lista">
            <span class="atencion-nombre">👤 ${c.name}</span>
            <span class="atencion-servicio">📞 ${c.phone || 'S/W'}</span>
        </div>
        <div class="acciones">
            ${c.phone ? `<button class="btn-accion" style="color:#25D366" onclick="window.open('https://wa.me/${c.phone.replace(/\D/g,'')}')">💬</button>` : ''}
            <button class="btn-accion" onclick="prepararEdicionCliente(${c.id})">✏️</button>
            <button class="btn-accion btn-del" onclick="eliminarCliente(${c.id})">🗑️</button>
        </div>`;
        lista.appendChild(li);
    });
}

function prepararNuevoCliente() {
    mostrarVista('form-cliente');
    document.getElementById('editClienteId').value = "";
    document.getElementById('nombreCliente').value = "";
    document.getElementById('telCliente').value = "+569";
    document.getElementById('notasCliente').value = "";
}

function prepararEdicionCliente(id) {
    const c = todosLosClientes.find(item => item.id == id);
    if (!c) return;
    mostrarVista('form-cliente');
    document.getElementById('titulo-cliente').textContent = "✏️ Editar Cliente";
    document.getElementById('editClienteId').value = c.id;
    document.getElementById('nombreCliente').value = c.name;
    document.getElementById('telCliente').value = c.phone || "+569";
    document.getElementById('notasCliente').value = c.notes || "";
}

async function guardarCliente() {
    const id = document.getElementById('editClienteId').value;
    const datos = { name: document.getElementById('nombreCliente').value, phone: document.getElementById('telCliente').value, notes: document.getElementById('notasCliente').value };
    if (id) await supabaseClient.from('clients').update(datos).eq('id', parseInt(id));
    else await supabaseClient.from('clients').insert([datos]);
    mostrarVista('clientes');
}

async function eliminarCliente(id) {
    if (confirm("¿Borrar cliente?")) {
        await supabaseClient.from('clients').delete().eq('id', id);
        cargarClientes();
    }
}

async function cargarClientesParaBuscar() {
    const { data } = await supabaseClient.from('clients').select('*').order('name');
    todosLosClientes = data || [];
}

function buscarClienteEnLista() {
    const texto = document.getElementById('buscarClienteInput').value.toLowerCase();
    const ul = document.getElementById('sugerenciasClientes');
    if (!texto) { ul.style.display = 'none'; return; }
    const filtrados = todosLosClientes.filter(c => c.name.toLowerCase().includes(texto));
    ul.innerHTML = '';
    filtrados.forEach(c => {
        const li = document.createElement('li');
        li.textContent = c.name;
        li.onclick = () => {
            document.getElementById('buscarClienteInput').value = c.name;
            document.getElementById('clienteIdSeleccionado').value = c.id;
            document.getElementById('clienteNombreSeleccionado').value = c.name;
            ul.style.display = 'none';
        };
        ul.appendChild(li);
    });
    ul.style.display = filtrados.length ? 'block' : 'none';
}

function filtrarClientes() {
    const texto = document.getElementById('buscadorClientes').value.toLowerCase();
    renderizarClientes(todosLosClientes.filter(c => c.name.toLowerCase().includes(texto)));
}

if ('serviceWorker' in navigator) { window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js'); }); }
mostrarVista('inicio');