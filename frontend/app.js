

const API = window.location.port === '5500'
    ? 'http://localhost:8080/api/albumes'
    : '/api/albumes';

const $ = id => document.getElementById(id);
const grid = $('grid'), vacio = $('vacio'), buscador = $('buscador'), toast = $('toast');
const chipsEl = $('chips'), ordenEl = $('orden');
const drawer = $('carrito'), overlay = $('overlay');
const metodoEl = $('metodo'), bloqueTransfer = $('bloque-transferencia');
const comprobante = $('comprobante'), preview = $('preview');
const validacionEstado = $('validacion-estado'), validacionCarga = $('validacion-carga');

const TIPOS_OK = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_MB = 5;
const TIEMPO_VALIDACION_MS = 10000;

const PORTADAS = {
    'Vessel': 'vessel.jpg',
    'Blurryface': 'blurryface.jpg',
    'Trench': 'trench.jpg',
    'Scaled and Icy': 'scaled-and-icy.jpg',
    'Clancy': 'clancy.jpg',
    'Breach': 'breach.jpg',
    'Messy Mind': 'messy.jpg',
    'Technicolor Daydrem': 'tech.jpg',
    'Loud Fantasy, Quiet Reality': 'loud.png',
    'Pixelated Oblivion': 'pixel.png',
    'Cherry Blossom Nightmare': 'cherry.png',
    'Dizzy Bezerko': 'dizzy.jpg',
    'Ghost Gardens': 'ghost.jpg',
    'Kiss Collapse': 'kiss.png',
    'Double Daze': 'double.png'
};

let albumes = [];
let genero = 'Todos';
let carrito = cargarCarrito();

const clp = n => new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0
}).format(n);

function el(tag, cls, texto) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto !== undefined) e.textContent = texto;
    return e;
}

function mostrarToast(msg, error = false) {
    toast.textContent = msg;
    toast.className = 'toast show' + (error ? ' error' : '');
    setTimeout(() => { toast.className = 'toast'; }, 3000);
}

function tonoDe(texto) {
    let h = 0;
    for (const c of texto) h = (h * 31 + c.charCodeAt(0)) % 360;
    return h;
}

function slug(texto) {
    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
}

const rutaPortada = t => `img/${PORTADAS[t] ?? slug(t) + '.jpg'}`;

function cargarCarrito() {
    try { return JSON.parse(localStorage.getItem('carrito')) || {}; }
    catch { return {}; }
}
const guardarCarrito = () => localStorage.setItem('carrito', JSON.stringify(carrito));
const porId = id => albumes.find(a => a.id === Number(id));

function totalCarrito() {
    return Object.entries(carrito).reduce((s, [id, q]) => {
        const a = porId(id);
        return s + (a ? a.precio * q : 0);
    }, 0);
}

function agregar(a) {
    const actual = carrito[a.id] || 0;
    if (actual >= a.stock) return mostrarToast('No hay más stock disponible', true);
    carrito[a.id] = actual + 1;
    guardarCarrito();
    renderCarrito();
    mostrarToast(`"${a.titulo}" agregado al carrito`);
}

function cambiar(id, delta) {
    const a = porId(id);
    const nueva = (carrito[id] || 0) + delta;
    if (nueva <= 0) delete carrito[id];
    else if (a && nueva <= a.stock) carrito[id] = nueva;
    else return mostrarToast('No hay más stock disponible', true);
    guardarCarrito();
    renderCarrito();
}

function tarjeta(a) {
    const card = el('article', 'card');

    const cover = el('div', 'cover', a.titulo.charAt(0).toUpperCase());
    const h = tonoDe(a.titulo);
    cover.style.background = `linear-gradient(135deg, hsl(${h},70%,45%), hsl(${(h + 60) % 360},70%,22%))`;

    const img = el('img', 'cover-img');
    img.src = rutaPortada(a.titulo);
    img.alt = `Portada de ${a.titulo}`;
    img.loading = 'lazy';
    img.addEventListener('error', () => img.remove());
    cover.append(img);
    if (a.stock > 0 && a.stock <= 3) cover.append(el('span', 'badge', '¡Últimas unidades!'));

    const info = el('div', 'info');
    const meta = el('div', 'meta');
    meta.append(
        el('span', 'precio', clp(a.precio)),
        el('span', '', a.stock > 0 ? `Stock: ${a.stock}` : 'Agotado')
    );

    const boton = el('button', '', a.stock > 0 ? 'Agregar al carrito' : 'Sin stock');
    boton.disabled = a.stock <= 0;
    boton.addEventListener('click', () => agregar(a));

    info.append(
        el('h3', '', a.titulo),
        el('p', 'artista', `${a.artista} · ${a.anio}`),
        el('span', 'genero', a.genero || 'Sin género'),
        meta,
        boton
    );
    card.append(cover, info);
    return card;
}

