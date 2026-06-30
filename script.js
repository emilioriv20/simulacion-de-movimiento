const canvas = document.getElementById('simCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    generarEstrellas();
}

// --- GENERADOR DE ESTRELLAS DE FONDO ---
let estrellas = [];
function generarEstrellas() {
    estrellas = [];
    const numeroEstrellas = 150;
    for (let i = 0; i < numeroEstrellas; i++) {
        estrellas.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            radio: Math.random() * 1.5,
            brillo: Math.random(),
            velocidadBrillo: 0.01 + Math.random() * 0.02
        });
    }
}

// --- CONSTANTES FÍSICAS REALES (Documentos de Word) ---
const G = 6.674e-11; // Constante de Gravitación universal [cite: 55, 76]
const mSol = 1.989e30; // Masa del Sol [cite: 91]
const dt = 86400 * 2; // Paso de tiempo: 2 días por cuadro para agilizar la simulación

// --- DEFINICIÓN DE LOS 8 PLANETAS EN ORDEN REAL CON CONTROL DE ANILLOS ---
let planetas = [];

function inicializarPlanetas() {
    planetas = [
        { index: 0, id: 'mercurio', nombre: "Mercurio", m: 3.285e23,  x: 57.9e9,   y: 0, vx: 0, vy: 47400, historial: [], color: '#9ca3af', radioPx: 3,   rOriginal: 57.9e9 },
        { index: 1, id: 'venus',    nombre: "Venus",    m: 4.867e24,  x: 108.2e9,  y: 0, vx: 0, vy: 35000, historial: [], color: '#fef08a', radioPx: 4.5, rOriginal: 108.2e9 },
        { index: 2, id: 'tierra',   nombre: "Tierra",   m: 5.972e24,  x: 150.0e9,  y: 0, vx: 0, vy: 29780, historial: [], color: '#3b82f6', radioPx: 5,   rOriginal: 150.0e9 },
        { index: 3, id: 'marte',    nombre: "Marte",    m: 6.390e23,  x: 227.9e9,  y: 0, vx: 0, vy: 24077, historial: [], color: '#ef4444', radioPx: 4,   rOriginal: 227.9e9 },
        { index: 4, id: 'jupiter',  nombre: "Júpiter",  m: 1.898e27,  x: 778.5e9,  y: 0, vx: 0, vy: 13070, historial: [], color: '#f97316', radioPx: 9,   rOriginal: 778.5e9 },
        { index: 5, id: 'saturno',  nombre: "Saturno",  m: 5.683e26,  x: 1434.0e9, y: 0, vx: 0, vy: 9680,  historial: [], color: '#fde047', radioPx: 7.5, rOriginal: 1434.0e9 },
        { index: 6, id: 'urano',    nombre: "Urano",    m: 8.681e25,  x: 2871.0e9, y: 0, vx: 0, vy: 6800,  historial: [], color: '#22d3ee', radioPx: 6,   rOriginal: 2871.0e9 },
        { index: 7, id: 'neptuno',  nombre: "Neptuno",  m: 1.024e26,  x: 4495.0e9, y: 0, vx: 0, vy: 5430,  historial: [], color: '#6366f1', radioPx: 6,   rOriginal: 4495.0e9 }
    ];
}

let pasos = 0;
let estaCorriendo = true;

// --- CÁLCULO VECTORIAL DE INTERVENCIONES GRAVITATORIAS MUTUAS ---
function calcularFuerzaMutua(p1, p2) {
    let dx = p2.x - p1.x;
    let dy = p2.y - p1.y;
    let r = Math.sqrt(dx * dx + dy * dy);
    if (r === 0) return { fx: 0, fy: 0 };

    let fMag = (G * p1.m * p2.m) / (r * r); // F = G * (m1 * m2) / r² [cite: 54, 75]
    return { fx: fMag * (dx / r), fy: fMag * (dy / r) };
}

// --- INTERFAZ DE CONTROL ---
document.getElementById('btn-pause').addEventListener('click', () => {
    estaCorriendo = !estaCorriendo;
    document.getElementById('btn-pause').innerText = estaCorriendo ? 'Pausar' : 'Reanudar';
});

document.getElementById('btn-reset').addEventListener('click', () => {
    inicializarPlanetas();
    pasos = 0;
});

// --- FUNCIÓN DE RENDERIZADO ANTIGLITCH (SEPARACIÓN ABSOLUTA DEL SOL) ---
function mapearPosicionPx(xMetros, yMetros, index, rOriginal) {
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    
    let rReal = Math.sqrt(xMetros * xMetros + yMetros * yMetros);
    if (rReal === 0) return { x: cx, y: cy };
    
    // El Sol visual mide 14px. Empezamos el primer planeta a 35px del centro.
    // Cada planeta subsiguiente se separa limpiamente por 25 píxeles adicionales.
    let rVisualBase = 35 + index * 25; 
    
    // Mantiene la física intacta: si el planeta se aleja realmente de su órbita, el radio en píxeles crece proporcionalmente
    let rPx = rVisualBase * (rReal / rOriginal);
    
    return {
        x: cx + (xMetros / rReal) * rPx,
        y: cy + (yMetros / rReal) * rPx
    };
}

