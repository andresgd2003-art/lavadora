
// --- Variables Globales ---
let timerInterval;
let flashInterval;
let audioContext;
let oscillator;
let currentTimerDuration;
// Define los estados del ciclo para mayor claridad
let currentCycle = 'initialWash'; // Posibles valores: 'initialWash', 'firstRinse', 'additionalRinse'
let alarmLoopTimeout;
let wakeLock = null;

// --- Obtener Elementos del DOM ---
const startScreen = document.getElementById('startScreen');
const timerScreen = document.getElementById('timerScreen');
const firstRinsePromptScreen = document.getElementById('firstRinsePromptScreen');
const finalScreen = document.getElementById('finalScreen');
const completedScreen = document.getElementById('completedScreen');

const startBtn = document.getElementById('startBtn');
const cycleTitle = document.getElementById('cycleTitle');
const timerDisplay = document.getElementById('timerDisplay');
const detenerBtn = document.getElementById('detenerBtn');
const startFirstRinseBtn = document.getElementById('startFirstRinseBtn');
const enjuagueAdicionalBtn = document.getElementById('enjuagueAdicionalBtn');
const finalizarBtn = document.getElementById('finalizarBtn');
const restartAppBtn = document.getElementById('restartAppBtn');
const enableWakeLockBtn = document.getElementById('enableWakeLockBtn');

// Botones de atajo
const goToWashShortcutBtn = document.getElementById('goToWashShortcutBtn');
const goToFirstRinseShortcutBtn = document.getElementById('goToFirstRinseShortcutBtn');
const goToFinalShortcutBtn = document.getElementById('goToFinalShortcutBtn');

// --- Funciones de Control de Pantallas ---
function showScreen(screenId) {
    const screens = [startScreen, timerScreen, firstRinsePromptScreen, finalScreen, completedScreen];
    screens.forEach(screen => {
        screen.classList.toggle('active', screen.id === screenId);
    });
}

// --- Funciones del Temporizador ---
function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
}

function startTimer(durationInSeconds, onFinishCallback) {
    // Actualiza el título del ciclo en la pantalla del temporizador
    if (currentCycle === 'initialWash') {
        cycleTitle.textContent = 'Lavado Inicial';
    } else if (currentCycle === 'firstRinse') {
        cycleTitle.textContent = 'Primer Enjuague';
    } else if (currentCycle === 'additionalRinse') {
        cycleTitle.textContent = 'Enjuague Adicional';
    }

    currentTimerDuration = durationInSeconds;
    timerDisplay.textContent = formatTime(currentTimerDuration);
    detenerBtn.classList.add('hidden');

    if (timerInterval) clearInterval(timerInterval);

    timerInterval = setInterval(() => {
        currentTimerDuration--;
        timerDisplay.textContent = formatTime(currentTimerDuration);
        if (currentTimerDuration <= 0) {
            clearInterval(timerInterval);
            onFinishCallback();
        }
    }, 1000);
}

// --- Funciones de Alarma (Sonido y Flasheo) ---
function playBeep() {
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    stopBeep();
    oscillator = audioContext.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(900, audioContext.currentTime);
    const gainNode = audioContext.createGain();
    gainNode.gain.setValueAtTime(0.0001, audioContext.currentTime);
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.start(0);
    let currentBeatTime = audioContext.currentTime;
    const aggressivePattern = [{ volume: 0.8, duration: 0.1 }, { volume: 0.0001, duration: 0.05 }];
    const scheduleAggressivePattern = () => {
        let beatOffset = 0;
        aggressivePattern.forEach(item => {
            gainNode.gain.linearRampToValueAtTime(item.volume, currentBeatTime + beatOffset);
            beatOffset += item.duration;
        });
        const totalPatternDuration = aggressivePattern.reduce((acc, item) => acc + item.duration, 0);
        alarmLoopTimeout = setTimeout(() => {
            if (oscillator) {
                currentBeatTime = audioContext.currentTime;
                scheduleAggressivePattern();
            }
        }, totalPatternDuration * 1000);
    };
    scheduleAggressivePattern();
}

function stopBeep() {
    if (oscillator) {
        oscillator.stop();
        oscillator.disconnect();
        oscillator = null;
    }
    if (alarmLoopTimeout) {
        clearTimeout(alarmLoopTimeout);
        alarmLoopTimeout = null;
    }
}

