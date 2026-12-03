const CURRENT_APP_VERSION = "1.1";
const GITHUB_PAGES_URL = "https://github.io";

let usersDB = JSON.parse(localStorage.getItem('midparty_users')) || [];
let currentUser = JSON.parse(localStorage.getItem('midparty_current_user')) || null;
let mySeatIndex = -1;
let isMicOn = false;
let micStream = null;
let seatsData = Array(35).fill(null);

window.onload = function() {
    initNetworkMonitor();
    checkForInAppUpdates();
    if (currentUser) {
        enterPartyRoom();
    }
};

// --- 1. REAL-TIME NETWORK DETECTOR ---
function initNetworkMonitor() {
    const banner = document.getElementById('network-banner');
    if (!banner) return;

    function updateOnlineStatus() {
        if (!navigator.onLine) {
            banner.innerText = "⚠️ No Internet Connection! Showing offline cached screen.";
            banner.className = "network-banner";
            banner.classList.remove('hidden');
        } else {
            const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
            if (conn && (conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g' || conn.downlink < 0.5)) {
                banner.innerText = "🐢 Slow Network Detected! Voice & rooms may load slowly.";
                banner.className = "network-banner slow";
                banner.classList.remove('hidden');
            } else {
                banner.classList.add('hidden');
            }
        }
    }

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    setInterval(updateOnlineStatus, 3000);
    updateOnlineStatus();
}

function executeWithNetworkCheck(loadingMessage, callback) {
    const loader = document.getElementById('loading-overlay');
    const loaderText = document.getElementById('loading-text');

    if (!navigator.onLine) {
        alert("⚠️ No Internet Connection! Please turn on Mobile Data or Wi-Fi.");
        return;
    }

    if (loader && loaderText) {
        loaderText.innerText = loadingMessage;
        loader.classList.remove('hidden');
    }

    setTimeout(() => {
        if (loader) loader.classList.add('hidden');
        try {
            callback();
        } catch (err) {
            console.error(err);
        }
    }, 600);
}

// --- 2. IN-APP UPDATE SYSTEM ---
async function checkForInAppUpdates() {
    if (!navigator.onLine) return;
    const savedVer = localStorage.getItem('midparty_installed_version') || CURRENT_APP_VERSION;

    try {
        const res = await fetch(`${GITHUB_PAGES_URL}/version.json?t=${Date.now()}`);
        if (!res.ok) return;
        const data = await res.json();

        if (data.version && data.version !== savedVer) {
            window.latestRemoteVersion = data.version;
            const msgEl = document.getElementById('update-msg');
            const modalEl = document.getElementById('update-modal');
            if (msgEl) msgEl.innerText = data.message || "New features and improvements are ready!";
            if (modalEl) modalEl.classList.remove('hidden');
        }
    } catch (e) {}
}

function applyInAppUpdate() {
    if (!navigator.onLine) {
        alert("⚠️ Internet required to download update!");
        return;
    }
    document.getElementById('update-modal').classList.add('hidden');
    executeWithNetworkCheck("🚀 Downloading & Applying Update...", () => {
        if (window.latestRemoteVersion) {
            localStorage.setItem('midparty_installed_version', window.latestRemoteVersion);
        }
        window.location.href = `${GITHUB_PAGES_URL}/index.html?v=${Date.now()}`;
    });
}

function dismissUpdate() {
    document.getElementById('update-modal').classList.add('hidden');
}

// --- 3. LOGIN & 8-DIGIT ID SYSTEM ---
function showForm(formId) {
    document.getElementById('login-options').classList.add('hidden');
    document.getElementById('id-form').classList.add('hidden');
    document.getElementById('email-form').classList.add('hidden');
    document.getElementById('phone-form').classList.add('hidden');
    document.getElementById(formId).classList.remove('hidden');
}

function backToOptions() {
    document.getElementById('id-form').classList.add('hidden');
    document.getElementById('email-form').classList.add('hidden');
    document.getElementById('phone-form').classList.add('hidden');
    document.getElementById('login-options').classList.remove('hidden');
}

function generateUnique8DigitID() {
    let newId;
    let exists = true;
    while (exists) {
        newId = Math.floor(10000000 + Math.random() * 90000000).toString();
        exists = usersDB.some(u => u.mpId === newId);
    }
    return newId;
}

function loginWithID() {
    const idInput = document.getElementById('login-mp-id').value.trim();
    const passInput = document.getElementById('login-mp-pass').value.trim();

    if (idInput.length !== 8 || !passInput) {
        alert("Please enter your valid 8-Digit MidParty ID and Password.");
        return;
    }

    executeWithNetworkCheck("Verifying MidParty ID...", () => {
        const user = usersDB.find(u => u.mpId === idInput && u.password === passInput);
        if (user) {
            currentUser = user;
            localStorage.setItem('midparty_current_user', JSON.stringify(currentUser));
            enterPartyRoom();
        } else {
            alert("Invalid 8-Digit ID or Password!");
        }
    });
}

function loginWithEmail() {
    const name = document.getElementById('email-name').value.trim() || "User";
    const email = document.getElementById('user-email').value.trim().toLowerCase();
    const pass = document.getElementById('email-pass').value.trim();

    if (!email || !pass) {
        alert("Please enter Email and Password.");
        return;
    }

    executeWithNetworkCheck("Connecting to Party Server...", () => {
        let user = usersDB.find(u => u.email === email);
        if (user) {
            if (user.password === pass) {
                currentUser = user;
            } else {
                alert("Wrong password for this Email!");
                return;
            }
        } else {
            const fixedId = generateUnique8DigitID();
            user = { mpId: fixedId, name: name, email: email, phone: "", password: pass };
            usersDB.push(user);
            localStorage.setItem('midparty_users', JSON.stringify(usersDB));
            currentUser = user;
            alert(`🎉 Account Created!\nYour Fixed 8-Digit MidParty ID is: ${fixedId}\nSave this ID to login anytime!`);
        }
        localStorage.setItem('midparty_current_user', JSON.stringify(currentUser));
        enterPartyRoom();
    });
}

function loginWithPhone() {
    const name = document.getElementById('phone-name').value.trim() || "User";
    const phone = document.getElementById('user-phone').value.trim();
    const pass = document.getElementById('phone-pass').value.trim();

    if (phone.length < 10 || !pass) {
        alert("Please enter a valid 10-digit Phone Number and Password.");
        return;
    }

    executeWithNetworkCheck("Connecting to Party Server...", () => {
        let user = usersDB.find(u => u.phone === phone);
        if (user) {
            if (user.password === pass) {
                currentUser = user;
            } else {
                alert("Wrong password for this Phone Number!");
                return;
            }
        } else {
            const fixedId = generateUnique8DigitID();
            user = { mpId: fixedId, name: name, email: "", phone: phone, password: pass };
            usersDB.push(user);
            localStorage.setItem('midparty_users', JSON.stringify(usersDB));
            currentUser = user;
            alert(`🎉 Account Created!\nYour Fixed 8-Digit MidParty ID is: ${fixedId}\nSave this ID to login anytime!`);
        }
        localStorage.setItem('midparty_current_user', JSON.stringify(currentUser));
        enterPartyRoom();
    });
}

// --- 4. PARTY ROOM, SEATS & CHAT (FIXED) ---
function enterPartyRoom() {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('party-room').classList.remove('hidden');
    if (currentUser && currentUser.mpId) {
        document.getElementById('user-badge').innerText = `ID: ${currentUser.mpId}`;
    }
    renderSeats();
    addChatMessage(`✨ ${currentUser ? currentUser.name : 'User'} joined the room!`, "system");
}

function logoutUser() {
    if (isMicOn) toggleMic();
    localStorage.removeItem('midparty_current_user');
    currentUser = null;
    mySeatIndex = -1;
    seatsData = Array(35).fill(null);
    document.getElementById('party-room').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    backToOptions();
}

function renderSeats() {
    const grid = document.getElementById('seats-grid');
    if (!grid) return;
    grid.innerHTML = '';

    for (let i = 0; i < 35; i++) {
        const seatDiv = document.createElement('div');
        const occupant = seatsData[i];
        const isMine = occupant && currentUser && occupant.mpId === currentUser.mpId;

        seatDiv.className = 'seat' + (occupant ? ' occupied' : '') + (isMine && isMicOn ? ' speaking' : '');
        seatDiv.onclick = () => handleSeatClick(i);

        seatDiv.innerHTML = `
            <div class="seat-avatar">${occupant ? '😎' : '💺'}</div>
            <div class="seat-name">${occupant ? occupant.name : 'Seat ' + (i + 1)}</div>
        `;
        grid.appendChild(seatDiv);
    }
}

function handleSeatClick(index) {
    if (!currentUser) return;

    if (seatsData[index] && seatsData[index].mpId !== currentUser.mpId) {
        alert("This seat is already occupied!");
        return;
    }

    executeWithNetworkCheck(`Connecting to Seat ${index + 1}...`, () => {
        if (mySeatIndex === index) {
            seatsData[index] = null;
 mySeatIndex = -1;
if (isMicOn) toggleMic();
addChatMessage(${currentUser.name} left Seat ${index + 1}., "system");
} else {
if (mySeatIndex !== -1) {
seatsData[mySeatIndex] = null;
}
seatsData[index] = { mpId: currentUser.mpId, name: currentUser.name };
mySeatIndex = index;
addChatMessage(${currentUser.name} sat on Seat ${index + 1}., "system");
}
renderSeats();
});
}
async function toggleMic() {
if (!navigator.onLine) {
alert("⚠️ No Internet! Cannot turn on Voice Mic.");
return;
}
if (mySeatIndex === -1) {
alert("Please tap a seat first to sit down before turning on your Mic!");
return;
}
const micBtn = document.getElementById('mic-btn');
if (!isMicOn) {
try {
micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
isMicOn = true;
micBtn.innerText = "🎙️ Mic On";
micBtn.className = "control-btn mic-on";
} catch (err) {
alert("Microphone permission denied! Please allow mic access in Android settings.");
}
} else {
if (micStream) {
micStream.getTracks().forEach(track => track.stop());
}
isMicOn = false;
micBtn.innerText = "🎤 Mic Off";
micBtn.className = "control-btn mic-off";
}
renderSeats();
}
function sendMessage() {
if (!navigator.onLine) {
alert("⚠️ No Internet! Message cannot be sent.");
return;
}
const input = document.getElementById('chat-input');
if (!input) return;
const text = input.value.trim();
if (!text) return;
const senderName = currentUser ? currentUser.name : "User";
addChatMessage(${senderName}: ${text});
input.value = '';
}
function sendGift() {
if (!navigator.onLine) {
alert("⚠️ No Internet! Cannot send gift.");
return;
}
const senderName = currentUser ? currentUser.name : "User";
addChatMessage(🎁 ${senderName} sent a Super Rocket Gift to the room! 🚀, "gift");
}
function toggleMusic() {
const senderName = currentUser ? currentUser.name : "User";
addChatMessage(🎵 Background Party Music toggled by ${senderName}., "system");
}
function addChatMessage(msg, type = "") {
const chatBox = document.getElementById('chat-box');
if (!chatBox) return;
const div = document.createElement('div');
div.className = 'chat-msg ' + type;
div.innerText = msg;
chatBox.appendChild(div);
chatBox.scrollTop = chatBox.scrollHeight;
}
