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
            descripcion: 'Una llave de hierro con una etiqueta medio borrada: «Coc...». Abre la cocina.'
        },
        muneca: {
            nombre: 'Figurita de madera',
            icono: ICONO.muneca, color: '#d8b899',
            descripcion: 'Una bailarina de madera, diminuta, con los brazos levantados. Alguien la escondió para que nadie la encontrara.'
        },
        puppet: {
            nombre: 'Puppet',
            icono: ICONO.muneca, color: '#f0cfa8',
            descripcion: 'La bailarina de la caja de música de Elia. «Solo la canción entera la calma.»'
        },
        llave_sotano: {
            nombre: 'Llave del sótano',
            icono: ICONO.llave, color: '#9a9a9a',
            descripcion: 'Una llave grande, ennegrecida por el fuego. Abre el candado del sótano.'
        },
        llave_atico: {
            nombre: 'Llave del ático',
            icono: ICONO.llave, color: '#b0763a',
            descripcion: 'Una llave pequeña y oxidada. La etiqueta dice «Ático».'
        },
        caja_musica: {
            nombre: 'Caja de música',
            icono: ICONO.caja, color: '#e0c38c',
            descripcion: 'Una caja de música con una etiqueta: «Para Elia». Suena sola, sin cuerda. En el centro hay un hueco con la forma de una bailarina.'
        },
        llave_jardin: {
            nombre: 'Llave del jardín',
            icono: ICONO.llave, color: '#7fae7f',
            descripcion: 'Una llave cubierta de verdín. Abre la puerta del salón que da al jardín.'
        }
    };

    /* ---------- Hojas y carteles ----------
       estilo: rasgada | adulta | quemada | etiqueta | lapida | periodico
       titular: (solo periódico) el titular grande de la noticia
       diario: true  -> se guarda en la pestaña «Diario» de la mochila
       texto: también puede ser una función que recibe { vuelta, ruta, finales }
              (los finales vistos antes de esta partida) y devuelve el texto */
    const NOTAS = {
        // Solo en la segunda partida: el protagonista encuentra una hoja con su
        // propia letra. Lo que dice depende de los finales que ya se vieron.
        mi_letra: {
            nombre: 'Hoja con mi letra',
            titulo: 'Una hoja doblada',
            lugar: 'El salón · junto a la puerta',
            estilo: 'adulta', diario: true,
            firma: '— Yo',
            texto(info) {
                const f = info.finales || [];
                const t = ['Si estás leyendo esto, ya estuviste aquí. No te vas a acordar. Yo tampoco me acordaba.',
                           'No te fíes de tu memoria: la casa mueve las cosas de sitio.'];
                if (f.includes('malo')) t.push('Y no huyas. Los que huyen terminan en los rincones.');
                if (f.includes('normal')) t.push('No abras la caja si no tienes a Puppet. Lo que calmas sin él se viene contigo a casa.');
                if (!f.includes('verdadero')) {
                    // Pista para el final verdadero, según dónde esté Puppet en esta ruta
                    if (info.ruta === 'B') t.push('Ella no quiere la caja: quiere a Puppet. Ya no está en la muñeca. Se lo quitó y lo escondió donde dormían sus padres.');
                    else if (info.ruta === 'C') t.push('Ella no quiere la caja: quiere a Puppet. Y ahora lo tiene ella. Abajo, con ella.');
                    else t.push('Ella no quiere la caja: quiere a Puppet. Elia nunca lo soltó. Busca entre sus cosas.');
                }
                else t.push('La última vez la dejé descansar, lo juro. Entonces, ¿quién me llamó esta vez?');
                if (f.length >= 3) t.push('Ya lo sabes todo y aun así volviste. ¿Por qué siempre volvemos?');
                t.push('Son las 3:10. Siempre son las 3:10.');
                return t.join('\n');
            }
        },
        recorte: {
            nombre: 'Recorte de periódico',
            titulo: 'EL ECO DEL VALLE · Martes, 15 de noviembre de 1988',
            titular: 'Desaparece una niña de ocho años en una cabaña del bosque',
            lugar: 'El salón · cómoda',
            estilo: 'periodico', diario: true,
            texto: 'La pequeña E., de ocho años, desapareció en la madrugada del domingo de la casa familiar, ' +
                   'una cabaña aislada en pleno bosque.\n\n' +
                   'Sus padres aseguran que a las 3:10 les despertó la caja de música de su hija. ' +
                   'Cuando entraron en su cuarto, la cama estaba vacía y la ventana, cerrada por dentro.\n\n' +
                   'Las batidas de vecinos y de la Guardia Civil no han encontrado ningún rastro. ' +
                   'La familia abandonó la vivienda al día siguiente y se desconoce su paradero.'
        },
        pagina1: {
            titulo: 'Hoja de un cuaderno',
            lugar: 'Escrita por una niña · en la muñeca',
            estilo: 'rasgada', diario: true,
            texto: 'Ayer saqué a Puppet de mi cajita de música para que jugara con mi muñeca. ' +
                   'Desde entonces la música suena rota.\n\n' +
                   'Y por las noches hay una señora en el rincón de mi cuarto. Es muy alta y no tiene cara, ' +
                   'pero sé que me mira.\n\n' +
                   'Mamá dice que son pesadillas. Tengo miedo de que me encuentre.',
            firma: 'E.'
        },
        diario: {
            titulo: 'Diario quemado',
            lugar: 'Escrito por la madre · la cocina',
            estilo: 'quemada', diario: true,
            texto: '...la caja era de mi abuela. Me hizo prometer que nunca dejaría de sonar...\n\n' +
                   '...Puppet ya no baila. Elia lo ha escondido y no quiere decirme dónde...\n\n' +
                   '...la señora del rincón no tiene cara...\n\n' +
                   '...otra vez a las 3:10. Siempre a las 3:10...\n\n' +
                   '...la abuela decía que el precio...'
        },
        pagina2: {
            titulo: 'Diario del padre · I',
            lugar: 'El sótano · estantería',
            estilo: 'adulta', diario: true,
            texto: 'Lo hicimos anoche. La encerramos abajo, dentro del círculo, como decía el libro de la abuela. ' +
                   'Pero el ritual quedó incompleto: sin Puppet la canción no está entera, y sin la canción ella no duerme.\n\n' +
                   'El precio siempre se paga.\n\n' +
                   'He subido la caja al ático y he echado el candado. El ático es la última cerradura. ' +
                   'No dejen que vea la luz.'
        },
        pagina3: {
            titulo: 'Diario del padre · II',
            lugar: 'El sótano · suelo',
            estilo: 'adulta', diario: true,
            texto: 'Elia se ha ido. A las 3:10 la caja sonó sola y, cuando llegamos a su cuarto, la cama estaba vacía.\n\n' +
                   'Le hemos hecho una tumba en el cementerio de detrás del jardín, aunque esté vacía. ' +
                   'El cementerio es el único camino, la única salida.\n\n' +
                   'Necesitamos a Puppet para terminar el conjuro. Elia nunca nos dijo dónde lo escondió.'
        },
        pagina4: {
            titulo: 'Diario del padre · III',
            lugar: 'El ático · baúl',
            estilo: 'adulta', diario: true,
            texto: 'Elia fue la primera. No será la última. El sacrificio siempre es el mismo: ' +
                   'alguien se queda con ella para siempre.\n\n' +
                   'Solo la canción entera la calma. Si alguien encuentra a Puppet, que no abra la caja sin él.\n\n' +
                   'Que se lo devuelva a Elia.\n\nNos vamos mañana. Que Dios nos perdone.'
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
            texto: 'Elia ha recuperado a Puppet.\nY la cabaña, por fin, está en silencio.'
        },
        normal: {
            tipo: 'Final',
            titulo: 'La nana',
            texto: 'La caja de música suena cada noche a las 3:10.\nLe faltaba Puppet. Y ahora la sombra vive contigo.'
        },
        malo: {
            tipo: 'Final malo',
            titulo: 'El precio',
            texto: '«Elia fue la primera. No será la última.»\nEl precio siempre se paga.'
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
        ambiente: { archivo: null, sintetico: 'drone' },
        // Respiración agitada cuando el ritmo cardíaco pasa de 120 lpm.
        // Si guardas un audio como audio/Respiracion.mp3 se usa ese; si no, se genera.
        respiracion: { archivo: 'audio/Respiracion.mp3', sintetico: 'respiracion' },
        pasos:    { archivo: null, sintetico: 'pasos' },
        chillido: { archivo: null, sintetico: 'chillido' },
        zumbido:  { archivo: null, sintetico: 'zumbido' },
        golpe:    { archivo: null, sintetico: 'golpe' }
    };

    /* ---------- Precarga ----------
       Mientras se juega, el navegador descarga en segundo plano estas salas e
       imágenes para que los cambios de sala sean rápidos. Si añades una sala o
       una imagen nueva, añádela aquí. */
    const PRECARGA = [
        'cabana-interior.html', 'PasilloCentro.html', 'PasilloArriba.html', 'Habitacion1.html', 'Habitacion2.html',
        'Cocina.html', 'Sotano.html', 'SubirAtico.html', 'Atico.html', 'Jardin.html', 'TumbaMisteriosa.html',
        'images/InteriorCabana.jpg', 'images/PasilloCentro.jpg', 'images/PasilloArriba.jpg', 'images/Habitacion1.jpg',
        'images/Habitacion2.jpg', 'images/Cocina.jpg', 'images/Sotano.jpg', 'images/EscaleraHaciaAtico.jpg',
        'images/Atico.jpg', 'images/Jardin.jpg', 'images/EntradaCementerio.jpg', 'images/Cementerio.jpg'
    ];

    window.HW_DATOS = { ICONO, OBJETOS, NOTAS, FINALES, SONIDOS, PRECARGA };
})();
