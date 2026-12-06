/* =====================================================================
   HORROR WAY · Datos del juego
   ---------------------------------------------------------------------
   Aquí están los textos de los objetos, las hojas del diario, los finales
   y los sonidos. Puedes cambiar cualquier texto sin tocar el motor.
   ===================================================================== */
(function () {
    'use strict';

    /* ---------- Iconos (SVG dibujados a mano, sin archivos externos) ---------- */
    const ICONO = {
        linterna:
            '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' +
            '<path d="M8 25h24l10-7h6v28h-6l-10-7H8z" fill="currentColor" fill-opacity=".15"/><path d="M16 25v14"/>' +
            '<path d="M53 22l6-4M53 32h8M53 42l6 4" opacity=".6"/></svg>',
        llave:
            '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round">' +
            '<circle cx="18" cy="32" r="10"/><path d="M28 32h28M47 32v10M55 32v7"/></svg>',
        muneca:
            '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M20 4v10M32 4v6M44 4v10" opacity=".5" stroke-width="1.5"/>' +
            '<circle cx="32" cy="18" r="7" fill="currentColor" fill-opacity=".2"/>' +
            '<path d="M24 30l8-4 8 4-2 16h-12z" fill="currentColor" fill-opacity=".2"/>' +
            '<path d="M24 30l-8 10M40 30l8 10M28 46l-3 13M36 46l3 13"/>' +
            '<circle cx="29.5" cy="17" r="1" fill="currentColor"/><circle cx="34.5" cy="17" r="1" fill="currentColor"/></svg>',
        caja:
            '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round">' +
            '<path d="M8 32h48v22H8z" fill="currentColor" fill-opacity=".18"/><path d="M8 32l6-20h48l-6 20"/>' +
            '<path d="M24 43h16" opacity=".6"/><path d="M56 43h5v-4" stroke-linecap="round"/>' +
            '<path d="M30 30c0-3 4-3 4 0" opacity=".7"/></svg>',
        hoja:
            '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round">' +
            '<path d="M14 6h28l10 10v42H14z" fill="currentColor" fill-opacity=".15"/><path d="M42 6v10h10"/>' +
            '<path d="M21 26h22M21 34h22M21 42h14" opacity=".6"/></svg>'
    };

    /* ---------- Objetos del inventario ---------- */
    const OBJETOS = {
        linterna: {
            nombre: 'Linterna',
            icono: ICONO.linterna, color: '#d9d2c4',
            descripcion: 'Mi vieja linterna. Si la agito, la luz parpadea. Mejor no agitarla.'
        },
        llave_cocina: {
            nombre: 'Llave antigua',
            icono: ICONO.llave, color: '#c9a46a',
            descripcion: 'Una llave de hierro con una etiqueta medio borrada: «Coc...». Estaba bajo la almohada, en la primera habitación.'
        },
        muneca: {
            nombre: 'Figurita de madera',
            icono: ICONO.muneca, color: '#d8b899',
            descripcion: 'Una bailarina de madera, diminuta, con los brazos levantados. La tenía la muñeca de la habitación de la niña en el puño.'
        },
        puppet: {
            nombre: 'Puppet',
            icono: ICONO.muneca, color: '#f0cfa8',
            descripcion: 'La figura que faltaba en la caja de música de Elia. «El objeto de la caja la calma. Úsalo en el final.»'
        },
        llave_sotano: {
            nombre: 'Llave del sótano',
            icono: ICONO.llave, color: '#9a9a9a',
            descripcion: 'Una llave grande, ennegrecida por el fuego. Estaba entre las tapas del diario quemado.'
        },
        llave_atico: {
            nombre: 'Llave del ático',
            icono: ICONO.llave, color: '#b0763a',
            descripcion: 'Una llave pequeña y oxidada. La etiqueta dice «Ático». Estaba en el suelo del sótano, donde apareció la sombra.'
        },
        caja_musica: {
            nombre: 'Caja de música',
            icono: ICONO.caja, color: '#e0c38c',
            descripcion: 'Una caja de música con una etiqueta: «Para Elia». En el centro hay un hueco vacío con forma de figura pequeña.'
        },
        llave_jardin: {
            nombre: 'Llave del jardín',
            icono: ICONO.llave, color: '#7fae7f',
            descripcion: 'Una llave cubierta de verdín. Abre la puerta del salón que da al jardín.'
        }
    };

    /* ---------- Hojas y carteles ----------
       estilo: rasgada | adulta | quemada | etiqueta | lapida
       diario: true  -> se guarda en la pestaña «Diario» de la mochila      */
    const NOTAS = {
        pagina1: {
            titulo: 'Hoja rasgada',
            lugar: 'Página 1 · en la muñeca',
            estilo: 'rasgada', diario: true,
            texto: 'Mamá dice que ya no debo ir al cuarto de arriba. Dice que ella sigue allí.\n\n' +
                   'Ayer encontré mi cajita de música, pero cuando la abrí, no estaba Puppet... ' +
                   'solo esa sombra en la esquina.\n\nTengo miedo de que me encuentre.',
            firma: 'E.'
        },
        diario: {
            titulo: 'Diario quemado',
            lugar: 'La cocina',
            estilo: 'quemada', diario: true,
            texto: '...no abras la caja... nunca, ni aunque...\n\n' +
                   '...Puppet ya no baila. Ella se lo ha...\n\n' +
                   '...la señora del rincón no tiene cara...\n\n' +
                   '...mamá dice que el precio...'
        },
        pagina2: {
            titulo: 'Página 2',
            lugar: 'El sótano · estantería',
            estilo: 'adulta', diario: true,
            texto: 'La encerramos abajo. El ritual fue incompleto.\n\n' +
                   'El precio siempre se paga.\n\n' +
                   'El ático es la última cerradura. No dejen que vea la luz.'
        },
        pagina3: {
            titulo: 'Página 3',
            lugar: 'El sótano · suelo',
            estilo: 'adulta', diario: true,
            texto: 'La niña se ha ido y el espíritu ha regresado.\n\n' +
                   'El cementerio es el único camino, la única salida.\n\n' +
                   'Necesitamos el objeto de la caja de música para el conjuro final.'
        },
        pagina4: {
            titulo: 'Página 4',
            lugar: 'El ático · baúl',
            estilo: 'adulta', diario: true,
            texto: 'Elia fue la primera. El sacrificio siempre es el mismo.\n\n' +
                   'El objeto de la caja la calma. Úsalo en el final.'
        },
        etiqueta: {
            titulo: '',
            estilo: 'etiqueta',
            texto: 'Para Elia'
        },
        lapida: {
            titulo: 'ELIA',
            estilo: 'lapida',
            texto: '1980 — 1988\n\n«Que la música te guarde»'
        }
    };

    /* ---------- Finales ---------- */
    const FINALES = {
        verdadero: {
            tipo: 'Final verdadero',
            titulo: 'Descanso',
            texto: 'Elia ha recuperado a Puppet.\nY la cabaña, por fin, está vacía.'
        },
        normal: {
            tipo: 'Final',
            titulo: 'La nana',
            texto: 'La caja de música suena cada noche a las 3:10.\nQuizá le faltaba algo.'
        },
        malo: {
            tipo: 'Final malo',
            titulo: 'El precio',
            texto: '«Elia fue la primera. El sacrificio siempre es el mismo.»\nEl precio siempre se paga.'
        }
    };

    /* ---------- Sonidos ----------
       archivo: ruta a un mp3 de la carpeta audio/ (si existe se usa ese).
       sintetico: sonido generado por el navegador si el archivo no está.
       Para usar tu propio audio, pon aquí el nombre del archivo.          */
    const SONIDOS = {
        cerrada:           { archivo: 'audio/Puerta_PasilloArriba.mp3', sintetico: 'golpe' },
        puertaHabitacion1: { archivo: 'audio/Puerta_Habitacion1.mp3',   sintetico: 'puerta' },
        puertaHabitacion2: { archivo: 'audio/Puerta_Habitacion2.mp3',   sintetico: 'puerta' },
        escaleraAtico:     { archivo: 'audio/Escalera_Atico.mp3',       sintetico: 'puerta' },
        aticoInteraccion:  { archivo: 'audio/Atico_Interaccion.mp3',    sintetico: 'golpe' },
        cajaMusica:        { archivo: 'audio/Puppet_MusicBox.mp3',      sintetico: 'cajaMusica' },
        // Sonidos nuevos: si consigues un mp3, escribe aquí su ruta (p. ej. 'audio/Portazo.mp3')
        puerta:   { archivo: null, sintetico: 'puerta' },
        llave:    { archivo: null, sintetico: 'llave' },
        temblor:  { archivo: null, sintetico: 'temblor' },
        portazo:  { archivo: null, sintetico: 'portazo' },
        whoosh:   { archivo: null, sintetico: 'whoosh' },
        boom:     { archivo: null, sintetico: 'boom' },
        susurro:  { archivo: null, sintetico: 'susurro' },
        objeto:   { archivo: null, sintetico: 'objeto' },
        papel:    { archivo: null, sintetico: 'papel' },
        latido:   { archivo: null, sintetico: 'latido' },
        ambiente: { archivo: null, sintetico: 'drone' }
    };

    window.HW_DATOS = { ICONO, OBJETOS, NOTAS, FINALES, SONIDOS };
})();