function startFlashing() {
    let toggle = true;
    if (flashInterval) clearInterval(flashInterval);
    flashInterval = setInterval(() => {
        document.body.classList.toggle('flash-red', toggle);
        document.body.classList.toggle('flash-white', !toggle);
        toggle = !toggle;
    }, 300);
}

function stopFlashing() {
    clearInterval(flashInterval);
    document.body.classList.remove('flash-red', 'flash-white');
    document.body.style.backgroundColor = '#f3f4f6';
}

function activateAlarm() {
    playBeep();
    startFlashing();
    detenerBtn.classList.remove('hidden');
}

function stopAlarm() {
    stopBeep();
    stopFlashing();
    detenerBtn.classList.add('hidden');
}

// --- Wake Lock API ---
const requestWakeLock = async () => {
    try {
        wakeLock = await navigator.wakeLock.request('screen');
        console.log('Screen Wake Lock is active!');
        enableWakeLockBtn.textContent = 'Mantener Pantalla Activa (Activado)';
        enableWakeLockBtn.classList.add('btn-green');
        enableWakeLockBtn.classList.remove('btn-blue');
        wakeLock.addEventListener('release', () => {
            console.log('Screen Wake Lock was released');
            enableWakeLockBtn.textContent = 'Mantener Pantalla Activa (Desactivado)';
            enableWakeLockBtn.classList.remove('btn-green');
            enableWakeLockBtn.classList.add('btn-blue');
        });
    } catch (err) {
        console.error(`${err.name}, ${err.message}`);
    }
};

const releaseWakeLock = async () => {
    if (wakeLock) {
        await wakeLock.release();
        wakeLock = null;
        console.log('Screen Wake Lock is released!');
        enableWakeLockBtn.textContent = 'Mantener Pantalla Activa (Desactivado)';
        enableWakeLockBtn.classList.remove('btn-green');
        enableWakeLockBtn.classList.add('btn-blue');
    }
};

enableWakeLockBtn.addEventListener('click', () => {
    if (wakeLock) {
        releaseWakeLock();
    } else {
        requestWakeLock();
    }
});

document.addEventListener('visibilitychange', async () => {
    if (wakeLock !== null && document.visibilityState === 'visible') {
        await requestWakeLock();
    }
});

// --- Event Listeners ---

// Botón principal para iniciar el flujo normal
startBtn.addEventListener('click', () => {
    showScreen('timerScreen');
    currentCycle = 'initialWash';
    startTimer(955, activateAlarm); // 15 min 55 seg
});

// Botón para detener la alarma y avanzar a la siguiente etapa
detenerBtn.addEventListener('click', () => {
    stopAlarm();
    if (currentCycle === 'initialWash') {
        showScreen('firstRinsePromptScreen');
    } else { // 'firstRinse' y 'additionalRinse' van a la pantalla final
        showScreen('finalScreen');
    }
});

// Botón para iniciar el primer enjuague
startFirstRinseBtn.addEventListener('click', () => {
    showScreen('timerScreen');
    currentCycle = 'firstRinse';
    startTimer(955, activateAlarm);
});

// Botón para iniciar un enjuague adicional
enjuagueAdicionalBtn.addEventListener('click', () => {
    showScreen('timerScreen');
    currentCycle = 'additionalRinse';
    startTimer(955, activateAlarm);
});

// Botón para finalizar el proceso
finalizarBtn.addEventListener('click', () => {
    showScreen('completedScreen');
});

// Botón para reiniciar toda la aplicación
restartAppBtn.addEventListener('click', () => {
    showScreen('startScreen');
    currentCycle = 'initialWash';
});

// --- Listeners para los Atajos ---
goToWashShortcutBtn.addEventListener('click', () => {
    showScreen('timerScreen');
    currentCycle = 'initialWash';
    startTimer(955, activateAlarm);
});

goToFirstRinseShortcutBtn.addEventListener('click', () => {
    showScreen('timerScreen');
    currentCycle = 'firstRinse';
    startTimer(955, activateAlarm);
});

goToFinalShortcutBtn.addEventListener('click', () => {
    showScreen('finalScreen');
});

// --- Inicialización de la Aplicación ---
window.onload = () => showScreen('startScreen');
