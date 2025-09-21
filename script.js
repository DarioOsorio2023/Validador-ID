const dataInput = document.getElementById('dataInput');
const processBtn = document.getElementById('processBtn');
const clearBtn = document.getElementById('clearBtn');
const toggleOrdenBtn = document.getElementById('toggleOrdenBtn');
const outputEl = document.getElementById('output');
const selectedList = document.getElementById('selectedList');
const countEl = document.getElementById('count');
const copyBtn = document.getElementById('copyBtn');
const engineersInput = document.getElementById('engineersInput');

let ordenDesc = localStorage.getItem('ordenDesc') === null ? true : localStorage.getItem('ordenDesc') === 'true';
let seleccionados = [];
let engineerIndex = 0;

function actualizarBotonOrden(){
  toggleOrdenBtn.textContent = ordenDesc ? 'Orden: Descendente ⬇️' : 'Orden: Ascendente ⬆️';
}

function parseExcelText(text){
  const lines = text.trim().split(/\n|\r/).filter(l => l.trim() !== '');
  return lines.map(line => {
    const parts = line.split(/\t|,/).map(p => p.trim());
    return { tik: parts[0] || '', id: parts[1] || '', fecha: parts[2] || '', raw: line };
  });
}

function parseFecha(f){
  if (!f) return 0;
  const ts = Date.parse(f);
  return isNaN(ts) ? 0 : ts;
}

function agruparYOrdenar(registros){
  const agrupado = {};
  registros.forEach(r => {
    const id = (r.id || '').toString();
    if (!agrupado[id]) agrupado[id] = [];
    agrupado[id].push(r);
  });
  Object.keys(agrupado).forEach(id => {
    agrupado[id].sort((a,b) => ordenDesc ? parseFecha(b.fecha) - parseFecha(a.fecha) : parseFecha(a.fecha) - parseFecha(b.fecha));
  });
  return agrupado;
}

function renderSalida(agrupado){
  const keys = Object.keys(agrupado).sort();
  if (keys.length === 0){
    outputEl.innerHTML = '<div class="muted">Sin registros.</div>';
    return;
  }
  outputEl.innerHTML = keys.map(id => {
    return `<div class="group" data-id="${id}"><h3>ID: ${id}</h3><div class="dropzone">${agruparYMarcar(agrupado[id])}</div></div>`;
  }).join('');

  activarClickMover();
}

function agruparYMarcar(lista){
  return lista.map((item, idx) => {
    const clase = idx === 0 ? 'tik-item destacado' : 'tik-item';
    return `<div class="${clase}" data-tik="${item.tik}" data-id="${item.id}" data-fecha="${item.fecha}" data-raw="${item.raw}">${item.tik} | ${item.id} | ${item.fecha}</div>`;
  }).join('');
}

function obtenerIngenieros(){
  return engineersInput.value
    .trim()
    .split(/\n/)
    .filter(x => x.trim() !== '')
    .map(line => {
      const [name, condicion] = line.split('|').map(p => p.trim());
      const user = name.startsWith('@') ? name : '@' + name;
      return { nombre: user, etiqueta: condicion || null };
    });
}

function extraerEtiquetaTik(texto){
  if (/ca[ií]da total/i.test(texto)) return "Caída total";
  if (/degradaci/i.test(texto)) return "Degradaciones";
  if (/sin servicio afectado/i.test(texto)) return "Sin servicio afectado";
  return null;
}

function asignarIngeniero(tikTexto){
  const engineers = obtenerIngenieros();
  if (engineers.length === 0) return "";

  const etiquetaTik = extraerEtiquetaTik(tikTexto);

  if (etiquetaTik){
    const match = engineers.find(e => e.etiqueta && e.etiqueta.toLowerCase() === etiquetaTik.toLowerCase());
    if (match) return `${match.nombre} (${match.etiqueta})`;
  }

  const libres = engineers.filter(e => !e.etiqueta);
  if (libres.length > 0){
    const eng = libres[engineerIndex % libres.length];
    engineerIndex++;
    return eng.nombre;
  }

  const eng = engineers[engineerIndex % engineers.length];
  engineerIndex++;
  return eng.etiqueta ? `${eng.nombre} (${eng.etiqueta})` : eng.nombre;
}

function activarClickMover(){
  const items = document.querySelectorAll('.tik-item');

  items.forEach(item => {
    item.onclick = () => {
      const tik = item.dataset.tik;
      const id = item.dataset.id;
      const comboBase = `${tik} | ${id}`;
      const existente = seleccionados.find(x => x.base === comboBase);

      if (existente){
        seleccionados = seleccionados.filter(x => x.base !== comboBase);
        const group = document.querySelector(`.group[data-id="${id}"] .dropzone`);
        if (group){
          group.appendChild(item);
          item.classList.remove('seleccionado');
        }
      } else {
        const eng = asignarIngeniero(item.dataset.raw);
        seleccionados.push({ base: comboBase, text: eng ? comboBase + " " + eng : comboBase, auto: false });
        item.classList.add('seleccionado');
      }

      actualizarSeleccionados();
    };
  });

  document.querySelectorAll('.tik-item.destacado').forEach(item => {
    const tik = item.dataset.tik;
    const id = item.dataset.id;
    const comboBase = `${tik} | ${id}`;
    if (!seleccionados.find(x => x.base === comboBase)) {
      const eng = asignarIngeniero(item.dataset.raw);
      seleccionados.push({ base: comboBase, text: eng ? comboBase + " " + eng : comboBase, auto: true });
      item.classList.add('seleccionado');
    }
  });
  actualizarSeleccionados();
}

function actualizarSeleccionados(){
  selectedList.innerHTML = seleccionados.map(item => {
    if (item.auto) {
      return `<span style="color:#2ecc71; font-weight:600;">${item.text}</span>`;
    } else {
      return `<span style="color:#3498db; font-weight:600;">${item.text}</span>`;
    }
  }).join("\n");
  countEl.textContent = seleccionados.length;
}

copyBtn.addEventListener('click', () => {
  if (seleccionados.length > 0){
    const texto = seleccionados
      .map(x => x.text.replace(/\s*\([^)]*\)/g, "")) // quitar etiquetas
      .join("\n");
    navigator.clipboard.writeText(texto);
    alert("Seleccionados copiados al portapapeles ✅ (sin etiquetas)");
  } else {
    alert("No hay TIK seleccionados");
  }
});

processBtn.addEventListener('click', () => {
  const registros = parseExcelText(dataInput.value);
  const agrupado = agruparYOrdenar(registros);
  seleccionados = [];
  engineerIndex = 0; 
  renderSalida(agrupado);
});

clearBtn.addEventListener('click', () => {
  dataInput.value = '';
  outputEl.innerHTML = '';
  seleccionados = [];
  actualizarSeleccionados();
});

toggleOrdenBtn.addEventListener('click', () => {
  ordenDesc = !ordenDesc;
  localStorage.setItem('ordenDesc', ordenDesc);
  actualizarBotonOrden();
  if (dataInput.value.trim() !== '') {
    const registros = parseExcelText(dataInput.value);
    const agrupado = agruparYOrdenar(registros);
    seleccionados = [];
    engineerIndex = 0;
    renderSalida(agrupado);
  }
});

actualizarBotonOrden();