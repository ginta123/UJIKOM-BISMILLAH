lucide.createIcons();

// ==================== OFFICIAL BBC MICRO:BIT UART UUIDS ====================
const MICROBIT_UART_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const MICROBIT_RX_CHAR_UUID      = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
const MICROBIT_TX_CHAR_UUID      = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

// Application State
let bleDevice = null;
let bleServer = null;
let writableCharacteristic = null;
let notifyCharacteristic = null;
let isConnected = false;
let isSimulationMode = false;
let holdToMoveAutoStop = true;
let activeHoldCmd = null;

// Antrean write agar tidak terjadi "GATT operation already in progress"
let gattWriteQueue = Promise.resolve();

const COMMAND_NAMES = {
    'F': 'Maju',
    'B': 'Mundur',
    'L': 'Kiri',
    'R': 'Kanan',
    'S': 'Stop'
};

// ==================== WEB BLUETOOTH CONNECT / DISCONNECT ====================
async function connectMicrobit() {
    if (!navigator.bluetooth) {
        setFeedbackBanner('Error: Browser tidak mendukung Web Bluetooth. Gunakan Chrome atau Edge!', 'error');
        return;
    }

    try {
        updateStatusUI('connecting', 'Status: Memindai...');
        setFeedbackBanner('Pilih perangkat BBC micro:bit pada jendela pop-up browser...', 'info');

        bleDevice = await navigator.bluetooth.requestDevice({
            filters: [{ namePrefix: 'BBC micro:bit' }],
            optionalServices: [MICROBIT_UART_SERVICE_UUID]
        });

        bleDevice.addEventListener('gattserverdisconnected', handleDisconnected);

        updateStatusUI('connecting', 'Status: Menghubungkan...');
        bleServer = await bleDevice.gatt.connect();

        const uartService = await bleServer.getPrimaryService(MICROBIT_UART_SERVICE_UUID);
        const characteristics = await uartService.getCharacteristics();

        writableCharacteristic = null;
        notifyCharacteristic = null;

        for (const char of characteristics) {
            if (char.properties.write || char.properties.writeWithoutResponse) {
                writableCharacteristic = char;
            }
            if (char.properties.notify) {
                notifyCharacteristic = char;
            }
        }

        if (!writableCharacteristic) {
            writableCharacteristic = await uartService.getCharacteristic(MICROBIT_RX_CHAR_UUID);
        }

        if (notifyCharacteristic) {
            try {
                await notifyCharacteristic.startNotifications();
            } catch (e) {
                console.warn('Notifikasi UART opsional dilewati:', e);
            }
        }

        isConnected = true;
        const devName = bleDevice.name || 'BBC micro:bit';
        updateStatusUI('connected', `Terhubung: ${devName}`, devName);
        setFeedbackBanner(`Berhasil terhubung ke ${devName}! Robot siap dikendalikan.`, 'success');

    } catch (err) {
        isConnected = false;
        updateStatusUI(isSimulationMode ? 'simulation' : 'disconnected');
        if (err.name === 'NotFoundError') {
            setFeedbackBanner('Pemindaian Bluetooth dibatalkan.', 'info');
        } else {
            setFeedbackBanner(`Gagal terhubung: ${err.message}`, 'error');
        }
    }
}

function disconnectMicrobit() {
    if (bleDevice && bleDevice.gatt.connected) {
        bleDevice.gatt.disconnect();
    } else {
        handleDisconnected();
    }
}

function handleDisconnected() {
    isConnected = false;
    writableCharacteristic = null;
    notifyCharacteristic = null;
    activeHoldCmd = null;
    updateStatusUI(isSimulationMode ? 'simulation' : 'disconnected');
    setFeedbackBanner('Koneksi Bluetooth micro:bit terputus.', 'error');
}

// ==================== MODE SIMULASI & HOLD TOGGLE ====================
function toggleSimulationMode() {
    isSimulationMode = !isSimulationMode;
    const btn = document.getElementById('btnSimMode');
    const dot = document.getElementById('simDot');

    if (isSimulationMode) {
        btn.className = 'flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-400/15 border border-cyan-300/60 text-xs font-semibold text-cyan-200 transition backdrop-blur-md shadow-[0_0_16px_rgba(6,182,212,0.25)]';
        dot.className = 'w-2 h-2 rounded-full bg-cyan-300 shadow-[0_0_8px_#67e8f9]';
        if (!isConnected) {
            updateStatusUI('simulation');
        }
        setFeedbackBanner('Mode Simulasi aktif! Kamu bisa menguji tombol tanpa perangkat fisik.', 'success');
    } else {
        btn.className = 'flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-navy-900/80 hover:bg-navy-850 border border-blue-400/30 text-xs font-medium text-slate-200 transition backdrop-blur-md';
        dot.className = 'w-2 h-2 rounded-full bg-slate-400';
        if (!isConnected) {
            updateStatusUI('disconnected');
            setFeedbackBanner('Mode Simulasi dimatikan. Hubungkan Bluetooth untuk mengendalikan robot.', 'info');
        }
    }
}