// --- PERTURBACIÓN LEVE POR INTERACCIÓN ---
canvas.addEventListener('click', (evento) => {
    const rect = canvas.getBoundingClientRect();
    const clicX = evento.clientX - rect.left;
    const clicY = evento.clientY - rect.top;

    let planetaMasCercano = null;
    let distanciaMinimaPx = Infinity;

    planetas.forEach(p => {
        let posPx = mapearPosicionPx(p.x, p.y, p.index, p.rOriginal);
        let distPx = Math.sqrt(Math.pow(clicX - posPx.x, 2) + Math.pow(clicY - posPx.y, 2));
        if (distPx < distanciaMinimaPx) {
            distanciaMinimaPx = distPx;
            planetaMasCercano = p;
        }
    });

    // Clic de precisión sobre el planeta para alterar su vector velocidad de manera estable
    if (planetaMasCercano && distanciaMinimaPx < 25) { 
        let posPx = mapearPosicionPx(planetaMasCercano.x, planetaMasCercano.y, planetaMasCercano.index, planetaMasCercano.rOriginal);
        let dx = clicX - posPx.x;
        let dy = clicY - posPx.y;
        let dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist > 0) {
            planetaMasCercano.vx += (dx / dist) * 2000;
            planetaMasCercano.vy += (dy / dist) * 2000;
            console.log(`Órbita de ${planetaMasCercano.nombre} modificada externamente.`);
        }
    }
});

// --- BUCLE PRINCIPAL DE FÍSICA ---
function loop() {
    if (estaCorriendo) {
        let fuerzasX = new Map();
        let fuerzasY = new Map();
        planetas.forEach(p => { fuerzasX.set(p, 0); fuerzasY.set(p, 0); });

        // 1. Atracción dominante del Sol sobre cada uno de los cuerpos celestes [cite: 84]
        planetas.forEach(p => {
            let fSol = calcularFuerzaMutua(p, { x: 0, y: 0, m: mSol });
            fuerzasX.set(p, fuerzasX.get(p) + fSol.fx);
            fuerzasY.set(p, fuerzasY.get(p) + fSol.fy);
        });

        // 2. Fuerzas mutuas cruzadas secundarias entre todos los planetas
        for (let i = 0; i < planetas.length; i++) {
            for (let j = i + 1; j < planetas.length; j++) {
                let fMutua = calcularFuerzaMutua(planetas[i], planetas[j]);
                fuerzasX.set(planetas[i], fuerzasX.get(planetas[i]) + fMutua.fx);
                fuerzasY.set(planetas[i], fuerzasY.get(planetas[i]) + fMutua.fy);
                fuerzasX.set(planetas[j], fuerzasX.get(planetas[j]) - fMutua.fx);
                fuerzasY.set(planetas[j], fuerzasY.get(planetas[j]) - fMutua.fy);
            }
        }

        // 3. Integración cinemática (Algoritmo de Euler del Word) [cite: 31, 43, 66, 69, 81, 82]
        planetas.forEach(p => {
            let fx = fuerzasX.get(p);
            let fy = fuerzasY.get(p);
            
            p.vx += (fx / p.m) * dt; // vf = v0 + a*dt [cite: 66, 81]
            p.vy += (fy / p.m) * dt;
            p.x += p.vx * dt;       // rf = r0 + v*dt [cite: 69, 82]
            p.y += p.vy * dt;

            if (pasos % 3 === 0) {
                p.historial.push({ x: p.x, y: p.y });
                if (p.historial.length > 100) p.historial.shift(); 
            }
        });

        pasos++;

        // --- ACTUALIZACIÓN DE INTERFAZ EN VIVO ---
        planetas.forEach(p => {
            let fMag = Math.sqrt(Math.pow(fuerzasX.get(p), 2) + Math.pow(fuerzasY.get(p), 2));
            let vMag = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
            
            document.getElementById(`val-f-${p.id}`).innerText = fMag.toExponential(2) + " N";
            document.getElementById(`val-v-${p.id}`).innerText = vMag.toFixed(0) + " m/s";
        });
        document.getElementById('val-days').innerText = Math.floor((pasos * dt) / 86400) + " días";
    }

    // --- RENDERIZADO GRÁFICO (Canvas) ---
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    // A. Dibujar estrellas
    estrellas.forEach(est => {
        est.brillo += est.velocidadBrillo;
        if (est.brillo > 1 || est.brillo < 0.2) est.velocidadBrillo *= -1;
        ctx.beginPath();
        ctx.arc(est.x, est.y, est.radio, 0, 2 * Math.PI);
        ctx.fillStyle = `rgba(255, 255, 255, ${est.brillo})`;
        ctx.fill();
    });

    // B. Dibujar órbitas concéntricas perfectas y ordenadas
    planetas.forEach(p => {
        ctx.beginPath();
        ctx.strokeStyle = p.color + "26"; 
        ctx.lineWidth = 1.0;
        for (let i = 0; i < p.historial.length; i++) {
            let posPx = mapearPosicionPx(p.historial[i].x, p.historial[i].y, p.index, p.rOriginal);
            if (i === 0) ctx.moveTo(posPx.x, posPx.y);
            else ctx.lineTo(posPx.x, posPx.y);
        }
        ctx.stroke();
    });

    // C. El Sol central (Ningún planeta se meterá aquí)
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, 2 * Math.PI);
    ctx.fillStyle = '#eab308';
    ctx.shadowBlur = 22;
    ctx.shadowColor = '#eab308';
    ctx.fill();
    ctx.shadowBlur = 0; 

    // D. Dibujar los 8 planetas ordenados en sus órbitas limpias
    planetas.forEach(p => {
        let posPx = mapearPosicionPx(p.x, p.y, p.index, p.rOriginal);
        ctx.beginPath();
        ctx.arc(posPx.x, posPx.y, p.radioPx, 0, 2 * Math.PI);
        ctx.fillStyle = p.color;
        ctx.fill();
    });

    requestAnimationFrame(loop);
}

// --- ARRANQUE ---
inicializarPlanetas();
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
loop();