/* =====================================================================
   HORROR WAY · Motor de novela visual
   ---------------------------------------------------------------------
   Este archivo lo comparten todas las páginas. Cada escena (.html) solo
   describe su fondo, su música, sus zonas y su guion con HW.escena({...}).

   Lo que hace el motor:
     · Guarda la partida (inventario, hojas, decisiones, ritmo cardíaco).
     · Caja de diálogo con efecto máquina de escribir y decisiones.
     · Mochila con objetos y diario de hojas encontradas.
     · Ritmo cardíaco: Verde (calma), Amarillo (nervioso), Rojo (pánico).
     · Efectos: temblor, portazo, sombras, linterna, amanecer...
     · Música y sonidos (si falta un mp3, genera uno sintético).
     · Zonas clicables pegadas a la imagen en cualquier pantalla.
     · Modo editor: añade ?editor a la URL para mover las zonas.
   ===================================================================== */
(function () {
    'use strict';

    const D = window.HW_DATOS;
    if (!D) { console.error('Falta js/datos.js: inclúyelo antes de js/motor.js'); return; }

    const CLAVE_PARTIDA = 'horrorWay_partida';
    const CLAVE_FINALES = 'horrorWay_finales';
    const CLAVE_AJUSTES = 'horrorWay_ajustes';
    const CLAVE_VUELTAS = 'horrorWay_vueltas';   // partidas terminadas (con cualquier final)
    const CLAVE_LEIDO = 'horrorWay_leido';       // frases ya leídas en alguna partida
    const VERSION = 2;
    const PORTADA = 'HorrorWay.html';
    const MODO_EDITOR = new URLSearchParams(location.search).has('editor');

    /* =================================================================
       UTILIDADES
       ================================================================= */
    const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
    const nunca = () => new Promise(() => {});
    const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
    const $ = (sel) => document.querySelector(sel);

    function crear(tag, clase, padre, html) {
        const el = document.createElement(tag);
        if (clase) el.className = clase;
        if (html != null) el.innerHTML = html;
        if (padre) padre.appendChild(el);
        return el;
    }

    function listo(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once: true });
        else fn();
    }

    function animar(el, frames, opciones) {
        if (!el.animate) return Promise.resolve();
        const a = el.animate(frames, Object.assign({ fill: 'forwards' }, opciones));
        return a.finished.catch(() => {});
    }

    /* =================================================================
       GUARDADO (localStorage, con copia en window.name por si falla)
       ================================================================= */
    // La partida se guarda en el navegador de cada jugador (localStorage).
    // Solo si el navegador no lo permite (algunos, al abrir el archivo con
    // doble clic) se usa window.name, que dura mientras la pestaña esté abierta.
    const HAY_LOCALSTORAGE = (() => {
        try { localStorage.setItem('__hw', '1'); localStorage.removeItem('__hw'); return true; } catch (e) { return false; }
    })();
    const almacen = {
        _nombre() { try { return JSON.parse(window.name || '{}') || {}; } catch (e) { return {}; } },
        leer(clave) {
            if (HAY_LOCALSTORAGE) {
                try { const v = localStorage.getItem(clave); return v != null ? JSON.parse(v) : null; } catch (e) { return null; }
            }
            const n = this._nombre();
            return n[clave] !== undefined ? n[clave] : null;
        },
        escribir(clave, valor) {
            if (HAY_LOCALSTORAGE) { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) { /* lleno */ } return; }
            try { const n = this._nombre(); n[clave] = valor; window.name = JSON.stringify(n); } catch (e) { /* nada */ }
        },
        borrar(clave) {
            if (HAY_LOCALSTORAGE) { try { localStorage.removeItem(clave); } catch (e) { /* nada */ } }
            try { const n = this._nombre(); delete n[clave]; window.name = Object.keys(n).length ? JSON.stringify(n) : ''; } catch (e) { /* nada */ }
        }
    };
    // Si quedaba una copia vieja en window.name y ya hay localStorage, se limpia
    if (HAY_LOCALSTORAGE && /horrorWay_/.test(window.name || '')) { try { window.name = ''; } catch (e) { /* nada */ } }

    // Una partida cuenta como "empezada" cuando el jugador ya ha estado en alguna sala
    function partidaEmpezada(p) { return !!(p && p.visitas && Object.keys(p.visitas).length > 0); }

    /* ---------- Segunda partida ----------
       La casa "recuerda" las partidas anteriores. Cada partida guarda:
         vuelta          cuántas partidas había terminado el jugador antes (0 = la primera)
         finalesPrevios  qué finales había visto antes de empezar esta
         semilla         un número al azar: decide qué cambia en esta partida
                         (siempre lo mismo dentro de la misma partida, aunque se recargue) */
    function partidasTerminadas() { return Math.max(almacen.leer(CLAVE_VUELTAS) || 0, finalesConseguidos().length); }
    // Cada partida sigue un recorrido distinto:
    //   A = la primera · B = la segunda (más miedo) · C = la tercera (todavía más)
    //   A partir de la cuarta se alternan B y C.
    function rutaPara(vuelta) { return vuelta <= 0 ? 'A' : vuelta === 1 ? 'B' : vuelta === 2 ? 'C' : (vuelta % 2 ? 'B' : 'C'); }
    function semillaNueva() { return 1 + Math.floor(Math.random() * 2147483000); }

    function partidaNueva() {
        return {
            version: VERSION,
            pagina: 'cabana-interior.html',
            inventario: ['linterna'],
            notas: [],
            flags: {},
            visitas: {},
            examinado: {},
            corazon: 75,
            corazonBase: 75,
            vuelta: partidasTerminadas(),
            ruta: rutaPara(partidasTerminadas()),
            finalesPrevios: finalesConseguidos().slice(),
            semilla: semillaNueva()
        };
    }

    // Un número entre 0 y 1 que depende de la semilla de la partida y de un nombre
    function azar(nombre) {
        let h = ((partida && partida.semilla) || 1) >>> 0;
        for (let i = 0; i < nombre.length; i++) h = Math.imul(h ^ nombre.charCodeAt(i), 2654435761) >>> 0;
        h ^= h >>> 16; h = Math.imul(h, 2246822507) >>> 0;
        h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0;
        h ^= h >>> 16;
        return (h >>> 0) / 4294967296;
    }

    // Huella corta de una frase, para recordar si ya se leyó sin guardar el texto entero
    function huella(texto) {
        let h = 5381;
        for (let i = 0; i < texto.length; i++) h = (Math.imul(h, 33) ^ texto.charCodeAt(i)) >>> 0;
        return h.toString(36);
    }
    const Leidos = {
        lista: null,
        cargar() { if (!this.lista) this.lista = new Set(almacen.leer(CLAVE_LEIDO) || []); return this.lista; },
        tiene(texto) { return this.cargar().has(huella(texto)); },
        marcar(texto) {
            const h = huella(texto); const l = this.cargar();
            if (!l.has(h)) { l.add(h); almacen.escribir(CLAVE_LEIDO, [...l]); }
        }
    };

    let escenaActual = null;
    let vistaActual = null;
    let ocupado = false;
    let finalMostrado = false;
    let ambiente = null;

    let partida = almacen.leer(CLAVE_PARTIDA);
    if (!partida || partida.version !== VERSION) partida = null;
    // Partidas guardadas antes de que existiera la segunda partida: cuentan como la primera
    if (partida && partida.vuelta === undefined) { partida.vuelta = 0; partida.finalesPrevios = []; partida.semilla = semillaNueva(); }
    // Partidas guardadas antes de que existieran las rutas: siguen por la de siempre
    if (partida && !partida.ruta) partida.ruta = 'A';
    const ES_TACTIL = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    // En móviles y tabletas el juego se pone a pantalla completa al tocar la pantalla
    const ajustes = Object.assign({ volumen: 0.8, marcadores: true, pantallaCompleta: ES_TACTIL }, almacen.leer(CLAVE_AJUSTES) || {});

    /* ---------- Pantalla completa ----------
       Cada sala es una página distinta y el navegador sale de la pantalla
       completa al cambiar de página, así que se vuelve a pedir con el primer
       toque de cada sala. Si el jugador sale a propósito (botón atrás, Esc),
       no se insiste hasta que la vuelva a activar en el menú.
       En iPhone no existe: allí hay que añadir el juego a la pantalla de inicio. */
    let cambiandoDePagina = false;
    window.addEventListener('pagehide', () => { cambiandoDePagina = true; });
    function pedirPantallaCompleta() {
        const raiz = document.documentElement;
        if (document.fullscreenElement || !raiz.requestFullscreen) return;
        raiz.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* el navegador no lo permite */ });
    }
    function intentarPantallaCompleta() {
        if (!ajustes.pantallaCompleta || document.fullscreenElement) return;
        if (window.innerWidth < window.innerHeight) return;   // en vertical no hace falta
        try { if (sessionStorage.getItem('hw_sin_pantalla_completa')) return; } catch (e) { /* nada */ }
        pedirPantallaCompleta();
    }
    document.addEventListener('pointerdown', intentarPantallaCompleta, true);
    document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && !cambiandoDePagina) {
            try { sessionStorage.setItem('hw_sin_pantalla_completa', '1'); } catch (e) { /* nada */ }
        }
    });

    // Para poder instalar el juego como aplicación (Añadir a pantalla de inicio)
    if (!document.querySelector('link[rel=manifest]')) {
        const m = document.createElement('link'); m.rel = 'manifest'; m.href = 'manifest.json';
        document.head.appendChild(m);
    }

    function guardar() { if (partida && !finalMostrado) almacen.escribir(CLAVE_PARTIDA, partida); }
    function finalesConseguidos() { return almacen.leer(CLAVE_FINALES) || []; }

    /* =================================================================
       SONIDO
       ================================================================= */
    const Sonido = (() => {
        let ctx = null;
        let master = null;
        const faltan = new Set();        // archivos que no existen
        let gesto = false;               // el jugador ya ha hecho clic
        const pendientes = [];           // cosas que esperan al primer clic

        function contexto() {
            if (!ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
                master = ctx.createGain();
                master.gain.value = ajustes.volumen;
                master.connect(ctx.destination);
            }
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            return ctx;
        }

        function desbloquear() {
            gesto = true;
            contexto();
            while (pendientes.length) { try { pendientes.shift()(); } catch (e) { console.warn(e); } }
        }
        ['pointerdown', 'keydown', 'touchstart'].forEach((ev) =>
            window.addEventListener(ev, desbloquear, { capture: true, passive: true }));

        function alPrimerGesto(fn) { if (gesto) fn(); else pendientes.push(fn); }

        function volumenGeneral(v) {
            ajustes.volumen = v;
            almacen.escribir(CLAVE_AJUSTES, ajustes);
            if (master) master.gain.value = v;
            Musica.ajustarVolumen();
        }

        /* ---------- Piezas para sintetizar ---------- */
        function bufferRuido(seg, tipo) {
            const c = ctx;
            const n = Math.max(1, Math.floor(c.sampleRate * seg));
            const buf = c.createBuffer(1, n, c.sampleRate);
            const d = buf.getChannelData(0);
            let ultimo = 0;
            for (let i = 0; i < n; i++) {
                const b = Math.random() * 2 - 1;
                if (tipo === 'marron') { ultimo = (ultimo + 0.02 * b) / 1.02; d[i] = ultimo * 3.5; } else d[i] = b;
            }
            return buf;
        }

        function ruido(seg, tipo) { const s = ctx.createBufferSource(); s.buffer = bufferRuido(seg, tipo); return s; }

        function filtro(tipo, frec, q) {
            const f = ctx.createBiquadFilter();
            f.type = tipo; f.frequency.value = frec; if (q) f.Q.value = q;
            return f;
        }

        function ganancia(v) { const g = ctx.createGain(); g.gain.value = v; return g; }

        function envolvente(g, t, ataque, pico, caida) {
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(Math.max(0.0002, pico), t + ataque);
            g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + caida);
        }

        function golpeSeco(salida, t, v, frec) {
            const s = ruido(0.5); const f = filtro('lowpass', frec || 900); const g = ganancia(0);
            g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
            s.connect(f).connect(g).connect(salida); s.start(t); s.stop(t + 0.5);
            const o = ctx.createOscillator(); o.type = 'sine';
            o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
            const go = ganancia(0); go.gain.setValueAtTime(v * 1.2, t); go.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
            o.connect(go).connect(salida); o.start(t); o.stop(t + 0.45);
        }

        function nota(salida, t, frec, v, dur) {
            [[1, 1], [2, 0.28], [3.01, 0.1], [4.2, 0.04]].forEach(([mult, amp]) => {
                const o = ctx.createOscillator(); o.type = 'sine';
                o.frequency.value = frec * mult;
                const g = ganancia(0);
                g.gain.setValueAtTime(0.0001, t);
                g.gain.exponentialRampToValueAtTime(v * amp, t + 0.006);
                g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (1.2 - mult * 0.12));
                o.connect(g).connect(salida); o.start(t); o.stop(t + dur * 1.3);
            });
        }

        const NOTA = { A3: 220, C4: 261.63, D4: 293.66, E4: 329.63, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33,
            E5: 659.25, F5: 698.46, 'G#5': 830.61, A5: 880, B5: 987.77, C6: 1046.5, D6: 1174.66 };

        // Nana original para la caja de música (La menor, compás de 3)
        const NANA = [
            ['E5', 1], ['A5', 1], ['C6', 1], ['B5', 1], ['A5', 1], ['E5', 1],
            ['F5', 1], ['A5', 1], ['D6', 1], ['C6', 1], ['B5', 2],
            ['E5', 1], ['G#5', 1], ['B5', 1], ['D6', 1], ['C6', 1], ['B5', 1],
            ['A5', 1], ['E5', 1], ['C5', 1], ['A4', 3]
        ];
        const BAJOS = ['A3', 'D4', 'E4', 'A3'];

        /* ---------- Sonidos sintéticos ---------- */
        const SINT = {
            temblor(salida, v) {
                const t = ctx.currentTime;
                const s = ruido(3.2, 'marron'); const f = filtro('lowpass', 140); const g = ganancia(0);
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.3 * v, t + 0.4);
                g.gain.setValueAtTime(1.3 * v, t + 1.7); g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
                s.connect(f).connect(g).connect(salida); s.start(t); s.stop(t + 3.2);
                const o = ctx.createOscillator(); o.frequency.value = 38;
                const lfo = ctx.createOscillator(); lfo.frequency.value = 7; const lg = ganancia(6);
                lfo.connect(lg).connect(o.frequency);
                const go = ganancia(0); envolvente(go, t, 0.5, 0.55 * v, 2.4);
                o.connect(go).connect(salida); o.start(t); lfo.start(t); o.stop(t + 3.1); lfo.stop(t + 3.1);
                for (let i = 0; i < 6; i++) golpeSeco(salida, t + 0.3 + Math.random() * 2, 0.12 * v, 2500);
            },
            portazo(salida, v) {
                const t = ctx.currentTime;
                golpeSeco(salida, t, 1.3 * v, 900);
                golpeSeco(salida, t + 0.17, 0.35 * v, 600);
                golpeSeco(salida, t + 0.42, 0.15 * v, 500);
                golpeSeco(salida, t + 0.75, 0.06 * v, 400);
            },
            golpe(salida, v) {
                const t = ctx.currentTime;
                [0, 0.15, 0.3, 0.52].forEach((d, i) => golpeSeco(salida, t + d, (i === 3 ? 0.4 : 0.7) * v, 650));
            },
            whoosh(salida, v) {
                const t = ctx.currentTime;
                const s = ruido(1.7); const f = filtro('bandpass', 250, 1.2); const g = ganancia(0);
                f.frequency.setValueAtTime(250, t); f.frequency.exponentialRampToValueAtTime(2800, t + 0.7);
                f.frequency.exponentialRampToValueAtTime(300, t + 1.5);
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.5 * v, t + 0.6);
                g.gain.exponentialRampToValueAtTime(0.0001, t + 1.55);
                s.connect(f).connect(g).connect(salida); s.start(t); s.stop(t + 1.7);
            },
            boom(salida, v) {
                const t = ctx.currentTime;
                const o = ctx.createOscillator(); o.type = 'sine';
                o.frequency.setValueAtTime(75, t); o.frequency.exponentialRampToValueAtTime(26, t + 1.6);
                const g = ganancia(0); envolvente(g, t, 0.02, 1.6 * v, 2.2);
                o.connect(g).connect(salida); o.start(t); o.stop(t + 2.4);
                const s = ruido(1); const f = filtro('lowpass', 220); const gs = ganancia(0); envolvente(gs, t, 0.01, 0.9 * v, 0.9);
                s.connect(f).connect(gs).connect(salida); s.start(t); s.stop(t + 1);
            },
            susurro(salida, v) {
                const t = ctx.currentTime;
                for (let i = 0; i < 9; i++) {
                    const ini = t + i * 0.2 + Math.random() * 0.08;
                    const dur = 0.1 + Math.random() * 0.16;
                    const s = ruido(dur + 0.1);
                    const f = filtro('bandpass', 1800 + Math.random() * 1800, 4);
                    const g = ganancia(0); envolvente(g, ini, 0.03, (0.5 + Math.random() * 0.6) * v, dur);
                    s.connect(f).connect(g).connect(salida); s.start(ini); s.stop(ini + dur + 0.1);
                }
            },
            llave(salida, v) {
                const t = ctx.currentTime;
                [0, 0.13, 0.36].forEach((d, i) => {
                    const s = ruido(0.05); const f = filtro('highpass', 2500); const g = ganancia(0);
                    envolvente(g, t + d, 0.002, (i === 2 ? 1 : 0.6) * v, 0.04);
                    s.connect(f).connect(g).connect(salida); s.start(t + d); s.stop(t + d + 0.06);
                    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 2200 + i * 300;
                    const go = ganancia(0); envolvente(go, t + d, 0.002, 0.18 * v, 0.15);
                    o.connect(go).connect(salida); o.start(t + d); o.stop(t + d + 0.2);
                });
                golpeSeco(salida, t + 0.4, 0.25 * v, 1200);
            },
            puerta(salida, v) {
                const t = ctx.currentTime;
                const o = ctx.createOscillator(); o.type = 'sawtooth';
                const pasos = 24; const curva = new Float32Array(pasos);
                for (let i = 0; i < pasos; i++) curva[i] = 70 + Math.random() * 60 + Math.sin(i / 3) * 20;
                o.frequency.setValueCurveAtTime(curva, t, 1.6);
                const f = filtro('bandpass', 750, 5); const g = ganancia(0);
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.25);
                g.gain.setValueAtTime(0.5 * v, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
                o.connect(f).connect(g).connect(salida); o.start(t); o.stop(t + 1.75);
            },
            objeto(salida, v) {
                const t = ctx.currentTime;
                [659.25, 987.77, 1318.5].forEach((fr, i) => nota(salida, t + i * 0.08, fr, 0.25 * v, 1.4));
            },
            papel(salida, v) {
                const t = ctx.currentTime;
                for (let i = 0; i < 7; i++) {
                    const ini = t + Math.random() * 0.45; const dur = 0.02 + Math.random() * 0.05;
                    const s = ruido(dur + 0.02); const f = filtro('highpass', 1800); const g = ganancia(0);
                    envolvente(g, ini, 0.003, (0.3 + Math.random() * 0.5) * v, dur);
                    s.connect(f).connect(g).connect(salida); s.start(ini); s.stop(ini + dur + 0.02);
                }
            },
            latido(salida, v) {
                const t = ctx.currentTime;
                [[0, 1], [0.19, 0.7]].forEach(([d, a]) => {
                    const o = ctx.createOscillator(); o.type = 'sine';
                    o.frequency.setValueAtTime(58, t + d); o.frequency.exponentialRampToValueAtTime(38, t + d + 0.12);
                    const g = ganancia(0); envolvente(g, t + d, 0.01, a * v, 0.14);
                    o.connect(g).connect(salida); o.start(t + d); o.stop(t + d + 0.2);
                });
            },

            zumbido(salida, v) {     // chisporroteo eléctrico cuando falla la luz
                const t = ctx.currentTime;
                for (let i = 0; i < 5; i++) {
                    const ini = t + i * 0.09 + Math.random() * 0.05;
                    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 100 + Math.random() * 20;
                    const f = filtro('bandpass', 900, 2); const g = ganancia(0); envolvente(g, ini, 0.005, 0.35 * v, 0.06);
                    o.connect(f).connect(g).connect(salida); o.start(ini); o.stop(ini + 0.12);
                    const s = ruido(0.06); const fs = filtro('highpass', 3000); const gs = ganancia(0); envolvente(gs, ini, 0.002, 0.4 * v, 0.03);
                    s.connect(fs).connect(gs).connect(salida); s.start(ini); s.stop(ini + 0.06);
                }
            },
            pasos(salida, v) {       // cuatro pasos lentos sobre madera
                const t = ctx.currentTime;
                for (let i = 0; i < 4; i++) {
                    const ini = t + i * 0.62 + Math.random() * 0.06;
                    golpeSeco(salida, ini, (0.35 + i * 0.12) * v, 380);
                    const s = ruido(0.3); const f = filtro('bandpass', 1400, 6); const g = ganancia(0); envolvente(g, ini + 0.03, 0.02, 0.08 * v, 0.2);
                    s.connect(f).connect(g).connect(salida); s.start(ini); s.stop(ini + 0.3);
                }
            },
            chillido(salida, v) {    // golpe de terror: cuerdas disonantes y un grito agudo
                const t = ctx.currentTime;
                [1046, 1108, 1174, 1568].forEach((fr, i) => {
                    const o = ctx.createOscillator(); o.type = 'sawtooth';
                    o.frequency.setValueAtTime(fr * 0.94, t); o.frequency.exponentialRampToValueAtTime(fr * 1.03, t + 0.5);
                    const vib = ctx.createOscillator(); vib.frequency.value = 7 + i; const vg = ganancia(fr * 0.012);
                    vib.connect(vg).connect(o.frequency);
                    const f = filtro('bandpass', fr * 1.5, 1.5);
                    const g = ganancia(0); envolvente(g, t, 0.02, 0.16 * v, 1.1);
                    o.connect(f).connect(g).connect(salida); o.start(t); vib.start(t); o.stop(t + 1.4); vib.stop(t + 1.4);
                });
                const s = ruido(0.6); const fs = filtro('highpass', 2000); const gs = ganancia(0); envolvente(gs, t, 0.005, 0.5 * v, 0.5);
                s.connect(fs).connect(gs).connect(salida); s.start(t); s.stop(t + 0.6);
            },

            /* ----- Sonidos en bucle: devuelven { parar(ms) } ----- */
            respiracion(salida, v) { // respiración agitada (si no hay audio/Respiracion.mp3)
                const g = ganancia(0); g.connect(salida);
                g.gain.linearRampToValueAtTime(v, ctx.currentTime + 1);
                let activo = true; let tSig = ctx.currentTime + 0.1;
                const soplo = (ini, dur, f0, f1, amp) => {
                    const s = ruido(dur + 0.05); const f = filtro('bandpass', f0, 1.3);
                    f.frequency.setValueAtTime(f0, ini); f.frequency.linearRampToValueAtTime(f1, ini + dur);
                    const ge = ganancia(0);
                    ge.gain.setValueAtTime(0.0001, ini);
                    ge.gain.exponentialRampToValueAtTime(amp, ini + dur * 0.35);
                    ge.gain.exponentialRampToValueAtTime(0.0001, ini + dur);
                    s.connect(f).connect(ge).connect(g); s.start(ini); s.stop(ini + dur + 0.05);
                };
                const prog = setInterval(() => {
                    if (!activo) return;
                    while (tSig < ctx.currentTime + 0.4) {
                        const r = 0.85 + Math.random() * 0.2;
                        soplo(tSig, 0.36 * r, 650, 1250, 0.9);            // inspirar
                        soplo(tSig + 0.4 * r, 0.52 * r, 900, 420, 1.1);   // espirar
                        tSig += 1.0 * r;
                    }
                }, 100);
                return {
                    parar(ms) {
                        activo = false; clearInterval(prog);
                        const t = ctx.currentTime;
                        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t);
                        g.gain.linearRampToValueAtTime(0, t + Math.max(0.01, (ms || 0) / 1000));
                        setTimeout(() => g.disconnect(), (ms || 0) + 1500);
                    },
                    volumen(nv, ms) {
                        const t = ctx.currentTime;
                        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t);
                        g.gain.linearRampToValueAtTime(nv, t + (ms || 300) / 1000);
                    }
                };
            },
            cajaMusica(salida, v, op) {
                const g = ganancia(1); g.connect(salida);
                const pulso = op && op.desafinada ? 0.5 : 0.4;
                let i = 0; let compas = 0; let tSig = ctx.currentTime + 0.05; let activo = true;
                const prog = setInterval(() => {
                    if (!activo) return;
                    while (tSig < ctx.currentTime + 0.3) {
                        const [n, beats] = NANA[i];
                        let fr = NOTA[n];
                        if (op && op.desafinada) fr *= Math.pow(2, (Math.random() * 60 - 30) / 1200);
                        nota(g, tSig, fr, 0.22 * v, 1.6);
                        if (i === 0 || i === 6 || i === 11 || i === 17) {
                            nota(g, tSig, NOTA[BAJOS[compas % BAJOS.length]], 0.12 * v, 2.2);
                            compas++;
                        }
                        tSig += beats * pulso * (op && op.desafinada ? 1 + Math.random() * 0.25 : 1);
                        i = (i + 1) % NANA.length;
                        if (i === 0) tSig += pulso * 2;
                    }
                }, 80);
                return {
                    parar(ms) {
                        activo = false; clearInterval(prog);
                        const t = ctx.currentTime;
                        g.gain.cancelScheduledValues(t);
                        g.gain.setValueAtTime(g.gain.value, t);
                        g.gain.linearRampToValueAtTime(0, t + Math.max(0.01, (ms || 0) / 1000));
                        setTimeout(() => g.disconnect(), (ms || 0) + 2500);
                    },
                    volumen(nv, ms) { g.gain.linearRampToValueAtTime(nv / v, ctx.currentTime + (ms || 300) / 1000); }
                };
            },
            drone(salida, v) {
                const g = ganancia(0); g.connect(salida);
                const t = ctx.currentTime;
                g.gain.linearRampToValueAtTime(0.25 * v, t + 3);
                const f = filtro('lowpass', 170, 2); f.connect(g);
                const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ganancia(70);
                lfo.connect(lg).connect(f.frequency); lfo.start();
                const osc = [55, 55.45, 82.6].map((fr) => {
                    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); return o;
                });
                const s = ctx.createBufferSource(); s.buffer = bufferRuido(4, 'marron'); s.loop = true;
                const gs = ganancia(0.5); s.connect(filtro('lowpass', 300)).connect(gs).connect(g); s.start();
                return {
                    parar(ms) {
                        const t2 = ctx.currentTime;
                        g.gain.cancelScheduledValues(t2); g.gain.setValueAtTime(g.gain.value, t2);
                        g.gain.linearRampToValueAtTime(0, t2 + Math.max(0.01, (ms || 0) / 1000));
                        setTimeout(() => { osc.forEach((o) => o.stop()); lfo.stop(); s.stop(); g.disconnect(); }, (ms || 0) + 100);
                    },
                    volumen(nv, ms) { g.gain.linearRampToValueAtTime(0.25 * nv, ctx.currentTime + (ms || 300) / 1000); }
                };
            }
        };

        function sintetico(nombre, vol, op) {
            const c = contexto();
            if (!c || !SINT[nombre]) return null;
            return SINT[nombre](master, vol, op) || null;
        }

        /* Intenta reproducir un archivo; si no existe, usa el sintético. */
        function porArchivo(src, vol, bucle, op) {
            return new Promise((res, rej) => {
                if (!src || faltan.has(src)) { rej(new Error('sin archivo')); return; }
                const a = new Audio();
                a.loop = !!bucle;
                a.preload = 'auto';
                a.volume = limitar(vol * ajustes.volumen, 0, 1);
                if (op && op.desafinada) { a.playbackRate = 0.86; a.preservesPitch = false; }
                let hecho = false;
                a.addEventListener('error', () => { if (!hecho) { hecho = true; faltan.add(src); rej(new Error('falta')); } }, { once: true });
                a.src = src;
                const p = a.play();
                if (p && p.then) {
                    p.then(() => { if (!hecho) { hecho = true; res(a); } })
                     .catch((e) => { if (!hecho) { hecho = true; if (e && e.name !== 'NotAllowedError') faltan.add(src); rej(e); } });
                }
            });
        }

        function efecto(nombre, opciones) {
            const op = opciones || {};
            const def = D.SONIDOS[nombre] || { sintetico: nombre };
            const vol = op.volumen != null ? op.volumen : 0.8;
            const usarSint = () => { try { sintetico(def.sintetico, vol, op); } catch (e) { console.warn(e); } };
            if (!def.archivo) { if (gesto || (ctx && ctx.state === 'running')) usarSint(); return; }
            porArchivo(def.archivo, vol, false, op).catch((e) => { if (!e || e.name !== 'NotAllowedError') usarSint(); });
        }

        /* Sonido en bucle con control: devuelve { parar(ms) } */
        function bucle(nombre, opciones) {
            const op = opciones || {};
            const def = D.SONIDOS[nombre] || { sintetico: nombre };
            const vol = op.volumen != null ? op.volumen : 0.5;
            let control = null; let parado = false;
            const iniciarSint = () => { if (!parado) control = sintetico(def.sintetico, vol, op); };
            if (def.archivo) {
                porArchivo(def.archivo, vol, true, op).then((a) => {
                    if (parado) { a.pause(); return; }
                    control = {
                        parar(ms) { desvanecer(a, 0, ms || 0).then(() => a.pause()); },
                        volumen(nv, ms) { desvanecer(a, nv * ajustes.volumen, ms || 300); }
                    };
                }).catch((e) => { if (!e || e.name !== 'NotAllowedError') alPrimerGesto(iniciarSint); });
            } else alPrimerGesto(iniciarSint);
            return {
                parar(ms) { parado = true; if (control) control.parar(ms); },
                volumen(nv, ms) { if (control && control.volumen) control.volumen(nv, ms); }
            };
        }

        function desvanecer(audio, objetivo, ms) {
            return new Promise((res) => {
                const ini = audio.volume; const t0 = performance.now();
                if (!ms) { audio.volume = limitar(objetivo, 0, 1); res(); return; }
                function paso() {
                    const p = Math.min(1, (performance.now() - t0) / ms);
                    audio.volume = limitar(ini + (objetivo - ini) * p, 0, 1);
                    if (p < 1) requestAnimationFrame(paso); else res();
                }
                requestAnimationFrame(paso);
            });
        }

        return { efecto, bucle, alPrimerGesto, volumenGeneral, desvanecer, porArchivo, contexto, desbloquear };
    })();

    /* =================================================================
       MÚSICA DE FONDO
       ================================================================= */
    const Musica = {
        audio: null, sint: null, vol: 0.3, src: null, alternativa: null, esperandoGesto: false,

        async iniciar(src, opciones) {
            const op = opciones || {};
            this.parar(0);
            this.src = src; this.vol = op.volumen != null ? op.volumen : 0.3; this.alternativa = op.alternativa || null;
            if (!src) { if (this.alternativa) this._sintetica(); return; }
            try {
                const a = await Sonido.porArchivo(src, 0, true);
                this.audio = a;
                Sonido.desbloquear();
                Sonido.desvanecer(a, this.vol * ajustes.volumen, op.fundido != null ? op.fundido : 1500);
            } catch (e) {
                if (e && e.name === 'NotAllowedError') {
                    // El navegador bloquea el audio hasta que el jugador haga clic
                    this.esperandoGesto = true;
                    Sonido.alPrimerGesto(() => { if (this.esperandoGesto && this.src === src) { this.esperandoGesto = false; this.iniciar(src, op); } });
                } else if (this.alternativa) {
                    this._sintetica();
                } else {
                    console.warn('No se encontró la música:', src);
                }
            }
        },
        _sintetica() {
            Sonido.alPrimerGesto(() => { if (!this.sint) this.sint = Sonido.bucle(this.alternativa, { volumen: this.vol * 1.6 }); });
        },
        volumen(v, ms) {
            this.vol = v;
            if (this.audio) Sonido.desvanecer(this.audio, v * ajustes.volumen, ms || 800);
            if (this.sint) this.sint.volumen(v * 1.6, ms);
        },
        ajustarVolumen() { if (this.audio) this.audio.volume = limitar(this.vol * ajustes.volumen, 0, 1); },
        parar(ms) {
            this.esperandoGesto = false;
            const a = this.audio; this.audio = null;
            if (a) { if (ms) Sonido.desvanecer(a, 0, ms).then(() => a.pause()); else a.pause(); }
            if (this.sint) { this.sint.parar(ms || 0); this.sint = null; }
        },
        reanudar(ms) {
            if (this.src) this.iniciar(this.src, { volumen: this.vol, alternativa: this.alternativa, fundido: ms || 1500 });
            else if (this.alternativa) this._sintetica();
        }
    };

    /* =================================================================
       INTERFAZ (se construye una sola vez por página)
       ================================================================= */
    const UI = {};

    const SVG_CORAZON = '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-10-9.3C.4 8.6 2.3 4.5 6.2 4.5c2.2 0 3.6 1.2 4.4 2.5h2.8c.8-1.3 2.2-2.5 4.4-2.5 3.9 0 5.8 4.1 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg>';
    const SVG_MOCHILA = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"><path d="M16 22c0-8 7-12 16-12s16 4 16 12v32H16z" fill="currentColor" fill-opacity=".15"/><path d="M24 10V6h16v4M16 34h32M26 34v8h12v-8"/></svg>';
    const SVG_MENU = '<svg viewBox="0 0 64 64" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M14 18h36M14 32h36M14 46h36"/></svg>';

    function construirInterfaz() {
        if (UI.listo) return;
        UI.listo = true;
        const b = document.body;

        UI.mundo = crear('div', '', b); UI.mundo.id = 'hw-mundo';
        UI.escenario = crear('div', '', UI.mundo); UI.escenario.id = 'hw-escenario';
        UI.fondo = crear('img', 'hw-fondo', UI.escenario); UI.fondo.alt = ''; UI.fondo.draggable = false;
        UI.velo = crear('div', 'hw-velo', UI.escenario);
        crear('div', 'hw-vineta', UI.escenario);
        UI.zonas = crear('div', '', UI.escenario);
        if (ajustes.marcadores === false && !ES_TACTIL) b.classList.add('hw-sin-marcas');
        // En un móvil en vertical se juega igual; solo se sugiere girarlo, una vez por sesión
        if (ES_TACTIL && window.innerWidth < window.innerHeight) {
            let yaDicho = false;
            try { yaDicho = !!sessionStorage.getItem('hw_consejo_girar'); sessionStorage.setItem('hw_consejo_girar', '1'); } catch (e) { /* nada */ }
            if (!yaDicho) setTimeout(() => aviso(ICONO_GIRAR, 'Consejo: gira el móvil para verlo más grande'), 2500);
        }

        UI.linterna = crear('div', '', b); UI.linterna.id = 'hw-linterna';
        UI.sombras = crear('div', '', b); UI.sombras.id = 'hw-sombras';
        UI.efectos = crear('div', '', b); UI.efectos.id = 'hw-efectos';
        UI.luz = crear('div', '', b); UI.luz.id = 'hw-luz';
        UI.panico = crear('div', '', b); UI.panico.id = 'hw-panico';
        UI.tituloSala = crear('div', '', b); UI.tituloSala.id = 'hw-titulo-sala';

        UI.volver = crear('button', '', b, 'Volver'); UI.volver.id = 'hw-volver'; UI.volver.hidden = true;

        UI.hud = crear('div', '', b); UI.hud.id = 'hw-hud';
        UI.corazon = crear('div', '', UI.hud, SVG_CORAZON + '<span class="hw-lpm">75 lpm</span><span class="hw-estado">calma</span>');
        UI.corazon.id = 'hw-corazon';

        UI.botones = crear('div', '', b); UI.botones.id = 'hw-botones';
        UI.botonMochila = crear('button', 'hw-boton-icono', UI.botones, SVG_MOCHILA + '<img src="images/mochila.png" alt="" onerror="this.remove()"><span class="hw-contador"></span>');
        UI.botonMochila.title = 'Mochila (I)';
        UI.botonMenu = crear('button', 'hw-boton-icono', UI.botones, SVG_MENU);
        UI.botonMenu.title = 'Opciones';

        UI.mochila = crear('div', '', b,
            '<h3>Mochila</h3><p class="hw-objetivo"></p><div class="hw-pestanas"><button class="hw-pestana hw-activa" data-p="objetos">Objetos</button>' +
            '<button class="hw-pestana" data-p="diario">Diario</button></div><div class="hw-contenido"></div>');
        UI.mochila.id = 'hw-mochila';

        UI.menu = crear('div', '', b,
            '<p class="hw-objetivo"></p>' +
            '<label>Volumen<input type="range" min="0" max="1" step="0.05"></label>' +
            (ES_TACTIL ? '' : '<label class="hw-casilla"><input type="checkbox" data-ajuste="marcadores"> Mostrar siempre los marcadores</label>') +
            '<label class="hw-casilla"><input type="checkbox" data-ajuste="pantallaCompleta"> Pantalla completa</label>' +
            '<button data-accion="titulo">Guardar y salir al título</button>' +
            '<p>' + (ES_TACTIL
                ? 'Toca la pantalla para avanzar el texto y los aros de luz para examinar o moverte.<br>'
                : 'Clic o Espacio: avanzar el texto · I: mochila · Esc: cerrar.<br>') +
            'La partida se guarda sola en cada sala.</p>');
        UI.menu.id = 'hw-menu';

        UI.captura = crear('div', '', b); UI.captura.id = 'hw-captura';
        UI.dialogo = crear('div', '', b, '<div class="hw-nombre"></div><div class="hw-texto"></div><div class="hw-sigue">▼</div>');
        UI.dialogo.id = 'hw-dialogo';
        UI.opciones = crear('div', '', b); UI.opciones.id = 'hw-opciones';
        UI.nota = crear('div', '', b); UI.nota.id = 'hw-nota';
        UI.avisos = crear('div', '', b); UI.avisos.id = 'hw-avisos';
        UI.telon = crear('div', '', b); UI.telon.id = 'hw-telon';
        UI.final = crear('div', '', b); UI.final.id = 'hw-final';
        UI.negro = crear('div', '', b); UI.negro.id = 'hw-negro';
        UI.etiqueta = crear('div', '', b); UI.etiqueta.id = 'hw-etiqueta';
        UI.cursor = crear('div', '', b, '<div class="hw-cursor-fuera"></div><div class="hw-cursor-dentro"></div>');
        UI.cursor.id = 'hw-cursor';

        // Cursor rojo solo si hay ratón
        if (window.matchMedia && matchMedia('(pointer: fine)').matches) document.documentElement.classList.add('hw-cursor');

        conectarEventosGlobales();
        window.addEventListener('resize', ajustarEscenario);
    }

    /* ---------- Linterna con el giroscopio (móvil y tableta) ----------
       La luz apunta hacia donde apunta la parte de atrás del teléfono, como
       una linterna de verdad: girar el móvil a los lados la mueve a los lados
       y subirlo o bajarlo la mueve arriba y abajo. Si el móvil se gira más
       allá del borde, el centro se desplaza con él, así la luz nunca se pierde.
       En iPhone el navegador pide permiso con el primer toque.               */
    const Giro = {
        activo: false,
        pedido: false,
        base: null,
        x: 50, y: 55, tx: 50, ty: 55,
        guiadaHasta: 0,
        RANGO_X: 28,   // grados a cada lado para llegar al borde
        RANGO_Y: 20,
        preparar() {
            if (!ES_TACTIL || this.pedido || !window.DeviceOrientationEvent) return;
            this.pedido = true;
            // Se escucha desde ya: en Android los datos llegan sin pedir nada
            window.addEventListener('deviceorientation', (e) => this.leer(e));
            requestAnimationFrame(() => this.paso());
            // En iPhone (y algunos navegadores) hay que pedir permiso con un toque;
            // hasta entonces no llegan datos y la linterna sigue al dedo
            if (typeof DeviceOrientationEvent.requestPermission === 'function') {
                const pedir = () => {
                    try { DeviceOrientationEvent.requestPermission().catch(() => { /* sin permiso */ }); } catch (err) { /* nada */ }
                };
                document.addEventListener('click', pedir, { once: true, capture: true });
            }
        },
        leer(e) {
            if (e.alpha == null || e.beta == null || e.gamma == null) return;
            const r = Math.PI / 180;
            const cA = Math.cos(e.alpha * r), sA = Math.sin(e.alpha * r);
            const cB = Math.cos(e.beta * r), sB = Math.sin(e.beta * r);
            const cG = Math.cos(e.gamma * r), sG = Math.sin(e.gamma * r);
            // Dirección hacia la que apunta la parte de atrás del teléfono (este, norte, arriba)
            const fx = -(cG * sA * sB + cA * sG);
            const fy = -(sA * sG - cA * cG * sB);
            const fz = -cB * cG;
            const giro = Math.atan2(fx, fy) / r;                              // a los lados
            const alto = Math.asin(Math.max(-1, Math.min(1, fz))) / r;        // arriba y abajo
            if (!this.base) this.base = { giro, alto };
            let dx = ((giro - this.base.giro + 540) % 360) - 180;
            let dy = alto - this.base.alto;
            const mx = this.RANGO_X, my = this.RANGO_Y;
            if (dx > mx) { this.base.giro += dx - mx; dx = mx; } else if (dx < -mx) { this.base.giro += dx + mx; dx = -mx; }
            if (dy > my) { this.base.alto += dy - my; dy = my; } else if (dy < -my) { this.base.alto += dy + my; dy = -my; }
            this.tx = 50 + (dx / mx) * 45;
            this.ty = 55 - (dy / my) * 42;
            this.activo = true;
        },
        paso() {
            requestAnimationFrame(() => this.paso());
            if (!this.activo || !UI.linterna || !UI.linterna.classList.contains('hw-activa')) return;
            if (performance.now() < this.guiadaHasta) return;
            this.x += (this.tx - this.x) * 0.18;
            this.y += (this.ty - this.y) * 0.18;
            UI.linterna.style.setProperty('--lx', this.x.toFixed(2) + '%');
            UI.linterna.style.setProperty('--ly', this.y.toFixed(2) + '%');
        },
        // Un susto dirige la luz durante un momento; después vuelve a seguir al móvil
        guiar(ms) { this.guiadaHasta = performance.now() + ms; },
        // La posición actual del móvil pasa a ser el centro
        recentrar() { this.base = null; }
    };

    /* ---------- Escenario con la proporción de la imagen ---------- */
    let proporcion = 16 / 9;
    function ajustarEscenario() {
        const vw = window.innerWidth; const vh = window.innerHeight;
        // Móvil en vertical: la imagen se ve entera (con franjas negras) en vez de recortada
        const vertical = ES_TACTIL && vw < vh;
        document.body.classList.toggle('hw-vertical', vertical);
        let w, h;
        if (vertical) { w = vw; h = vw / proporcion; }
        else if (vw / vh > proporcion) { w = vw; h = vw / proporcion; } else { h = vh; w = vh * proporcion; }
        UI.escenario.style.width = w + 'px';
        UI.escenario.style.height = h + 'px';
    }

    function zoom(escala, brillo) {
        UI.escenario.style.transform = 'translate(-50%, -50%) scale(' + escala + ')';
        UI.escenario.style.filter = brillo != null ? 'brightness(' + brillo + ')' : '';
    }

    function cargarFondo(src, alternativo) {
        return new Promise((res) => {
            const img = UI.fondo;
            let intentos = [src, alternativo].filter(Boolean);
            const siguiente = () => {
                const s = intentos.shift();
                if (!s) {
                    img.removeAttribute('src'); img.style.opacity = '0';
                    UI.escenario.classList.add('hw-sin-imagen');
                    proporcion = 16 / 9; ajustarEscenario(); res(false); return;
                }
                img.onload = () => {
                    UI.escenario.classList.remove('hw-sin-imagen');
                    img.style.opacity = '1';
                    proporcion = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 16 / 9;
                    ajustarEscenario(); res(true);
                };
                img.onerror = () => { console.warn('No se encontró la imagen:', s); siguiente(); };
                img.src = s;
            };
            if (!intentos.length) { intentos = [null]; }
            siguiente();
        });
    }

    /* =================================================================
       CORAZÓN (ritmo cardíaco)
       Verde < 90 lpm · Amarillo 90-119 · Rojo ≥ 120
       ================================================================= */
    const Corazon = {
        valor: 75, base: 75, retener: 0, temporizador: null,
        iniciar() {
            this.valor = partida ? partida.corazon : 75;
            this.base = partida ? partida.corazonBase : 75;
            this.pintar();
            clearInterval(this.temporizador);
            this.temporizador = setInterval(() => this.tick(), 1000);
            const latir = () => {
                if (this.valor >= 125 && !document.hidden && !finalMostrado) Sonido.efecto('latido', { volumen: limitar((this.valor - 110) / 90, 0.15, 0.6) });
                setTimeout(latir, 60000 / this.valor);
            };
            setTimeout(latir, 1000);
        },
        fijar(v, mantener) {
            this.valor = limitar(Math.round(v), 55, 185);
            this.retener = performance.now() + (mantener != null ? mantener : 3500);
            this.pintar(); this.guardar();
        },
        fijarBase(v) { this.base = limitar(Math.round(v), 60, 120); this.guardar(); },
        tick() {
            if (performance.now() < this.retener) return;
            const dif = this.valor - this.base;
            if (dif > 0) this.valor -= Math.max(1, Math.round(dif * 0.07));
            else if (dif < 0) this.valor += 1;
            else if (Math.random() < 0.3) this.valor += Math.random() < 0.5 ? -1 : 1;
            this.pintar();
            if (Math.random() < 0.25) this.guardar();
        },
        guardar() { if (partida) { partida.corazon = this.valor; partida.corazonBase = this.base; guardar(); } },
        // Respiración agitada: empieza en pánico (120 lpm) y se calma por debajo de 105
        resp: null,
        respirar() {
            const v = this.valor;
            if (finalMostrado || document.hidden) { if (this.resp) { this.resp.parar(800); this.resp = null; } return; }
            if (v >= 120 && !this.resp) this.resp = Sonido.bucle('respiracion', { volumen: 0.12 });
            if (!this.resp) return;
            if (v < 105) { this.resp.parar(2500); this.resp = null; }
            else this.resp.volumen(limitar((v - 100) / 85, 0.1, 0.75), 900);
        },
        pintar() {
            this.respirar();
            if (!UI.corazon) return;
            const v = this.valor;
            const estado = v >= 120 ? 'panico' : v >= 90 ? 'nervioso' : 'calma';
            UI.corazon.classList.toggle('hw-nervioso', estado === 'nervioso');
            UI.corazon.classList.toggle('hw-panico', estado === 'panico');
            UI.corazon.querySelector('.hw-lpm').textContent = v + ' lpm';
            UI.corazon.querySelector('.hw-estado').textContent = estado === 'panico' ? 'pánico' : estado === 'nervioso' ? 'nervioso' : 'calma';
            const periodo = (60 / v).toFixed(2) + 's';
            UI.corazon.style.setProperty('--periodo', periodo);
            UI.panico.style.setProperty('--periodo', periodo);
            UI.panico.style.opacity = finalMostrado ? 0 : limitar((v - 112) / 60, 0, 0.85);
            UI.panico.classList.toggle('hw-late', v >= 120);
        }
    };

    /* =================================================================
       DIÁLOGO (máquina de escribir, avance con clic / Espacio)
       ================================================================= */
    const Dialogo = {
        esperando: null, escribiendo: false, completar: null, visible: false,

        mostrar(estilo, quien) {
            UI.dialogo.className = 'hw-visible hw-' + (estilo || 'monologo');
            UI.dialogo.querySelector('.hw-nombre').textContent = quien || '';
            this.visible = true;
            document.body.classList.add('hw-dialogando');
        },
        ocultar() {
            UI.dialogo.classList.remove('hw-visible', 'hw-listo');
            this.visible = false;
            document.body.classList.remove('hw-dialogando');
        },
        escribir(texto, deGolpe) {
            const caja = UI.dialogo.querySelector('.hw-texto');
            caja.textContent = '';
            UI.dialogo.classList.remove('hw-listo');
            if (deGolpe) { caja.textContent = texto; UI.dialogo.classList.add('hw-listo'); return Promise.resolve(); }
            this.escribiendo = true;
            return new Promise((res) => {
                let i = 0; let t = null;
                const terminar = () => { clearTimeout(t); caja.textContent = texto; this.escribiendo = false; this.completar = null; UI.dialogo.classList.add('hw-listo'); res(); };
                this.completar = terminar;
                const paso = () => {
                    if (!this.escribiendo) return;
                    i++;
                    caja.textContent = texto.slice(0, i);
                    if (i >= texto.length) { terminar(); return; }
                    const c = texto[i - 1];
                    let espera = 24;
                    if ('.!?…'.includes(c) && texto[i] !== '.' ) espera = 230;
                    else if (',;:'.includes(c)) espera = 90;
                    else if (c === '\n') espera = 200;
                    t = setTimeout(paso, espera);
                };
                t = setTimeout(paso, 60);
            });
        },
        async decir(texto, op) {
            op = op || {};
            // En la segunda partida, lo que ya se leyó en otra aparece de golpe;
            // lo nuevo se sigue escribiendo letra a letra (así se nota qué ha cambiado)
            const yaLeido = !!(partida && partida.vuelta && Leidos.tiene(texto));
            Leidos.marcar(texto);
            this.mostrar(op.estilo, op.quien);
            await this.escribir(texto, yaLeido);
            if (op.auto) { await esperar(op.auto); return; }
            await new Promise((res) => {
                this.esperando = res;
                UI.captura.classList.add('hw-activa');
            });
        },
        avanzar() {
            if (this.escribiendo && this.completar) { this.completar(); return; }
            if (this.esperando) {
                const r = this.esperando; this.esperando = null;
                UI.captura.classList.remove('hw-activa');
                UI.dialogo.classList.remove('hw-listo');
                r();
            }
        }
    };

    /* ---------- Decisiones ---------- */
    // extra: { tiempo: 12000, alAcabar: 'huir' } → si no elige a tiempo, se elige 'huir'
    function elegir(pregunta, opciones, extra) {
        return new Promise((res) => {
            let reloj = null;
            if (pregunta) {
                Dialogo.mostrar('monologo');
                UI.dialogo.querySelector('.hw-texto').textContent = pregunta;
            }
            UI.opciones.innerHTML = '';
            const validas = opciones.filter((o) => o.si === undefined || o.si);
            const terminar = (valor) => {
                clearTimeout(reloj);
                UI.opciones.classList.remove('hw-visible');
                UI.opciones.innerHTML = '';
                document.removeEventListener('keydown', teclas, true);
                eleccionActiva = null;
                res(valor);
            };
            validas.forEach((o, i) => {
                const btn = crear('button', 'hw-opcion', UI.opciones, '<span class="hw-tecla">' + (i + 1) + '</span>');
                btn.appendChild(document.createTextNode(o.texto));
                btn.style.animationDelay = (i * 0.08) + 's';
                btn.addEventListener('click', (e) => { e.stopPropagation(); terminar(o.valor); });
            });
            const teclas = (e) => {
                const n = parseInt(e.key, 10);
                if (n >= 1 && n <= validas.length) { e.preventDefault(); e.stopPropagation(); terminar(validas[n - 1].valor); }
            };
            document.addEventListener('keydown', teclas, true);
            eleccionActiva = true;
            if (extra && extra.tiempo) {
                const barra = crear('div', 'hw-tiempo', UI.opciones, '<i></i>');
                barra.querySelector('i').style.animationDuration = extra.tiempo + 'ms';
                reloj = setTimeout(() => terminar(extra.alAcabar), extra.tiempo);
            }
            UI.opciones.classList.add('hw-visible');
        });
    }
    let eleccionActiva = null;

    /* ---------- Hojas, carteles ---------- */
    let notaAbierta = null;
    function infoPartidas() {
        return { vuelta: (partida && partida.vuelta) || 0, ruta: (partida && partida.ruta) || 'A', finales: (partida && partida.finalesPrevios) || [] };
    }

    function mostrarPapel(nota) {
        return new Promise((res) => {
            Dialogo.ocultar();
            const estilo = nota.estilo || 'rasgada';
            UI.nota.innerHTML = '';
            const papel = crear('div', 'hw-papel hw-' + estilo, UI.nota);
            const textoNota = typeof nota.texto === 'function' ? nota.texto(infoPartidas()) : (nota.texto || '');
            if (nota.titulo) crear('h2', '', papel).textContent = nota.titulo;
            if (nota.titular) crear('h3', 'hw-titular', papel).textContent = nota.titular;   // titular del periódico
            const cuerpo = crear('div', '', papel); cuerpo.textContent = textoNota;
            if (nota.firma) crear('span', 'hw-firma', papel).textContent = nota.firma;
            crear('span', 'hw-cerrar-nota', papel).textContent = ES_TACTIL ? 'toca para cerrar' : 'clic para cerrar';
            UI.nota.classList.add('hw-visible');
            // Si la hoja no cabe en la pantalla, la letra se achica un poco hasta que quepa
            let tam = parseFloat(getComputedStyle(papel).fontSize);
            for (let i = 0; i < 10 && papel.scrollHeight > papel.clientHeight + 2 && tam > 12; i++) {
                tam *= 0.92;
                papel.style.fontSize = tam.toFixed(1) + 'px';
            }
            const abierta = performance.now();
            const cerrar = () => {
                if (performance.now() - abierta < 500) return;
                UI.nota.classList.remove('hw-visible');
                UI.nota.removeEventListener('click', cerrar);
                notaAbierta = null;
                setTimeout(res, 350);
            };
            UI.nota.addEventListener('click', cerrar);
            notaAbierta = cerrar;
        });
    }

    async function leerNota(id) {
        const nota = D.NOTAS[id];
        if (!nota) { console.warn('Nota desconocida:', id); return; }
        Sonido.efecto('papel', { volumen: 0.6 });
        const nueva = nota.diario && partida && !partida.notas.includes(id);
        if (nueva) { partida.notas.push(id); guardar(); }
        await mostrarPapel(nota);
        if (nueva) { aviso(D.ICONO.hoja, 'Nueva hoja en el diario: ' + nota.titulo, '#ddd2b6'); pintarMochila(); saltarBoton(UI.botonMochila); }
    }

    /* ---------- Avisos ---------- */
    const ICONO_GIRAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M3 9a9 9 0 0 1 3-5M21 15a9 9 0 0 1-3 5"/></svg>';
    const ICONO_OBJETIVO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.8" fill="currentColor"/></svg>';

    function aviso(icono, texto, color) {
        const a = crear('div', 'hw-aviso', UI.avisos, icono || '');
        if (color) a.style.color = color;
        crear('span', '', a).textContent = texto;
        a.querySelector('span').style.color = '#f5e7c8';
        setTimeout(() => a.remove(), 4000);
    }

    function saltarBoton(btn) { btn.classList.remove('hw-salta'); void btn.offsetWidth; btn.classList.add('hw-salta'); }

    /* =================================================================
       MOCHILA
       ================================================================= */
    let pestana = 'objetos';
    function pintarObjetivo() {
        document.querySelectorAll('.hw-objetivo').forEach((el) => {
            el.textContent = partida && partida.objetivo ? 'Objetivo: ' + partida.objetivo : '';
            el.hidden = !(partida && partida.objetivo);
        });
    }

    function pintarMochila() {
        if (!UI.mochila || !partida) return;
        pintarObjetivo();
        const cont = UI.mochila.querySelector('.hw-contenido');
        UI.botonMochila.querySelector('.hw-contador').textContent = partida.inventario.length || '';
        UI.mochila.querySelectorAll('.hw-pestana').forEach((p) => p.classList.toggle('hw-activa', p.dataset.p === pestana));
        cont.innerHTML = '';
        if (pestana === 'objetos') {
            if (!partida.inventario.length) { crear('p', 'hw-vacio', cont).textContent = 'Vacía'; return; }
            const rejilla = crear('div', 'hw-rejilla', cont);
            const desc = crear('div', 'hw-descripcion', cont);
            desc.textContent = 'Elige un objeto para examinarlo.';
            partida.inventario.forEach((id) => {
                const o = D.OBJETOS[id]; if (!o) return;
                const btn = crear('button', 'hw-objeto', rejilla, o.icono);
                btn.style.color = o.color || '#ddd';
                const n = crear('span', '', btn); n.textContent = o.nombre; n.style.color = '#e7dccb';
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    rejilla.querySelectorAll('.hw-objeto').forEach((x) => x.classList.remove('hw-elegido'));
                    btn.classList.add('hw-elegido');
                    desc.textContent = o.descripcion;
                });
            });
        } else {
            const ids = Object.keys(D.NOTAS).filter((k) => D.NOTAS[k].diario && partida.notas.includes(k));
            if (!ids.length) { crear('p', 'hw-vacio', cont).textContent = 'Todavía no has encontrado ninguna hoja.'; return; }
            const ul = crear('ul', 'hw-lista-notas', cont);
            ids.forEach((id) => {
                const nota = D.NOTAS[id];
                const li = crear('li', '', ul);
                const btn = crear('button', '', li);
                btn.textContent = nota.nombre || nota.titulo;
                crear('small', '', btn).textContent = nota.lugar || '';
                btn.addEventListener('click', (e) => { e.stopPropagation(); cerrarPaneles(); mostrarPapel(nota); });
            });
            const paginas = ['pagina1', 'pagina2', 'pagina3', 'pagina4'].filter((p) => partida.notas.includes(p)).length;
            crear('p', 'hw-vacio', cont).textContent = 'Páginas encontradas: ' + paginas + ' / 4';
        }
    }

    function abrirMochila() {
        if (ocupado || finalMostrado) return;
        UI.menu.classList.remove('hw-visible');
        UI.mochila.classList.toggle('hw-visible');
        pintarMochila();
    }
    function abrirMenu() {
        UI.mochila.classList.remove('hw-visible');
        UI.menu.classList.toggle('hw-visible');
        UI.menu.querySelector('input[type=range]').value = ajustes.volumen;
        pintarObjetivo();
        const casillaMarcas = UI.menu.querySelector('[data-ajuste=marcadores]');
        if (casillaMarcas) casillaMarcas.checked = ajustes.marcadores !== false;
        UI.menu.querySelector('[data-ajuste=pantallaCompleta]').checked = !!ajustes.pantallaCompleta;
    }
    function cerrarPaneles() { UI.mochila.classList.remove('hw-visible'); UI.menu.classList.remove('hw-visible'); }

    function dar(id, op) {
        if (!partida || partida.inventario.includes(id)) return;
        partida.inventario.push(id); guardar();
        const o = D.OBJETOS[id];
        if (!(op && op.silencioso)) {
            Sonido.efecto('objeto', { volumen: 0.7 });
            if (o) aviso(o.icono, 'Has obtenido: ' + o.nombre, o.color);
        }
        pintarMochila(); saltarBoton(UI.botonMochila);
    }
    // quitar('llave_cocina', { usado: true }) muestra el aviso "Usado: Llave antigua"
    function quitar(id, op) {
        if (!partida || !partida.inventario.includes(id)) return;
        partida.inventario = partida.inventario.filter((x) => x !== id); guardar(); pintarMochila();
        const o = D.OBJETOS[id];
        if (op && op.usado && o) aviso(o.icono, 'Usado: ' + o.nombre, '#8a7a66');
    }

    /* =================================================================
       ZONAS
       ================================================================= */
    function claveZona(z) { return escenaActual.id + ':' + vistaActual.id + ':' + z.id; }

    /* Iconos de los marcadores. tipo de zona → icono y verbo del rótulo:
         puerta (entrar), camino (avanzar), subir, bajar, examinar, objeto (recoger).
       Si la zona está cerrada se muestra un candado. */
    const ICONOS_ZONA = {
        puerta:   '<path d="M6.5 21V4.5A1.5 1.5 0 0 1 8 3h8a1.5 1.5 0 0 1 1.5 1.5V21"/><path d="M4 21h16"/><circle cx="14.6" cy="12.6" r="1" fill="currentColor" stroke="none"/>',
        camino:   '<path d="M6 13l6-6 6 6"/><path d="M6 19l6-6 6 6"/>',
        subir:    '<path d="M4 20h4v-4h4v-4h4V8h4"/><path d="M14 4h6v6"/>',
        bajar:    '<path d="M4 8h4v4h4v4h4v4h4"/><path d="M20 14v6h-6"/>',
        examinar: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>',
        objeto:   '<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/>',
        candado:  '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/><path d="M12 15v2"/>'
    };
    const VERBOS_ZONA = { puerta: 'Entrar', camino: 'Avanzar', subir: 'Subir', bajar: 'Bajar', examinar: 'Examinar', objeto: 'Recoger' };
    const iconoZona = (tipo, clase) => '<svg class="' + clase + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONOS_ZONA[tipo] || ICONOS_ZONA.examinar) + '</svg>';
    const tipoZona = (z) => z.tipo || (z.brillo ? 'objeto' : 'examinar');

    function pintarZonas() {
        UI.zonas.innerHTML = '';
        (vistaActual.zonas || []).forEach((z) => {
            const el = crear('div', 'hw-zona', UI.zonas);
            el.style.left = z.x + '%'; el.style.top = z.y + '%';
            el.style.width = z.w + '%'; el.style.height = z.h + '%';
            if (z.forma) el.classList.add('hw-forma-' + z.forma);
            // Punto donde va el marcador, en % de la zona (por defecto, el centro)
            const mx = z.marca && z.marca.x != null ? z.marca.x : 50;
            const my = z.marca && z.marca.y != null ? z.marca.y : 50;
            el.style.setProperty('--mx', mx + '%');
            el.style.setProperty('--my', my + '%');
            const tipo = tipoZona(z);
            el.dataset.tipo = tipo;
            if (z.brillo) crear('div', 'hw-destello', el);
            if (z.flecha) crear('div', 'hw-flecha', el, '→');
            if (!z.brillo && !z.flecha && z.marcador !== false) {
                crear('div', 'hw-marca', el, iconoZona(tipo, 'hw-icono-tipo') + iconoZona('candado', 'hw-icono-candado'));
            }
            const rotulo = crear('div', 'hw-rotulo', el, '<b></b><span></span>');
            rotulo.querySelector('b').textContent = z.nombre || '';
            // Si el marcador queda muy arriba, el rótulo va debajo
            if (z.y + (z.h * my) / 100 < 24) rotulo.classList.add('hw-abajo');
            // Cerca de los bordes, el rótulo se abre hacia dentro
            const ax = z.x + (z.w * mx) / 100;
            if (ax > 82) rotulo.classList.add('hw-der');
            else if (ax < 18) rotulo.classList.add('hw-izq');
            el._zona = z;
            z._el = el;
            el.addEventListener('mouseenter', () => UI.cursor.classList.add('hw-sobre'));
            el.addEventListener('mouseleave', () => UI.cursor.classList.remove('hw-sobre'));
            el.addEventListener('click', (e) => { e.stopPropagation(); pulsarZona(z); });
        });
        refrescarZonas();
        if (MODO_EDITOR) Editor.preparar();
    }

    function refrescarZonas() {
        (vistaActual.zonas || []).forEach((z) => {
            if (!z._el) return;
            const visible = typeof z.si === 'function' ? !!z.si(J) : true;
            const cerrada = typeof z.cerrada === 'function' ? !!z.cerrada(J) : !!z.cerrada;
            z._el.classList.toggle('hw-oculta', !visible);
            z._el.classList.toggle('hw-nueva', !partida.examinado[claveZona(z)]);
            z._el.classList.toggle('hw-cerrada', cerrada);
            const pista = z._el.querySelector('.hw-rotulo span');
            if (pista) pista.textContent = cerrada ? (z.textoCerrada || 'Cerrada') : ((typeof z.pista === 'function' ? z.pista(J) : z.pista) || VERBOS_ZONA[tipoZona(z)] || 'Examinar');
        });
    }

    function mostrarEtiqueta(texto) {
        if (!texto || ocupado || MODO_EDITOR) return;
        UI.etiqueta.textContent = texto;
        UI.etiqueta.classList.add('hw-visible');
    }
    function ocultarEtiqueta() { UI.etiqueta.classList.remove('hw-visible'); }


    async function pulsarZona(z) {
        if (ocupado || MODO_EDITOR || finalMostrado) return;
        ocultarEtiqueta();
        UI.cursor.classList.remove('hw-sobre');
        partida.examinado[claveZona(z)] = true; guardar();
        await ejecutar(z.accion);
    }

    async function ejecutar(fn) {
        if (typeof fn !== 'function') return;
        ocupado = true;
        document.body.classList.add('hw-ocupado');
        cerrarPaneles();
        try { await fn(J); } catch (e) { console.error('Error en el guion:', e); }
        Dialogo.ocultar();
        ocupado = false;
        document.body.classList.remove('hw-ocupado');
        if (vistaActual) refrescarZonas();
    }

    /* =================================================================
       SOMBRAS Y APARICIONES
       ================================================================= */
    // Cada sombra lleva sus propios id (puede haber varias a la vez)
    let idSombra = 0;
    function svgSombra() {
        const n = ++idSombra;
        return '<svg viewBox="0 0 200 520" preserveAspectRatio="xMidYMax meet"><defs>' +
            '<linearGradient id="hwFundido' + n + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/>' +
            '<stop offset=".7" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>' +
            '<mask id="hwMascara' + n + '"><rect x="-60" y="-20" width="320" height="560" fill="url(#hwFundido' + n + ')"/></mask>' +
            // Humo: el contorno se deforma y se mueve todo el rato
            '<filter id="hwHumo' + n + '" x="-40%" y="-20%" width="180%" height="140%">' +
            '<feTurbulence type="fractalNoise" baseFrequency=".028 .055" numOctaves="2" seed="' + (3 + n) + '">' +
            '<animate attributeName="baseFrequency" dur="7s" values=".028 .055;.036 .07;.028 .055" repeatCount="indefinite"/></feTurbulence>' +
            '<feDisplacementMap in="SourceGraphic" scale="12"><animate attributeName="scale" dur="2.6s" values="8;15;8" repeatCount="indefinite"/></feDisplacementMap>' +
            '<feGaussianBlur stdDeviation="2.3"/></filter>' +
            '<filter id="hwBrillo' + n + '" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2.6" result="b"/>' +
            '<feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
            '<g mask="url(#hwMascara' + n + ')"><g class="hw-cuerpo" filter="url(#hwHumo' + n + ')" fill="#030303" stroke="#030303" stroke-linecap="round" stroke-linejoin="round">' +
            '<ellipse cx="97" cy="46" rx="18" ry="25" transform="rotate(-12 97 46)" stroke="none"/>' +                       // cabeza ladeada
            '<path stroke="none" d="M89 64 L105 62 L108 88 L86 88 Z"/>' +                                                    // cuello
            '<path stroke="none" d="M60 100 C72 86 128 86 140 100 C148 142 142 204 134 262 C142 332 158 420 174 520 L26 520 C42 420 58 332 66 262 C58 204 52 142 60 100 Z"/>' +
            '<path fill="none" stroke-width="10" d="M66 102 C50 152 44 222 41 300 C39 330 37 350 35 372"/>' +                // brazos larguísimos
            '<path fill="none" stroke-width="10" d="M134 102 C150 152 157 222 160 300 C162 330 164 350 166 372"/>' +
            '<path fill="none" stroke-width="3" d="M35 372 L27 404 M35 372 L32 411 M36 372 L40 409 M37 370 L46 399"/>' +    // dedos
            '<path fill="none" stroke-width="3" d="M166 372 L174 404 M166 372 L169 411 M165 372 L161 409 M164 370 L155 399"/>' +
            '</g></g>' +
            '<g class="hw-ojos" filter="url(#hwBrillo' + n + ')">' +
            '<ellipse cx="88" cy="46" rx="4.2" ry="2.3" fill="#ff1f1f" transform="rotate(-12 88 46)"/>' +
            '<ellipse cx="106" cy="42" rx="4.2" ry="2.3" fill="#ff1f1f" transform="rotate(-12 106 42)"/></g></svg>';
    }
    const nuevaSombra = (clases) => crear('div', 'hw-sombra ' + (clases || ''), UI.sombras, '<div class="hw-aura"></div>' + svgSombra());

    /* Coloca una sombra:
       · Con op.suelo: sobre la imagen. x = % de la imagen, suelo = altura (%) donde
         apoya los pies, alto = su altura en % de la imagen. Encaja en cualquier pantalla.
       · Sin op.suelo: en la pantalla. x = % de la pantalla, escala 0.2 (lejos) a 1 (cerca). */
    function colocarSombra(s, op, escDefecto) {
        if (op.suelo != null) {
            if (s.parentNode !== UI.escenario) UI.escenario.appendChild(s);
            s.style.zIndex = 6;
            s.style.left = (op.x != null ? op.x : 50) + '%';
            s.style.height = (op.alto != null ? op.alto : 40) + '%';
            s.style.bottom = (100 - op.suelo) + '%';
        } else {
            const esc = op.escala != null ? op.escala : escDefecto;
            if (op.x != null || !s.style.left) s.style.left = (op.x != null ? op.x : 50) + '%';
            s.style.height = (92 * esc) + 'vh';
            s.style.bottom = ((1 - esc) * (op.horizonte != null ? op.horizonte : 24)) + 'vh';
        }
    }

    const SVG_NINA =
        '<svg viewBox="0 0 200 400"><defs><radialGradient id="hwGradNina" cx=".5" cy=".4" r=".7">' +
        '<stop offset="0" stop-color="#fffaf0" stop-opacity=".95"/><stop offset="1" stop-color="#ffe9c4" stop-opacity=".55"/></radialGradient></defs>' +
        '<g fill="url(#hwGradNina)"><circle cx="100" cy="72" r="34"/><ellipse cx="62" cy="80" rx="10" ry="18"/><ellipse cx="138" cy="80" rx="10" ry="18"/>' +
        '<path d="M76 112 Q100 102 124 112 L160 286 Q100 300 40 286 Z"/><path d="M80 120 L52 210 L60 214 L88 132Z"/><path d="M120 120 L148 210 L140 214 L112 132Z"/>' +
        '<rect x="82" y="284" width="12" height="80" rx="5"/><rect x="106" y="284" width="12" height="80" rx="5"/></g></svg>';

    // Cara pegada a un cristal: piel gris con grano, ojos hundidos, pelo mojado que le tapa
    // parte de la cara, boca abierta y marcas de dedos en el vaho. Los bordes se pierden en la oscuridad.
    const SVG_ROSTRO =
        '<svg viewBox="0 0 140 190"><defs>' +
        '<radialGradient id="hwPiel" cx=".5" cy=".38" r=".62"><stop offset="0" stop-color="#d4d8d0"/><stop offset=".5" stop-color="#9aa097"/><stop offset="1" stop-color="#2b2e2b"/></radialGradient>' +
        '<radialGradient id="hwCuenca" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#030303"/><stop offset="1" stop-color="#1d1a18" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="hwBoca" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#000"/><stop offset=".7" stop-color="#0d0505"/><stop offset="1" stop-color="#2b1d1a" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="hwFundeCara" cx=".5" cy=".42" r=".55"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>' +
        '<mask id="hwMascaraCara"><rect width="140" height="190" fill="url(#hwFundeCara)"/></mask>' +
        '<filter id="hwGrano" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" result="n"/>' +
        '<feColorMatrix in="n" type="saturate" values="0" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in" result="gm"/>' +
        '<feBlend in="SourceGraphic" in2="gm" mode="multiply"/></filter>' +
        '<filter id="hwSuave" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.1"/></filter>' +
        '<filter id="hwVaho" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4"/></filter></defs>' +
        '<g mask="url(#hwMascaraCara)">' +
        '<path d="M22 70 C14 18 124 14 118 70 C126 120 122 168 116 190 L24 190 C16 168 14 120 22 70Z" fill="#070707"/>' +                 // pelo mojado detrás
        '<g transform="rotate(-6 70 90)" filter="url(#hwSuave)">' +
        '<path d="M70 26 C96 26 106 52 104 84 C102 118 90 154 70 164 C50 154 38 118 36 84 C34 52 44 26 70 26Z" fill="url(#hwPiel)" filter="url(#hwGrano)"/>' +
        '<ellipse cx="48" cy="108" rx="8" ry="15" fill="#1e211e" opacity=".45"/><ellipse cx="92" cy="108" rx="8" ry="15" fill="#1e211e" opacity=".45"/>' +   // mejillas hundidas
        '<path d="M40 76 C42 62 64 60 66 74 C68 90 58 96 50 94 C42 92 39 86 40 76Z" fill="url(#hwCuenca)"/>' +                         // ojo izquierdo, más grande
        '<path d="M75 76 C77 64 97 64 98 76 C99 88 91 93 85 92 C79 91 74 86 75 76Z" fill="url(#hwCuenca)"/>' +
        '<circle cx="55" cy="80" r="1.6" fill="#e9eee6"/><circle cx="85" cy="79" r="1.3" fill="#e9eee6"/>' +                          // pupilas diminutas, mirando
        '<ellipse cx="66" cy="102" rx="2" ry="1.4" fill="#0a0a0a" opacity=".7"/><ellipse cx="74" cy="102" rx="2" ry="1.4" fill="#0a0a0a" opacity=".7"/>' +   // nariz
        '<path d="M58 118 C62 112 78 112 82 118 C86 132 80 150 70 152 C60 150 54 132 58 118Z" fill="url(#hwBoca)"/>' +              // boca abierta
        '<path d="M51 94 C50 104 52 114 49 126 M86 93 C88 106 85 116 88 130" stroke="#050505" stroke-width="1.6" opacity=".55" fill="none"/>' +   // lágrimas negras
        '</g>' +
        '<g stroke="#060606" fill="none" stroke-linecap="round" opacity=".9">' +                                                             // mechones mojados sobre la cara
        '<path d="M44 30 C50 60 46 90 42 132" stroke-width="3.2"/><path d="M53 26 C58 50 56 66 52 92" stroke-width="2"/>' +
        '<path d="M92 30 C86 62 90 98 96 140" stroke-width="3.6"/><path d="M99 34 C95 70 100 110 104 150" stroke-width="2.4"/>' +
        '<path d="M64 24 C66 36 64 44 62 52" stroke-width="1.6"/></g>' +
        '</g>' +
        '<ellipse cx="70" cy="140" rx="30" ry="15" fill="#dfe5ea" opacity=".14" filter="url(#hwVaho)"/>' +                             // vaho del aliento
        '<g stroke="#e4e9ee" stroke-linecap="round" opacity=".22" filter="url(#hwVaho)" fill="none" stroke-width="6">' +          // dedos arrastrados por el vaho
        '<path d="M10 96 L14 150 M20 92 L22 156 M30 96 L30 150"/><path d="M130 100 L126 152 M120 96 L118 158 M110 100 L110 148"/></g>' +
        '</svg>';

    // Espíritu: figura humana pálida y translúcida (pelo largo, hombros, brazos caídos)
    // con el vestido deshecho en jirones. La cara apenas se adivina.
    function svgEspiritu() {
        const n = ++idSombra;
        return '<svg viewBox="0 0 200 420" preserveAspectRatio="xMidYMax meet"><defs>' +
            '<linearGradient id="hwEsG' + n + '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#f2f6ff" stop-opacity=".9"/><stop offset=".4" stop-color="#d8e2fb" stop-opacity=".66"/>' +
            '<stop offset=".78" stop-color="#bccbee" stop-opacity=".22"/><stop offset="1" stop-color="#bccbee" stop-opacity="0"/></linearGradient>' +
            '<filter id="hwEsF' + n + '" x="-50%" y="-20%" width="200%" height="140%">' +
            '<feTurbulence type="fractalNoise" baseFrequency=".02 .045" numOctaves="2" seed="' + (7 + n) + '">' +
            '<animate attributeName="baseFrequency" dur="6s" values=".02 .045;.03 .062;.02 .045" repeatCount="indefinite"/></feTurbulence>' +
            '<feDisplacementMap in="SourceGraphic" scale="16"/><feGaussianBlur stdDeviation="1.5"/></filter></defs>' +
            '<g filter="url(#hwEsF' + n + ')" fill="url(#hwEsG' + n + ')">' +
            '<path d="M82 30 C80 6 120 6 118 30 C124 58 126 92 120 126 L80 126 C74 92 76 58 82 30Z" opacity=".55"/>' +             // pelo largo
            '<ellipse cx="100" cy="36" rx="15" ry="19" transform="rotate(8 100 36)"/>' +                                          // cabeza, algo ladeada
            '<path d="M93 54 L107 54 L108 66 L92 66Z"/>' +                                                                          // cuello
            '<path d="M70 72 C82 62 118 62 130 72 C136 112 142 172 146 232 C152 296 166 350 176 414 C162 386 150 406 140 376 C130 414 118 384 108 418 C100 386 90 414 80 380 C70 408 58 386 44 414 C54 350 58 296 60 232 C62 172 64 112 70 72Z"/>' +
            '<path d="M72 76 C58 116 54 164 54 212 C54 226 60 228 62 214 C64 170 72 128 84 92Z"/>' +                             // brazos caídos
            '<path d="M128 76 C142 116 146 164 146 212 C146 226 140 228 138 214 C136 170 128 128 116 92Z"/></g>' +
            '<g fill="#1a2232" opacity=".38" transform="rotate(8 100 36)"><ellipse cx="94" cy="35" rx="3.6" ry="4.6"/><ellipse cx="106" cy="35" rx="3.6" ry="4.6"/></g>' +
            '</svg>';
    }

    let sombraFija = null;

    async function sombra(tipo, op) {
        op = op || {};
        if (tipo === 'tenue') {
            const s = nuevaSombra('hw-convulsa');
            s.querySelector('.hw-ojos').style.opacity = '0';
            const x = op.desde != null ? op.desde : 68;
            UI.linterna.style.setProperty('--lx', x + '%');
            Giro.guiar(1700);
            Sonido.efecto('whoosh', { volumen: 0.9 });
            await animar(s, [
                { left: x + '%', transform: 'translateX(-50%) scale(.32)', opacity: 0, filter: 'blur(4px)' },
                { left: x + '%', transform: 'translateX(-50%) scale(.38)', opacity: 0.65, filter: 'blur(3px)', offset: 0.35 },
                { left: '50%', transform: 'translateX(-50%) translateY(35%) scale(3.4)', opacity: 0.9, filter: 'blur(1px)', offset: 0.85 },
                { left: '50%', transform: 'translateX(-50%) translateY(40%) scale(4)', opacity: 0, filter: 'blur(8px)' }
            ], { duration: 1500, easing: 'ease-in' });
            s.remove();
            return;
        }
        if (tipo === 'grande') {
            const s = nuevaSombra('hw-convulsa');
            s.style.height = '98vh';
            Sonido.efecto('chillido', { volumen: 0.7 });
            UI.linterna.style.setProperty('--lx', '50%'); UI.linterna.style.setProperty('--ly', '40%');
            Giro.guiar(2500);
            Sonido.efecto('boom', { volumen: 1 });
            sacudir();
            await animar(s, [
                { transform: 'translateX(-50%) scale(1.06)', opacity: 0 },
                { transform: 'translateX(-50%) scale(1)', opacity: 0.97, offset: 0.06 },
                { transform: 'translateX(-49%) scale(1.01)', opacity: 0.95, offset: 0.3 },
                { transform: 'translateX(-51%) scale(1.01)', opacity: 0.97, offset: 0.5 },
                { transform: 'translateX(-50%) scale(1)', opacity: 0.96, offset: 0.66 },
                { opacity: 0, offset: 0.72 }, { opacity: 0.9, offset: 0.77 },
                { opacity: 0, offset: 0.83 }, { opacity: 0.7, offset: 0.88 },
                { transform: 'translateX(-50%) scale(1)', opacity: 0 }
            ], { duration: 2300, easing: 'linear' });
            s.remove();
            return;
        }
        if (tipo === 'acecho') {
            if (sombraFija) sombraFija.remove();
            const s = nuevaSombra('hw-respira hw-convulsa');
            s.style.height = op.alto || '80vh';
            sombraFija = s;
            await animar(s, [
                { transform: 'translateX(-50%) translateY(45%)', opacity: 0 },
                { transform: 'translateX(-50%) translateY(0)', opacity: 0.93 }
            ], { duration: op.duracion || 3200, easing: 'ease-out' });
            return;
        }
        if (tipo === 'calmar') {
            if (!sombraFija) return;
            sombraFija.querySelector('.hw-ojos').style.opacity = '0.15';
            await animar(sombraFija, [
                { transform: 'translateX(-50%) translateY(0) scale(1)', opacity: 0.93 },
                { transform: 'translateX(-50%) translateY(0) scale(.62)', opacity: 0.75 }
            ], { duration: op.duracion || 3500, easing: 'ease-in-out' });
            return;
        }
        if (tipo === 'hundir') {
            if (!sombraFija) return;
            const s = sombraFija; sombraFija = null;
            await animar(s, [
                { transform: 'translateX(-50%) translateY(0) scale(.62)', opacity: 0.75 },
                { transform: 'translateX(-50%) translateY(60%) scale(.62)', opacity: 0 }
            ], { duration: op.duracion || 3000, easing: 'ease-in' });
            s.remove();
            return;
        }
        if (tipo === 'nina') {
            // Elia: un espíritu de niña, pálido y con un brillo cálido
            const n = crear('div', 'hw-nina-figura', UI.sombras, svgEspiritu());
            if (op.x != null) n.style.left = op.x + '%';   // en % de la pantalla (por defecto, el centro)
            if (sombraFija) {
                const s = sombraFija; sombraFija = null;
                animar(s, [{ opacity: 0.75 }, { opacity: 0, filter: 'blur(12px)' }], { duration: 2500 }).then(() => s.remove());
            }
            await animar(n, [{ opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 2600, easing: 'ease-out' });
            sombraFija = n;
            return;
        }
        if (tipo === 'ataque') {
            const s = sombraFija || nuevaSombra();
            Sonido.efecto('chillido', { volumen: 0.9 });
            sombraFija = null;
            Sonido.efecto('whoosh', { volumen: 1 });
            Sonido.efecto('boom', { volumen: 0.8 });
            await animar(s, [
                { transform: 'translateX(-50%) scale(1)', opacity: 0.95 },
                { transform: 'translateX(-50%) translateY(50%) scale(6)', opacity: 1 }
            ], { duration: 650, easing: 'ease-in' });
            UI.telon.style.transition = 'none'; UI.telon.style.opacity = '1';
            s.remove();
            return;
        }
        if (tipo === 'rostro') {
            // Una cara pegada al cristal, de golpe: golpe en el vidrio, chillido y la luz que falla.
            // x, y: centro en % de la imagen · alto: tamaño en % de la imagen
            const r = crear('div', 'hw-rostro', UI.escenario, SVG_ROSTRO);
            r.style.left = (op.x != null ? op.x : 50) + '%';
            r.style.top = (op.y != null ? op.y : 40) + '%';
            if (op.alto) r.style.height = op.alto + '%';
            r.style.zIndex = 6;
            Sonido.efecto('golpe', { volumen: 0.95 });
            Sonido.efecto('chillido', { volumen: 0.75 });
            Sonido.efecto('boom', { volumen: 0.6 });
            sacudir();
            const dura = op.duracion || 1500;
            const anim = animar(r, [
                { opacity: 0, transform: 'translate(-50%, -50%) scale(.55)' },
                { opacity: 1, transform: 'translate(-50%, -50%) scale(1.12)', offset: 0.07 },
                { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.15 },
                { opacity: 0.95, transform: 'translate(-49%, -51%) scale(1.01)', offset: 0.4 },
                { opacity: 1, transform: 'translate(-51%, -49.5%) scale(1)', offset: 0.6 },
                { opacity: 0.92, transform: 'translate(-50%, -50%) scale(1.02)', offset: 0.85 },
                { opacity: 0, transform: 'translate(-50%, -50%) scale(1.08)' }
            ], { duration: dura, easing: 'linear' });
            UI.telon.style.transition = 'none';
            for (const [o, ms] of [[0.65, 60], [0, 110], [0.5, 50], [0, 0]]) { UI.telon.style.opacity = o; if (ms) await esperar(ms); }
            await anim;
            r.remove();
            return;
        }
        if (tipo === 'parpadeo') {
            // La luz falla y, entre parpadeo y parpadeo, la sombra aparece... y desaparece.
            // x: posición en % de la pantalla · escala: 0.2 (lejos) a 1 (encima)
            const s = nuevaSombra('hw-convulsa');
            colocarSombra(s, op, 0.45);
            s.style.transform = 'translateX(-50%)';
            if (op.sinOjos) s.querySelector('.hw-ojos').style.opacity = '0';
            Sonido.efecto('zumbido', { volumen: 0.55 });
            UI.telon.style.transition = 'none';
            const op1 = op.opacidad || 0.93;
            const serie = [[0.93, 0, 90], [0, op1, 80], [0.95, 0, 140], [0.12, op1, 130], [0.9, 0, 80], [0.3, 0, 60], [0, 0, 0]];
            for (const [telon, visible, ms] of serie) {
                UI.telon.style.opacity = telon; s.style.opacity = visible;
                if (ms) await esperar(ms + Math.random() * 60);
            }
            s.remove();
            return;
        }
        if (tipo === 'cruzar') {
            // Una figura cruza el fondo de la escena, rápida, sin ojos
            const s = nuevaSombra();
            s.querySelector('.hw-ojos').style.opacity = '0';
            colocarSombra(s, Object.assign({}, op, { x: 0 }), 0.4);
            const ida = op.haciaIzquierda ? ['112%', '-12%'] : ['-12%', '112%'];
            Sonido.efecto('whoosh', { volumen: 0.35 });
            await animar(s, [
                { left: ida[0], transform: 'translateX(-50%)', opacity: 0 },
                { opacity: 0.85, offset: 0.2 }, { opacity: 0.85, offset: 0.8 },
                { left: ida[1], transform: 'translateX(-50%)', opacity: 0 }
            ], { duration: op.duracion || 1300, easing: 'linear' });
            s.remove();
            return;
        }
        if (tipo === 'rincon') {
            // Una sombra quieta en un rincón. Si se vuelve a llamar con más escala, se acerca.
            const opc = Object.assign({ x: 84, horizonte: 20 }, op);
            let s = sombraFija;
            if (!s || !s.classList.contains('hw-sombra')) {
                if (s) s.remove();
                s = nuevaSombra('hw-respira hw-convulsa');
                s.style.transform = 'translateX(-50%)';
                colocarSombra(s, opc, 0.5);
                s.style.opacity = '0';
                sombraFija = s;
                void s.offsetWidth;
            }
            const ms = opc.duracion || 2500;
            s.style.transition = 'opacity ' + ms + 'ms ease, height ' + ms + 'ms ease-in-out, bottom ' + ms + 'ms ease-in-out, left ' + ms + 'ms ease-in-out';
            colocarSombra(s, opc, 0.5);
            s.style.opacity = String(op.opacidad != null ? op.opacidad : 0.8);
            if (op.sinOjos) s.querySelector('.hw-ojos').style.opacity = '0';
            await esperar(ms);
            return;
        }
        if (tipo === 'espectros') {
            // Espíritus pálidos y translúcidos que flotan despacio: unos cruzan, otros
            // aparecen y se desvanecen donde están. No espera: siguen solos un rato.
            const fin = performance.now() + (op.duracion || 12000);
            const lanzar = () => {
                if (performance.now() > fin || finalMostrado) return;
                const e = crear('div', 'hw-espiritu', UI.sombras, svgEspiritu());
                const esc = 0.32 + Math.random() * 0.48;                // los pequeños parecen niños o más lejanos
                e.style.height = (88 * esc) + 'vh';
                e.style.bottom = ((1 - esc) * 22 + 2 + Math.random() * 4) + 'vh';   // flotan sin tocar el suelo
                const max = 0.28 + Math.random() * 0.24;
                if (Math.random() < 0.3) {
                    // Aparece, mira... y se desvanece sin moverse casi
                    const x = 15 + Math.random() * 70;
                    e.style.left = x + '%';
                    animar(e, [
                        { opacity: 0, transform: 'translateX(-50%) translateY(3%)' },
                        { opacity: max, offset: 0.3 }, { opacity: max * 0.6, offset: 0.55 }, { opacity: max, offset: 0.7 },
                        { opacity: 0, transform: 'translateX(-50%) translateY(-4%)' }
                    ], { duration: 4200 + Math.random() * 2500, easing: 'ease-in-out' }).then(() => e.remove());
                } else {
                    const izq = Math.random() < 0.5;
                    if (!izq) e.classList.add('hw-espejo');
                    animar(e, [
                        { left: izq ? '-12%' : '112%', opacity: 0 },
                        { opacity: max, offset: 0.25 }, { opacity: max * 0.55, offset: 0.5 }, { opacity: max, offset: 0.75 },
                        { left: izq ? '112%' : '-12%', opacity: 0 }
                    ], { duration: 9000 + Math.random() * 6000, easing: 'linear' }).then(() => e.remove());
                }
                setTimeout(lanzar, 1300 + Math.random() * 2200);
            };
            lanzar();
            return;
        }
        if (tipo === 'ocultar') {
            const s = sombraFija; sombraFija = null;
            if (s) { await animar(s, [{ opacity: getComputedStyle(s).opacity }, { opacity: 0, filter: 'blur(14px)' }], { duration: op.duracion || 2500 }); s.remove(); }
        }
    }

    /* =================================================================
       EFECTOS
       ================================================================= */
    function sacudir() {
        UI.mundo.classList.remove('hw-sacudida'); void UI.mundo.offsetWidth; UI.mundo.classList.add('hw-sacudida');
    }

    async function efecto(nombre, op) {
        op = op || {};
        switch (nombre) {
            case 'temblor': {
                Dialogo.ocultar();
                Sonido.efecto('temblor', { volumen: 1 });
                UI.mundo.classList.remove('hw-temblando'); void UI.mundo.offsetWidth; UI.mundo.classList.add('hw-temblando');
                for (let i = 0; i < 60; i++) {
                    const p = crear('div', 'hw-polvo', UI.efectos);
                    p.style.left = Math.random() * 100 + '%';
                    const tam = 1 + Math.random() * 3; p.style.width = p.style.height = tam + 'px';
                    p.style.animationDuration = (1.5 + Math.random() * 2.5) + 's';
                    p.style.animationDelay = (Math.random() * 1.8) + 's';
                    setTimeout(() => p.remove(), 5000);
                }
                await esperar(2700);
                UI.mundo.classList.remove('hw-temblando');
                return;
            }
            case 'sacudida': sacudir(); return;
            case 'portazo': {
                Dialogo.ocultar();
                Sonido.efecto('portazo', { volumen: op.volumen != null ? op.volumen : 1 });
                UI.telon.style.transition = 'none'; UI.telon.style.opacity = '1';
                sacudir();
                await esperar(140);
                UI.telon.style.transition = 'opacity .5s ease'; UI.telon.style.opacity = '0';
                await esperar(500);
                return;
            }
            case 'parpadeo': {
                const serie = [0.9, 0, 0.7, 0, 0.95, 0.2, 0];
                UI.telon.style.transition = 'none';
                for (const o of serie) { UI.telon.style.opacity = o; await esperar(70 + Math.random() * 90); }
                return;
            }
            case 'negro': {
                UI.telon.style.transition = 'opacity ' + ((op.ms || 1200) / 1000) + 's ease';
                UI.telon.style.opacity = '1';
                await esperar(op.ms || 1200);
                return;
            }
            case 'aclarar': {
                UI.telon.style.transition = 'opacity ' + ((op.ms || 1200) / 1000) + 's ease';
                UI.telon.style.opacity = '0';
                await esperar(op.ms || 1200);
                return;
            }
            case 'amanecer': {
                UI.luz.style.transition = 'opacity ' + ((op.ms || 4000) / 1000) + 's ease';
                UI.luz.style.opacity = '1';
                UI.velo.style.background = 'rgba(0,0,0,0.05)';
                await esperar(op.ms || 4000);
                return;
            }
            default: console.warn('Efecto desconocido:', nombre);
        }
    }

    /* =================================================================
       NAVEGACIÓN
       ================================================================= */
    /* Mientras se juega, el navegador descarga en segundo plano las demás
       salas e imágenes. Así, al cambiar de sala, ya están y no hay que esperar. */
    function precargarTodo() {
        try { if (sessionStorage.getItem('hw_precargado')) return; sessionStorage.setItem('hw_precargado', '1'); } catch (e) { return; }
        const lista = (D.PRECARGA || []).slice();
        const siguiente = () => {
            const url = lista.shift();
            if (!url) return;
            if (/\.(jpe?g|png|webp)$/i.test(url)) { const img = new Image(); img.onload = img.onerror = siguiente; img.src = url; }
            else fetch(url).then(siguiente, siguiente);
        };
        const empezar = () => { siguiente(); siguiente(); };
        if (window.requestIdleCallback) requestIdleCallback(empezar, { timeout: 4000 }); else setTimeout(empezar, 2500);
    }

    async function irA(destino) {
        if (typeof destino === 'string' && destino.indexOf('vista:') === 0) { await cambiarVista(destino.slice(6)); return; }
        ocupado = true;
        document.body.classList.add('hw-ocupado', 'hw-sin-hud');
        Dialogo.ocultar(); cerrarPaneles(); ocultarEtiqueta();
        Musica.parar(700);
        if (ambiente) { ambiente.parar(700); ambiente = null; }
        Corazon.guardar();
        UI.tituloSala.classList.remove('hw-visible');
        zoom(1.25, 0.25);
        await esperar(120);
        UI.negro.style.transition = 'opacity 0.45s ease';
        UI.negro.style.opacity = '1';
        await esperar(480);
        cambiandoDePagina = true;
        location.href = destino;
        return nunca();
    }

    async function cambiarVista(id, primeraCarga) {
        const v = escenaActual.vistas[id];
        if (!v) { console.error('Vista desconocida:', id); return; }
        if (!primeraCarga) {
            Dialogo.ocultar();
            UI.tituloSala.classList.remove('hw-visible');
            zoom(1.12, 0.3);
            UI.negro.style.transition = 'opacity 0.45s ease';
            UI.negro.style.opacity = '1';
            await esperar(500);
            UI.negro.style.transition = '';
        }
        vistaActual = v;
        document.documentElement.style.setProperty('--luz', v.colorLuz || escenaActual.colorLuz || '255, 220, 150');
        UI.velo.style.setProperty('--oscuridad', v.oscuridad != null ? v.oscuridad : (escenaActual.oscuridad != null ? escenaActual.oscuridad : 0.3));
        UI.escenario.classList.toggle('hw-acercar', !!(v.acercar || escenaActual.acercar));
        UI.linterna.classList.toggle('hw-activa', !!(v.linterna || escenaActual.linterna));
        if (v.linterna || escenaActual.linterna) Giro.preparar();   // en el móvil, la linterna sigue al teléfono
        await cargarFondo(v.fondo || escenaActual.fondo, v.fondoAlternativo || escenaActual.fondoAlternativo);
        pintarZonas();

        // Botón volver
        const volver = v.volver !== undefined ? v.volver : escenaActual.volver;
        if (volver) {
            UI.volver.hidden = false;
            UI.volver.textContent = volver.texto || 'Volver';
            UI.volver.onclick = (e) => { e.stopPropagation(); if (!ocupado) ejecutar(() => irA(volver.destino)); };
        } else UI.volver.hidden = true;

        // Entrada: del negro a la escena con un pequeño zoom
        UI.escenario.style.transition = 'none';
        zoom(1.1, 0.4);
        void UI.escenario.offsetWidth;
        UI.escenario.style.transition = '';
        zoom(1, null);
        UI.negro.style.opacity = '0';
        document.body.classList.remove('hw-sin-hud');

        const titulo = v.titulo !== undefined ? v.titulo : escenaActual.titulo;
        if (titulo) {
            UI.tituloSala.textContent = titulo;
            setTimeout(() => UI.tituloSala.classList.add('hw-visible'), 400);
            setTimeout(() => UI.tituloSala.classList.remove('hw-visible'), 3600);
        }
        await esperar(450);
        precargarTodo();

        const clave = escenaActual.id + ':' + id;
        J.primeraVisita = !partida.visitas[clave];
        if (!MODO_EDITOR && typeof v.alEntrar === 'function') await v.alEntrar(J);
        Dialogo.ocultar();
        partida.visitas[clave] = true; guardar();
    }

    /* =================================================================
       API PARA LOS GUIONES (lo que reciben las funciones como "j")
       ================================================================= */
    const J = {
        get giroscopio() { return Giro.activo; },
        primeraVisita: false,
        // ---- Segunda partida ----
        // 0 en la primera partida; 1, 2... si el jugador ya terminó otras
        get vuelta() { return (partida && partida.vuelta) || 0; },
        // Recorrido de esta partida: 'A' (primera), 'B' (segunda) o 'C' (tercera)
        get ruta() { return (partida && partida.ruta) || 'A'; },
        // ¿Había visto este final antes de empezar esta partida?
        finalVisto(id) { return !!partida && (partida.finalesPrevios || []).includes(id); },
        // Elige una de las opciones: en la primera partida siempre la primera;
        // después, una al azar (siempre la misma durante toda la partida)
        variante(nombre, opciones) {
            if (partida && partida.forzar && partida.forzar[nombre] !== undefined) return partida.forzar[nombre];
            if (!J.vuelta) return opciones[0];
            return opciones[Math.min(opciones.length - 1, Math.floor(azar('v:' + nombre) * opciones.length))];
        },
        // ¿Pasa este suceso en esta partida? Nunca en la primera; después, al azar
        suceso(nombre, probabilidad) {
            if (partida && partida.forzar && partida.forzar[nombre] !== undefined) return !!partida.forzar[nombre];
            if (!J.vuelta) return false;
            return azar('s:' + nombre) < (probabilidad == null ? 0.5 : probabilidad);
        },
        decir(textos, op) {
            const lista = Array.isArray(textos) ? textos : [textos];
            return lista.reduce((p, t) => p.then(() => Dialogo.decir(t, Object.assign({ estilo: 'monologo' }, op))), Promise.resolve());
        },
        accion(texto, op) { return Dialogo.decir(texto, Object.assign({ estilo: 'accion' }, op)); },
        murmullo(texto, op) { return Dialogo.decir(texto, Object.assign({ estilo: 'murmullo' }, op)); },
        voz(texto, op) { return Dialogo.decir(texto, Object.assign({ estilo: 'voz', quien: '???' }, op)); },
        sistema(texto) { return Dialogo.decir(texto, { estilo: 'sistema', quien: 'Consejo' }); },
        ocultar() { Dialogo.ocultar(); },
        elegir(pregunta, opciones, extra) { return elegir(pregunta, opciones, extra); },
        // Cambia la imagen de fondo sin cambiar de página (null = negro)
        async fondo(src, op) {
            op = op || {};
            const ms = op.ms || 1200;
            UI.telon.style.transition = 'opacity ' + (ms / 1000) + 's ease'; UI.telon.style.opacity = '1';
            await esperar(ms);
            if (src) await cargarFondo(src);
            else { UI.fondo.removeAttribute('src'); UI.fondo.style.opacity = '0'; UI.escenario.classList.remove('hw-sin-imagen'); }
            UI.velo.style.background = '';   // por si antes hubo un amanecer
            UI.velo.style.setProperty('--oscuridad', op.oscuridad != null ? op.oscuridad : 0.35);
            UI.escenario.classList.remove('hw-acercar');
            UI.escenario.style.transition = 'none'; zoom(op.zoom || 1.06, null); void UI.escenario.offsetWidth;
            UI.escenario.style.transition = 'transform 14s ease-out, filter 1.4s ease'; zoom(1, null);
            if (!op.negro) { UI.telon.style.opacity = '0'; await esperar(ms); }
        },
        leerNota: leerNota,
        mostrar(id) { const n = D.NOTAS[id]; Sonido.efecto('papel', { volumen: 0.4 }); return n ? mostrarPapel(n) : Promise.resolve(); },
        dar: dar,
        quitar: quitar,
        objetivo(texto) {
            if (!partida || partida.objetivo === texto) return;
            partida.objetivo = texto; guardar();
            pintarObjetivo();
            aviso(ICONO_OBJETIVO, 'Objetivo: ' + texto, '#e0b04a');
        },
        tiene(id) { return !!partida && partida.inventario.includes(id); },
        flag(nombre) { return !!partida && !!partida.flags[nombre]; },
        marcar(nombre, valor) { partida.flags[nombre] = valor === undefined ? true : valor; guardar(); },
        esperar: esperar,
        sonido(nombre, op) { Sonido.efecto(nombre, op); },
        bucle(nombre, op) { return Sonido.bucle(nombre, op); },
        musica: {
            parar(ms) { Musica.parar(ms); if (ambiente) { ambiente.parar(ms); ambiente = null; } },
            reanudar(ms) { Musica.reanudar(ms); if (escenaActual && escenaActual.ambiente && !ambiente) ambiente = Sonido.bucle(escenaActual.ambiente, { volumen: 0.8 }); },
            volumen(v, ms) { Musica.volumen(v, ms); },
            cambiar(src, op) { return Musica.iniciar(src, op); }
        },
        corazon(valor, mantener) { Corazon.fijar(valor, mantener); },
        base(valor) { Corazon.fijarBase(valor); },
        get ritmo() { return Corazon.valor; },
        efecto: efecto,
        sombra: sombra,
        ir: irA,
        vista(id) { return cambiarVista(id); },
        final: mostrarFinal
    };

    /* =================================================================
       FINAL
       ================================================================= */
    async function mostrarFinal(id) {
        const f = D.FINALES[id];
        finalMostrado = true;
        Dialogo.ocultar();
        almacen.escribir(CLAVE_VUELTAS, partidasTerminadas() + 1);
        const lista = finalesConseguidos();
        if (!lista.includes(id)) { lista.push(id); almacen.escribir(CLAVE_FINALES, lista); }
        almacen.borrar(CLAVE_PARTIDA);
        partida = partidaNueva();   // en memoria, para que nada falle; no se guarda
        Musica.parar(2500);
        if (ambiente) { ambiente.parar(2500); ambiente = null; }
        document.body.classList.add('hw-sin-hud');
        UI.panico.style.opacity = '0';

        const ids = Object.keys(D.FINALES);
        UI.final.innerHTML = '';
        crear('div', 'hw-final-tipo', UI.final).textContent = f.tipo;
        crear('h1', '', UI.final).textContent = f.titulo;
        crear('p', 'hw-final-texto', UI.final).textContent = f.texto;
        crear('p', 'hw-final-texto', UI.final).textContent = 'Finales descubiertos: ' + ids.filter((k) => lista.includes(k)).length + ' / ' + ids.length;
        const ul = crear('ul', '', UI.final);
        ids.forEach((k) => {
            const li = crear('li', lista.includes(k) ? 'hw-conseguido' : '', ul);
            li.textContent = lista.includes(k) ? D.FINALES[k].titulo : '???';
        });
        crear('p', 'hw-final-recuerda', UI.final).textContent = 'La casa te recuerda. Si vuelves a entrar, no será igual.';
        const btn = crear('button', 'hw-boton-portada hw-secundario', UI.final, 'Volver al inicio');
        btn.style.marginTop = '18px';
        btn.addEventListener('click', () => {
            UI.negro.style.opacity = '1';
            setTimeout(() => { cambiandoDePagina = true; location.href = PORTADA; }, 1200);
        });
        UI.final.classList.add('hw-visible');
        void UI.final.offsetWidth;
        UI.final.classList.add('hw-opaco');
        return nunca();
    }

    /* =================================================================
       EVENTOS GLOBALES (cursor, teclado, clics)
       ================================================================= */
    function conectarEventosGlobales() {
        document.addEventListener('pointermove', (e) => {
            UI.cursor.style.left = e.clientX + 'px';
            UI.cursor.style.top = e.clientY + 'px';
            UI.etiqueta.style.left = e.clientX + 'px';
            UI.etiqueta.style.top = e.clientY + 'px';
            // Con el giroscopio activo, el dedo no mueve la linterna (la mueve el móvil)
            if (UI.linterna.classList.contains('hw-activa') && !ocupado && !(Giro.activo && e.pointerType !== 'mouse')) {
                UI.linterna.style.setProperty('--lx', e.clientX + 'px');
                UI.linterna.style.setProperty('--ly', e.clientY + 'px');
            }
        });

        document.addEventListener('click', (e) => {
            const g = crear('div', 'hw-brillo-clic', document.body);
            g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
            setTimeout(() => g.remove(), 800);
            // Clic fuera de los paneles: se cierran
            if (!UI.mochila.contains(e.target) && !UI.menu.contains(e.target) && !UI.botones.contains(e.target)) cerrarPaneles();
        });

        UI.captura.addEventListener('click', (e) => { e.stopPropagation(); Dialogo.avanzar(); });
        UI.dialogo.addEventListener('click', (e) => { e.stopPropagation(); Dialogo.avanzar(); });

        UI.botonMochila.addEventListener('click', (e) => { e.stopPropagation(); abrirMochila(); });
        UI.botonMenu.addEventListener('click', (e) => { e.stopPropagation(); abrirMenu(); });
        UI.mochila.addEventListener('click', (e) => {
            const p = e.target.closest('.hw-pestana');
            if (p) { pestana = p.dataset.p; pintarMochila(); }
        });
        UI.menu.querySelector('input[type=range]').addEventListener('input', (e) => Sonido.volumenGeneral(parseFloat(e.target.value)));
        const casillaMarcas = UI.menu.querySelector('[data-ajuste=marcadores]');
        if (casillaMarcas) casillaMarcas.addEventListener('change', (e) => {
            ajustes.marcadores = e.target.checked;
            almacen.escribir(CLAVE_AJUSTES, ajustes);
            document.body.classList.toggle('hw-sin-marcas', !ajustes.marcadores);
        });
        UI.menu.querySelector('[data-ajuste=pantallaCompleta]').addEventListener('change', (e) => {
            ajustes.pantallaCompleta = e.target.checked;
            almacen.escribir(CLAVE_AJUSTES, ajustes);
            try { sessionStorage.removeItem('hw_sin_pantalla_completa'); } catch (err) { /* nada */ }
            if (ajustes.pantallaCompleta) pedirPantallaCompleta();
            else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
        });
        UI.menu.querySelector('[data-accion="titulo"]').addEventListener('click', () => {
            Corazon.guardar(); guardar();
            UI.negro.style.opacity = '1';
            Musica.parar(1000);
            setTimeout(() => { cambiandoDePagina = true; location.href = PORTADA; }, 1100);
        });

        document.addEventListener('keydown', (e) => {
            if (e.repeat) return;
            const k = e.key.toLowerCase();
            if (notaAbierta && (k === ' ' || k === 'enter' || k === 'escape')) { e.preventDefault(); notaAbierta(); return; }
            if (eleccionActiva) return;
            if (k === ' ' || k === 'enter') {
                if (Dialogo.visible || Dialogo.esperando) { e.preventDefault(); Dialogo.avanzar(); }
                return;
            }
            if (k === 'escape') { cerrarPaneles(); return; }
            if (document.body.classList.contains('hw-portada-activa') || finalMostrado) return;
            if (k === 'i') abrirMochila();
        });

        // Si el navegador devuelve la página desde la caché (botón "atrás"), recargamos
        window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
    }

    /* =================================================================
       MODO EDITOR: mover y redimensionar zonas (?editor en la URL)
       ================================================================= */
    const Editor = {
        panel: null,
        preparar() {
            document.body.classList.add('hw-editor');
            if (!this.panel) {
                this.panel = crear('div', '', document.body,
                    '<b>MODO EDITOR</b> · arrastra las zonas para moverlas y la esquina para cambiar su tamaño.<br>' +
                    'Ratón: <span class="hw-pos">-</span><br><button>Copiar coordenadas</button><textarea readonly></textarea>');
                this.panel.id = 'hw-editor-panel';
                const pos = this.panel.querySelector('.hw-pos');
                document.addEventListener('pointermove', (e) => {
                    const r = UI.escenario.getBoundingClientRect();
                    pos.textContent = 'x ' + ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%  ·  y ' + ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%';
                });
                const vistas = Object.keys(escenaActual.vistas);
                if (vistas.length > 1) {
                    const fila = crear('div', '', this.panel, 'Vistas: ');
                    vistas.forEach((v) => {
                        const b = crear('button', '', fila); b.textContent = v;
                        b.addEventListener('click', () => cambiarVista(v));
                    });
                }
                this.panel.querySelector('button').addEventListener('click', () => {
                    const ta = this.panel.querySelector('textarea');
                    ta.select();
                    if (navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(() => {});
                    try { document.execCommand('copy'); } catch (e) { /* nada */ }
                });
            }
            UI.zonas.querySelectorAll('.hw-zona').forEach((el) => {
                const z = el._zona;
                crear('div', 'hw-editor-id', el).textContent = z.id;
                const asa = crear('div', 'hw-editor-asa', el);
                this.arrastrable(el, z, false);
                this.arrastrable(asa, z, true);
            });
            this.volcar();
        },
        arrastrable(el, z, redimensionar) {
            el.addEventListener('pointerdown', (e) => {
                e.stopPropagation(); e.preventDefault();
                const r = UI.escenario.getBoundingClientRect();
                const ini = { x: e.clientX, y: e.clientY, zx: z.x, zy: z.y, zw: z.w, zh: z.h };
                const mover = (ev) => {
                    const dx = (ev.clientX - ini.x) / r.width * 100;
                    const dy = (ev.clientY - ini.y) / r.height * 100;
                    if (redimensionar) { z.w = Math.max(1, +(ini.zw + dx).toFixed(1)); z.h = Math.max(1, +(ini.zh + dy).toFixed(1)); }
                    else { z.x = +(ini.zx + dx).toFixed(1); z.y = +(ini.zy + dy).toFixed(1); }
                    const zel = z._el;
                    zel.style.left = z.x + '%'; zel.style.top = z.y + '%'; zel.style.width = z.w + '%'; zel.style.height = z.h + '%';
                    this.volcar();
                };
                const soltar = () => { document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', soltar); };
                document.addEventListener('pointermove', mover);
                document.addEventListener('pointerup', soltar);
            });
        },
        volcar() {
            const ta = this.panel.querySelector('textarea');
            ta.value = '// Vista: ' + vistaActual.id + '\n' + (vistaActual.zonas || []).map((z) =>
                "{ id: '" + z.id + "', x: " + z.x + ', y: ' + z.y + ', w: ' + z.w + ', h: ' + z.h + ' }').join('\n');
        }
    };

    /* =================================================================
       ARRANQUE DE UNA ESCENA
       ================================================================= */
    function normalizar(cfg) {
        if (!cfg.vistas) {
            cfg.vistas = { principal: { zonas: cfg.zonas || [], alEntrar: cfg.alEntrar } };
            cfg.vistaInicial = 'principal';
        }
        Object.keys(cfg.vistas).forEach((k) => { cfg.vistas[k].id = k; });
        cfg.vistaInicial = cfg.vistaInicial || Object.keys(cfg.vistas)[0];
        return cfg;
    }

    function paginaActual() {
        try { return decodeURIComponent(location.pathname.split('/').pop()) || 'cabana-interior.html'; } catch (e) { return 'cabana-interior.html'; }
    }

    async function iniciarEscena(cfg) {
        if (!partida) {
            // Sin partida guardada (alguien abre el enlace de una sala): se empieza por la portada
            if (!MODO_EDITOR) { location.replace(PORTADA); return; }
            partida = partidaNueva();
        }
        partida.pagina = cfg.archivo || paginaActual();
        partida.sala = cfg.titulo || (cfg.vistas && cfg.vistaInicial && cfg.vistas[cfg.vistaInicial] && cfg.vistas[cfg.vistaInicial].titulo) || partida.sala || '';
        guardar();
        escenaActual = normalizar(cfg);
        document.title = 'Horror Way · ' + (cfg.titulo || cfg.vistas[cfg.vistaInicial].titulo || '');
        construirInterfaz();
        Corazon.iniciar();
        pintarMochila();
        if (cfg.musica || cfg.musicaAlternativa) Musica.iniciar(cfg.musica, { volumen: cfg.volumenMusica, alternativa: cfg.musicaAlternativa });
        if (cfg.ambiente) ambiente = Sonido.bucle(cfg.ambiente, { volumen: 0.8 });
        ocupado = true;
        document.body.classList.add('hw-ocupado');
        await cambiarVista(escenaActual.vistaInicial, true);
        ocupado = false;
        document.body.classList.remove('hw-ocupado');
        refrescarZonas();
        SustosSueltos.iniciar();
    }

    /* ---------- Sustos sueltos (rutas B y C) ----------
       Mientras se explora, de vez en cuando se oye algo: un susurro, pasos,
       un golpe... o la luz falla un momento. En la ruta C, más a menudo. */
    const SustosSueltos = {
        iniciar() {
            const ruta = partida && partida.ruta;
            if (!ruta || ruta === 'A' || MODO_EDITOR || escenaActual.sinSustosSueltos) return;
            const [min, max] = ruta === 'C' ? [15000, 28000] : [26000, 45000];
            const siguiente = () => setTimeout(() => { this.uno(ruta); siguiente(); }, min + Math.random() * (max - min));
            siguiente();
        },
        uno(ruta) {
            if (ocupado || finalMostrado || Dialogo.visible || notaAbierta || document.hidden) return;
            const r = Math.random();
            if (r < 0.3) Sonido.efecto('susurro', { volumen: 0.22 });
            else if (r < 0.55) Sonido.efecto('pasos', { volumen: 0.28 });
            else if (r < 0.75) Sonido.efecto('golpe', { volumen: 0.3 });
            else efecto('parpadeo');
            if (ruta === 'C') Corazon.fijar(Corazon.valor + 8, 3000);
        }
    };

    /* =================================================================
       PORTADA (HorrorWay.html)
       ================================================================= */
    async function iniciarPortada(cfg) {
        construirInterfaz();
        document.body.classList.add('hw-sin-hud', 'hw-portada-activa', 'hw-ocupado');
        escenaActual = normalizar({ id: 'portada', vistas: { titulo: { zonas: [] } } });
        vistaActual = escenaActual.vistas.titulo;
        UI.volver.hidden = true;
        UI.velo.style.setProperty('--oscuridad', 0.45);

        const inicio = crear('div', '', document.body,
            '<div class="hw-cargando">Cargando misterio...</div>' +
            '<div class="hw-pista">(' + (ES_TACTIL ? 'Toca la pantalla' : 'Haz clic') + ' para iniciar el viaje)<small>Se recomienda jugar con auriculares y con la luz apagada.</small></div>');
        inicio.id = 'hw-inicio';
        const fondoListo = cargarFondo(cfg.fondoTitulo);
        await esperar(1200);
        inicio.classList.add('hw-listo');
        await new Promise((res) => inicio.addEventListener('click', res, { once: true }));
        await fondoListo;

        Musica.iniciar(cfg.musica, { volumen: 0.3, fundido: 2500 });
        inicio.style.opacity = '0';
        setTimeout(() => inicio.remove(), 1000);

        // Pantalla de título
        const portada = crear('div', '', document.body);
        portada.id = 'hw-portada';
        crear('div', 'hw-titulo-juego', portada).textContent = 'Horror Way';
        const menu = crear('div', 'hw-menu-portada', portada);
        const btnNueva = crear('button', 'hw-boton-portada', menu, 'Entrar en la oscuridad');
        let btnSeguir = null;
        const empezada = partidaEmpezada(partida);
        if (empezada) {
            btnSeguir = crear('button', 'hw-boton-portada hw-secundario', menu, 'Continuar partida');
            if (partida.sala) crear('small', 'hw-ultima-sala', btnSeguir).textContent = partida.sala;
        }
        const fin = finalesConseguidos();
        const total = Object.keys(D.FINALES).length;
        if (fin.length) crear('div', 'hw-finales-portada', menu).textContent = 'Finales descubiertos: ' + fin.length + ' / ' + total +
            ' · ' + fin.map((k) => D.FINALES[k] ? D.FINALES[k].titulo : k).join(' · ');

        UI.negro.style.opacity = '0';
        portada.classList.add('hw-visible');

        const eleccion = await new Promise((res) => {
            let confirmar = false;
            btnNueva.addEventListener('click', (e) => {
                e.stopPropagation();
                if (empezada && !confirmar) {
                    confirmar = true;
                    btnNueva.textContent = '¿Empezar de cero? Se borrará tu partida';
                    setTimeout(() => { confirmar = false; btnNueva.textContent = 'Entrar en la oscuridad'; }, 4000);
                    return;
                }
                res('nueva');
            });
            if (btnSeguir) btnSeguir.addEventListener('click', (e) => { e.stopPropagation(); res('seguir'); });
        });

        portada.classList.add('hw-salida');
        if (eleccion === 'seguir') { await esperar(600); await irA(partida.pagina || 'cabana-interior.html'); return; }

        partida = partidaNueva();
        guardar();
        await esperar(1000);
        portada.remove();

        // Introducción (bosque → camino → cabaña)
        for (let i = 0; i < cfg.intro.length; i++) {
            const parte = cfg.intro[i];
            UI.negro.style.opacity = '1';
            await esperar(1100);
            await cargarFondo(parte.fondo);
            UI.escenario.style.transition = 'none';
            zoom(1.12, null);
            void UI.escenario.offsetWidth;
            UI.escenario.style.transition = 'transform 9s ease-out, filter 1.4s ease';
            zoom(1, null);
            UI.negro.style.opacity = '0';
            if (parte.volumen != null) Musica.volumen(parte.volumen, 2500);
            await esperar(1300);
            const textos = (partida.vuelta && parte.textosVuelta) || parte.textos;
            for (const t of textos) await Dialogo.decir(t, { estilo: 'monologo' });
            Dialogo.ocultar();
        }
        UI.escenario.style.transition = '';
        await irA(cfg.destino);
    }

    /* =================================================================
       EXPORTAR
       ================================================================= */
    window.HW = {
        escena(cfg) { listo(() => iniciarEscena(cfg)); },
        portada(cfg) { listo(() => iniciarPortada(cfg)); },
        // Para depurar desde la consola del navegador:
        get partida() { return partida; },
        reiniciar() { almacen.borrar(CLAVE_PARTIDA); location.href = PORTADA; },
        borrarTodo() { [CLAVE_PARTIDA, CLAVE_FINALES, CLAVE_VUELTAS, CLAVE_LEIDO].forEach((k) => almacen.borrar(k)); location.href = PORTADA; }
    };
})();