function toggleHoldBehavior() {
    holdToMoveAutoStop = !holdToMoveAutoStop;
    const label = document.getElementById('btnHoldToggle');
    label.textContent = holdToMoveAutoStop ? 'Mode Tahan: Auto-Stop ON' : 'Mode Klik: Auto-Stop OFF';
}

// ==================== UI STATE UPDATER ====================
function updateStatusUI(mode, customText = '', deviceName = 'Belum ada perangkat') {
    const dot = document.getElementById('connStatusDot');
    const text = document.getElementById('connStatusText');
    const headerName = document.getElementById('deviceHeaderName');
    const btnConnect = document.getElementById('btnConnect');
    const btnDisconnect = document.getElementById('btnDisconnect');

    if (mode === 'connected') {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-limeglow-400 shadow-[0_0_10px_#c8f53d]';
        text.textContent = customText;
        text.className = 'text-limeglow-400 font-semibold';
        headerName.textContent = deviceName;
        headerName.className = 'text-xs text-limeglow-400 font-semibold';

        btnConnect.disabled = true;
        btnConnect.classList.add('opacity-50', 'cursor-not-allowed');
        btnDisconnect.disabled = false;
        btnDisconnect.className = 'flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-coral-500 hover:bg-coral-600 text-white font-bold text-xs sm:text-sm shadow-[0_0_20px_rgba(240,84,60,0.4)] transition active:scale-95';
    } else if (mode === 'connecting') {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping';
        text.textContent = customText;
        text.className = 'text-amber-300 font-medium';
    } else if (mode === 'simulation') {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#67e8f9]';
        text.textContent = 'Mode Simulasi Aktif';
        text.className = 'text-cyan-200 font-semibold';
        headerName.textContent = 'Simulasi Siap';
        headerName.className = 'text-xs text-cyan-200 font-medium';

        btnConnect.disabled = false;
        btnConnect.classList.remove('opacity-50', 'cursor-not-allowed');
        btnDisconnect.disabled = true;
        btnDisconnect.className = 'flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-navy-950/70 border border-slate-700/70 text-slate-500 font-semibold text-xs sm:text-sm transition disabled:cursor-not-allowed';
    } else {
        dot.className = 'w-2.5 h-2.5 rounded-full bg-coral-500 animate-pulse';
        text.textContent = 'Status: Terputus';
        text.className = 'text-slate-100';
        headerName.textContent = 'Belum ada perangkat';
        headerName.className = 'text-xs text-blue-200/75 font-medium';

        btnConnect.disabled = false;
        btnConnect.classList.remove('opacity-50', 'cursor-not-allowed');
        btnDisconnect.disabled = true;
        btnDisconnect.className = 'flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-navy-950/70 border border-slate-700/70 text-slate-500 font-semibold text-xs sm:text-sm transition disabled:cursor-not-allowed';
    }
}

function setFeedbackBanner(message, type = 'info') {
    const banner = document.getElementById('feedbackBanner');
    banner.textContent = message;

    banner.classList.remove('animate-shake');
    void banner.offsetWidth;

    if (type === 'error') {
        banner.className = 'w-full py-2.5 px-4 rounded-2xl bg-rose-950/85 border border-coral-500/65 text-center text-xs font-semibold text-rose-200 shadow-[0_0_22px_rgba(244,63,94,0.28)] animate-shake transition-all';
    } else if (type === 'success') {
        banner.className = 'w-full py-2.5 px-4 rounded-2xl bg-limeglow-400/12 border border-limeglow-400/45 text-center text-xs font-semibold text-limeglow-400 transition-all';
    } else {
        banner.className = 'w-full py-2.5 px-4 rounded-2xl bg-navy-950/80 border border-blue-400/25 text-center text-xs font-medium text-blue-200/80 transition-all';
    }
}

// ==================== SEND ROBOT COMMAND ====================
function dispatchRobotCommand(cmd, isEmergency = false) {
    if (!isConnected && !isSimulationMode) {
        setFeedbackBanner("Error: Aktifkan 'Mode Simulasi' atau Hubungkan Bluetooth terlebih dahulu!", 'error');
        return false;
    }

    const badge = document.getElementById('lastCmdBadge');
    const label = document.getElementById('lastCmdLabel');
    badge.textContent = cmd;
    label.textContent = isEmergency ? '(E-STOP)' : `(${COMMAND_NAMES[cmd] || cmd})`;

    if (isConnected && writableCharacteristic) {
        const encoder = new TextEncoder();
        const payload = encoder.encode(`${cmd}\n`);

        gattWriteQueue = gattWriteQueue.then(async () => {
            try {
                if (writableCharacteristic.properties.writeWithoutResponse) {
                    await writableCharacteristic.writeValueWithoutResponse(payload);
                } else {
                    await writableCharacteristic.writeValue(payload);
                }
            } catch (err) {
                setFeedbackBanner(`Gagal mengirim perintah "${cmd}": ${err.message}`, 'error');
            }
        });

        setFeedbackBanner(
            isEmergency
                ? 'EMERGENCY STOP dikirim ke micro:bit! (S)'
                : `Terkirim ke micro:bit: ${cmd} (${COMMAND_NAMES[cmd] || cmd})`,
            isEmergency ? 'error' : 'success'
        );
    } else if (isSimulationMode) {
        setFeedbackBanner(
            isEmergency
                ? '[SIMULASI] EMERGENCY STOP diaktifkan! (S)'
                : `[SIMULASI] Perintah dikirim: ${cmd} (${COMMAND_NAMES[cmd] || cmd})`,
            isEmergency ? 'error' : 'success'
        );
    }

    return true;
}

function triggerEmergencyStop() {
    activeHoldCmd = null;
    document.querySelectorAll('.dpad-btn').forEach(b => b.classList.remove('is-active'));
    const estopBtn = document.getElementById('btnEstop');
    estopBtn.classList.add('is-active');
    setTimeout(() => estopBtn.classList.remove('is-active'), 180);

    dispatchRobotCommand('S', true);
}

// ==================== SETUP D-PAD 5 TOMBOL KLASIK ====================
function initControls() {
    const directions = ['F', 'B', 'L', 'R'];

    directions.forEach(cmd => {
        const btn = document.getElementById(`btn-${cmd}`);
        if (!btn) return;

        const onPress = (e) => {
            e.preventDefault();
            if (activeHoldCmd === cmd) return;
            btn.classList.add('is-active');
            const ok = dispatchRobotCommand(cmd);
            if (ok) {
                activeHoldCmd = cmd;
            } else {
                setTimeout(() => btn.classList.remove('is-active'), 160);
            }
        };

        const onRelease = (e) => {
            e.preventDefault();
            btn.classList.remove('is-active');
            if (activeHoldCmd === cmd) {
                activeHoldCmd = null;
                if (holdToMoveAutoStop) {
                    dispatchRobotCommand('S');
                }
            }
        };

        btn.addEventListener('touchstart', onPress, { passive: false });
        btn.addEventListener('touchend', onRelease, { passive: false });
        btn.addEventListener('touchcancel', onRelease, { passive: false });

        btn.addEventListener('mousedown', onPress);
        btn.addEventListener('mouseup', onRelease);
        btn.addEventListener('mouseleave', () => {
            if (activeHoldCmd === cmd) {
                btn.classList.remove('is-active');
                activeHoldCmd = null;
                if (holdToMoveAutoStop) dispatchRobotCommand('S');
            }
        });
    });

    // Center STOP Circle Button (S)
    const stopBtn = document.getElementById('btn-S');
    const handleStopClick = (e) => {
        e.preventDefault();
        activeHoldCmd = null;
        document.querySelectorAll('.dpad-btn').forEach(b => b.classList.remove('is-active'));
        stopBtn.classList.add('is-active');
        dispatchRobotCommand('S');
        setTimeout(() => stopBtn.classList.remove('is-active'), 180);
    };
    stopBtn.addEventListener('touchstart', handleStopClick, { passive: false });
    stopBtn.addEventListener('mousedown', handleStopClick);
}

// ==================== KEYBOARD SHORTCUTS (WASD / ARROWS / SPACE / ESC) ====================
const activeKeys = new Set();

window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

    const key = e.key.toLowerCase();
    if (activeKeys.has(key)) return;
    activeKeys.add(key);

    if (key === 'w' || key === 'arrowup') {
        e.preventDefault();
        document.getElementById('btn-F').classList.add('is-active');
        dispatchRobotCommand('F');
    } else if (key === 's' || key === 'arrowdown') {
        e.preventDefault();
        document.getElementById('btn-B').classList.add('is-active');
        dispatchRobotCommand('B');
    } else if (key === 'a' || key === 'arrowleft') {
        e.preventDefault();
        document.getElementById('btn-L').classList.add('is-active');
        dispatchRobotCommand('L');
    } else if (key === 'd' || key === 'arrowright') {
        e.preventDefault();
        document.getElementById('btn-R').classList.add('is-active');
        dispatchRobotCommand('R');
    } else if (e.code === 'Space' || e.key === 'Escape') {
        e.preventDefault();
        triggerEmergencyStop();
    }
});