function renderChips() {
    const generos = ['Todos', ...new Set(albumes.map(a => a.genero).filter(Boolean))];
    chipsEl.replaceChildren(...generos.map(g => {
        const b = el('button', 'chip' + (g === genero ? ' activo' : ''), g);
        b.type = 'button';
        b.addEventListener('click', () => { genero = g; renderChips(); render(); });
        return b;
    }));
}

function ordenar(lista) {
    const [campo, dir] = ordenEl.value.split('-');
    const f = {
        titulo: a => a.titulo.toLowerCase(),
        precio: a => a.precio,
        anio: a => a.anio
    }[campo];
    const sentido = dir === 'desc' ? -1 : 1;
    return [...lista].sort((x, y) => (f(x) > f(y) ? 1 : f(x) < f(y) ? -1 : 0) * sentido);
}

function render() {
    const q = buscador.value.trim().toLowerCase();
    const filtrados = albumes.filter(a =>
        (genero === 'Todos' || a.genero === genero) &&
        [a.titulo, a.artista, a.genero].some(v => (v || '').toLowerCase().includes(q)));
    grid.replaceChildren(...ordenar(filtrados).map(tarjeta));
    vacio.hidden = filtrados.length > 0;
}

function renderCarrito() {
    const ids = Object.keys(carrito).filter(id => porId(id));
    $('cart-items').replaceChildren(...ids.map(id => {
        const a = porId(id);
        const li = el('li', 'cart-item');
        const txt = el('div', 'cart-txt');
        txt.append(el('strong', '', a.titulo), el('small', '', clp(a.precio)));

        const qty = el('div', 'qty');
        const menos = el('button', 'icon-btn', '−');
        const mas = el('button', 'icon-btn', '+');
        menos.type = mas.type = 'button';
        menos.addEventListener('click', () => cambiar(id, -1));
        mas.addEventListener('click', () => cambiar(id, 1));
        qty.append(menos, el('span', '', String(carrito[id])), mas);

        li.append(txt, qty);
        return li;
    }));
    const unidades = ids.reduce((s, id) => s + carrito[id], 0);
    $('cart-count').textContent = unidades;
    $('cart-vacio').hidden = ids.length > 0;
    $('cart-total').textContent = clp(totalCarrito());
    $('ir-pagar').disabled = ids.length === 0;
}

function abrirCarrito(abrir) {
    drawer.classList.toggle('abierto', abrir);
    drawer.setAttribute('aria-hidden', String(!abrir));
    overlay.hidden = !abrir;
}

function limpiarComprobante() {
    if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
    preview.removeAttribute('src');
    preview.hidden = true;
    comprobante.value = '';
}

function limpiarEstadoValidacion() {
    validacionEstado.textContent = '';
    validacionEstado.className = 'validation-status';
    validacionEstado.hidden = true;
    validacionCarga.hidden = true;
}

function actualizarMetodo() {
    const esTransfer = metodoEl.value === 'transferencia';
    bloqueTransfer.hidden = !esTransfer;
    comprobante.required = esTransfer;
    limpiarEstadoValidacion();
    if (!esTransfer) limpiarComprobante();
}

async function cargar() {
    try {
        const r = await fetch(API);
        if (!r.ok) throw new Error();
        albumes = await r.json();
        for (const id of Object.keys(carrito)) if (!porId(id)) delete carrito[id];
        guardarCarrito();
        renderChips();
        render();
        renderCarrito();
    } catch {
        mostrarToast('No se pudo conectar con el servidor', true);
    }
}

