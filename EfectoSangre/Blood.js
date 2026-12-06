class EfectoSangre {
    constructor() {
        this.contenedor = document.querySelector('.efecto-sangre');
        this.iniciarEfecto();
    }

    iniciarEfecto() {
        this.crearChorroPrincipal();
        
        // Crear gotas colgadas después del chorro
        setTimeout(() => {
            this.crearGotasColgadas();
        }, 1500);
    }

    crearChorroPrincipal() {
        const chorro = document.createElement('div');
        chorro.className = 'chorro-sangre';
        
        // Posición aleatoria del chorro
        const posicion = 20 + Math.random() * 60;
        chorro.style.left = `${posicion}%`;
        
        this.contenedor.appendChild(chorro);
    }

    crearGotasColgadas() {
        const numGotas = 5 + Math.floor(Math.random() * 4); // 5-8 gotas
        
        for (let i = 0; i < numGotas; i++) {
            setTimeout(() => {
                this.crearGotaIndividual(i);
            }, i * 200);
        }
    }

    crearGotaIndividual(index) {
        const gota = document.createElement('div');
        gota.className = `gota-colgada gota-dinamica-${index}`;
        
        // Posición aleatoria
        const posicion = 10 + Math.random() * 80;
        const tamaño = 6 + Math.random() * 12;
        const alturaInicio = 50 + Math.random() * 40;
        
        // Estilos dinámicos
        gota.style.cssText = `
            left: ${posicion}%;
            top: ${alturaInicio}%;
            width: ${tamaño}px;
            height: ${tamaño * 1.5}px;
            opacity: 0;
            animation: 
                aparecerGota 0.5s ease-out forwards,
                gotaColgando ${1.5 + Math.random()}s ${0.5 + Math.random()}s ease-in-out infinite;
        `;
        
        this.contenedor.appendChild(gota);
        
        // Crear efecto de goteo continuo
        this.crearGoteoContinuo(gota, index);
    }

    crearGoteoContinuo(gota, index) {
        const intervalo = 2000 + Math.random() * 3000;
        
        setInterval(() => {
            this.crearMiniGota(gota);
        }, intervalo);
    }

    crearMiniGota(gotaPadre) {
        const rect = gotaPadre.getBoundingClientRect();
        const miniGota = document.createElement('div');
        
        miniGota.style.cssText = `
            position: absolute;
            top: ${rect.bottom}px;
            left: ${rect.left + rect.width / 2}px;
            width: 3px;
            height: 5px;
            background: #FF0000;
            border-radius: 50%;
            transform: translateX(-50%);
            animation: caerMiniGota 1.5s ease-in forwards;
        `;
        
        document.body.appendChild(miniGota);
        
        // Remover después de la animación
        setTimeout(() => {
            miniGota.remove();
        }, 1500);
    }
}

// Añadir keyframes dinámicamente para las mini-gotas
const estiloDinamico = document.createElement('style');
estiloDinamico.textContent = `
    @keyframes caerMiniGota {
        0% {
            transform: translate(-50%, 0) scale(1);
            opacity: 1;
        }
        50% {
            transform: translate(-50%, 100px) scale(0.8);
            opacity: 0.7;
        }
        100% {
            transform: translate(-50%, 200px) scale(0.3);
            opacity: 0;
        }
    }
`;
document.head.appendChild(estiloDinamico);

// Iniciar efecto cuando la página cargue
document.addEventListener('DOMContentLoaded', () => {
    new EfectoSangre();
});

// Función para reiniciar el efecto (útil para testing)
function reiniciarEfectoSangre() {
    document.querySelectorAll('.chorro-sangre, .gota-colgada').forEach(el => el.remove());
    setTimeout(() => new EfectoSangre(), 500);
}