window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    activeKeys.delete(key);

    const keyToCmd = {
        'w': 'F', 'arrowup': 'F',
        's': 'B', 'arrowdown': 'B',
        'a': 'L', 'arrowleft': 'L',
        'd': 'R', 'arrowright': 'R'
    };

    const cmd = keyToCmd[key];
    if (cmd) {
        document.getElementById(`btn-${cmd}`).classList.remove('is-active');
        if (holdToMoveAutoStop) {
            dispatchRobotCommand('S');
        }
    }
});

// ==================== TUTORIAL MODAL & COPY CODE ====================
function openTutorialModal() {
    document.getElementById('tutorialModal').classList.remove('hidden');
}

function closeTutorialModal() {
    document.getElementById('tutorialModal').classList.add('hidden');
}

function copyMakeCode() {
    const snippet = document.getElementById('makecodeSnippet').innerText;
    const textarea = document.createElement('textarea');
    textarea.value = snippet;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);

    const btn = document.getElementById('btnCopyCode');
    const originalHTML = btn.innerHTML;
    btn.innerHTML = `<i data-lucide="check" class="w-3 h-3 text-limeglow-400"></i><span class="text-limeglow-400">Tersalin!</span>`;
    lucide.createIcons();
    setTimeout(() => {
        btn.innerHTML = originalHTML;
        lucide.createIcons();
    }, 1800);
}