async function pagar(ev) {
    ev.preventDefault();
    const esTransfer = metodoEl.value === 'transferencia';
    if (esTransfer && !comprobante.files[0]) {
        return mostrarToast('Sube el comprobante de transferencia', true);
    }
    const boton = $('confirmar-pago');
    const cancelar = $('cancelar-pago');
    const inicioValidacion = Date.now();
    boton.disabled = true;
    cancelar.disabled = true;
    metodoEl.disabled = true;
    comprobante.disabled = true;
    const comprados = [];
    if (esTransfer) {
        validacionEstado.textContent = 'Estamos validando tu comprobante. Este proceso puede tardar unos minutos.';
        validacionEstado.className = 'validation-status';
        validacionEstado.hidden = false;
        validacionCarga.hidden = false;
    }
    try {
        for (const [id, cantidad] of Object.entries(carrito)) {
            const r = await fetch(`${API}/${id}/comprar?cantidad=${cantidad}`, { method: 'POST' });
            if (!r.ok) throw new Error(await r.text());
            comprados.push(id);
        }
        if (esTransfer) {
            const tiempoRestante = Math.max(0, TIEMPO_VALIDACION_MS - (Date.now() - inicioValidacion));
            await new Promise(resolve => setTimeout(resolve, tiempoRestante));
        }
        const pedido = 'VS-' + Date.now().toString(36).toUpperCase();
        const total = totalCarrito();
        carrito = {};
        guardarCarrito();
        $('pago').close();
        abrirCarrito(false);
        $('exito-titulo').textContent = esTransfer ? '¡Pedido listo para retirar! 🎶' : '¡Compra realizada! 🎶';
        $('exito-texto').textContent = esTransfer
            ? `Pedido ${pedido} por ${clp(total)}. La validación simulada terminó: ya puedes venir a retirarlo a la tienda.`
            : `Pedido ${pedido} por ${clp(total)}. Pagas al retirar tu compra en tienda.`;
        $('exito').showModal();
        $('form-pago').reset();
        limpiarComprobante();
        actualizarMetodo();
    } catch (e) {
        comprados.forEach(id => delete carrito[id]);
        guardarCarrito();
        if (esTransfer) {
            validacionCarga.hidden = true;
            validacionEstado.className = 'validation-status error';
            validacionEstado.textContent = e.message || 'No se pudo completar la compra. Inténtalo nuevamente.';
        }
        mostrarToast(e.message || 'No se pudo completar la compra', true);
    } finally {
        boton.disabled = false;
        cancelar.disabled = false;
        metodoEl.disabled = false;
        comprobante.disabled = false;
        await cargar();
    }
}

buscador.addEventListener('input', render);
ordenEl.addEventListener('change', render);
$('btn-carrito').addEventListener('click', () => abrirCarrito(true));
$('cerrar-carrito').addEventListener('click', () => abrirCarrito(false));
overlay.addEventListener('click', () => abrirCarrito(false));
$('ir-pagar').addEventListener('click', () => {
    const total = clp(totalCarrito());
    $('pago-total').textContent = total;
    $('monto-transferencia').textContent = total;
    actualizarMetodo();
    $('pago').showModal();
});
$('cancelar-pago').addEventListener('click', () => {
    limpiarComprobante();
    limpiarEstadoValidacion();
    $('pago').close();
});
$('cerrar-exito').addEventListener('click', () => $('exito').close());
$('form-pago').addEventListener('submit', pagar);
metodoEl.addEventListener('change', actualizarMetodo);
comprobante.addEventListener('change', () => {
    limpiarEstadoValidacion();
    const f = comprobante.files[0];
    if (!f) {
        limpiarComprobante();
        return;
    }
    if (!TIPOS_OK.includes(f.type) || f.size > MAX_MB * 1024 * 1024) {
        limpiarComprobante();
        return mostrarToast(`Sube una imagen PNG, JPG o WebP de hasta ${MAX_MB} MB`, true);
    }
    if (preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src);
    preview.src = URL.createObjectURL(f);
    preview.hidden = false;
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') abrirCarrito(false); });

void cargar();