// ==================== LUMINOUS FLOATING PARTICLES CANVAS ====================
function initParticleBackground() {
    const canvas = document.getElementById('particleCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let particles = [];

    const palette = [
        'rgba(200, 245, 61, ', // Neon Lime
        'rgba(6, 182, 212, ',   // Electric Cyan
        'rgba(139, 92, 246, ',  // Soft Violet
        'rgba(224, 242, 254, '  // Crisp Ice White
    ];

    function resizeCanvas() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
        const count = Math.min(55, Math.max(24, Math.floor((width * height) / 24000)));
        particles = Array.from({ length: count }, () => createParticle(true));
    }

    function createParticle(randomY = false) {
        return {
            x: Math.random() * width,
            y: randomY ? Math.random() * height : height + 20,
            radius: Math.random() * 2.6 + 0.9,
            speedY: -(Math.random() * 0.45 + 0.15),
            speedX: (Math.random() - 0.5) * 0.3,
            alpha: Math.random() * 0.55 + 0.2,
            pulseSpeed: Math.random() * 0.02 + 0.008,
            phase: Math.random() * Math.PI * 2,
            color: palette[Math.floor(Math.random() * palette.length)]
        };
    }

    function animateParticles() {
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            p.x += p.speedX;
            p.y += p.speedY;
            p.phase += p.pulseSpeed;

            if (p.y < -20 || p.x < -20 || p.x > width + 20) {
                particles[i] = createParticle(false);
                continue;
            }

            const currentAlpha = Math.max(0.08, p.alpha + Math.sin(p.phase) * 0.18);

            const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 4);
            gradient.addColorStop(0, `${p.color}${currentAlpha})`);
            gradient.addColorStop(1, `${p.color}0)`);

            ctx.beginPath();
            ctx.fillStyle = gradient;
            ctx.arc(p.x, p.y, p.radius * 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.fillStyle = `${p.color}${Math.min(0.95, currentAlpha + 0.35)})`;
            ctx.arc(p.x, p.y, p.radius * 0.85, 0, Math.PI * 2);
            ctx.fill();

            for (let j = i + 1; j < particles.length; j++) {
                const p2 = particles[j];
                const dx = p.x - p2.x;
                const dy = p.y - p2.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 115) {
                    ctx.beginPath();
                    ctx.strokeStyle = `rgba(147, 197, 253, ${(1 - dist / 115) * 0.16})`;
                    ctx.lineWidth = 0.8;
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                }
            }
        }

        requestAnimationFrame(animateParticles);
    }

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();
    animateParticles();
}

const clickActions = new Map([
    ['toggleSimulationMode', toggleSimulationMode],
    ['openTutorialModal', openTutorialModal],
    ['connectMicrobit', connectMicrobit],
    ['disconnectMicrobit', disconnectMicrobit],
    ['toggleHoldBehavior', toggleHoldBehavior],
    ['triggerEmergencyStop', triggerEmergencyStop],
    ['closeTutorialModal', closeTutorialModal],
    ['copyMakeCode', copyMakeCode]
]);

document.querySelectorAll('[data-action]').forEach((button) => {
    const actionName = button.dataset.action;
    const action = clickActions.get(actionName);
    if (!action) {
        throw new Error(`Unknown UI action: ${actionName}`);
    }
    button.addEventListener('click', action);
});

window.addEventListener('DOMContentLoaded', () => {
    initControls();
    initParticleBackground();
});
