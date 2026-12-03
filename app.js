const CURRENT_APP_VERSION = "1.1";
const RAW_BASE_URL = "https://githubusercontent.com";

// ସେଭ୍ ହୋଇଥିବା ନୂଆ ଅପଡେଟ୍ ଲୋଡ୍ କରିବା ପାଇଁ
(function loadCachedUpdate() {
    const css = localStorage.getItem('midparty_cached_css');
    const js = localStorage.getItem('midparty_cached_js');
    if (css) { const s = document.createElement('style'); s.innerHTML = css; document.head.appendChild(s); }
    if (js && !window.__mpUpdated) { window.__mpUpdated = true; new Function(js)(); throw new Error("Updated"); }
})();

let usersDB = JSON.parse(localStorage.getItem('midparty_users')) || [];
let currentUser = JSON.parse(localStorage.getItem('midparty_current_user')) || null;
let mySeatIndex = -1, isMicOn = false, micStream = null, seatsData = Array(35).fill(null);

window.onload = function() {
    initNetworkMonitor();
    checkForInAppUpdates();
    if (currentUser) enterPartyRoom();
};
 async function checkRealNet() {
    const c = new AbortController();
    const id = setTimeout(() => c.abort(), 5000);
    try {
        await fetch("https://google.com" + Date.now(), { mode: 'no-cors', cache: 'no-store', signal: c.signal });
        clearTimeout(id); return true;
    } catch (e) { clearTimeout(id); return false; }
}

function initNetworkMonitor() {
    const banner = document.getElementById('network-banner');
    if (!banner) return;
    async function ping() {
        const ok = await checkRealNet();
        if (!ok) {
            banner.innerText = "⚠️ No Internet Connection! Showing offline screen.";
            banner.className = "network-banner";
            banner.classList.remove('hidden');
        } else banner.classList.add('hidden');
    }
    setInterval(ping, 5000); ping();
}

async function runWithNet(msg, cb) {
    const loader = document.getElementById('loading-overlay');
    const txt = document.getElementById('loading-text');
    if (loader && txt) { txt.innerText = msg; loader.classList.remove('hidden'); }
    const slow = setTimeout(() => { if (txt) txt.innerText = "⚠️ Net is slow, please wait..."; }, 2000);
    const ok = await checkRealNet();
    clearTimeout(slow);
    if (loader) loader.classList.add('hidden');
    if (!ok) { alert("⚠️ No Internet Connection!"); return; }
    cb();
}
async function checkForInAppUpdates() {
    const savedVer = localStorage.getItem('midparty_installed_version') || CURRENT_APP_VERSION;
    try {
        const res = await fetch(`${RAW_BASE_URL}/version.json?t=${Date.now()}`, { cache: 'no-store' });
        const data = await res.json();
        if (data.version && data.version !== savedVer) {
            window.latestRemoteVersion = data.version;
            document.getElementById('update-msg').innerText = data.message || "New update ready!";
            document.getElementById('update-modal').classList.remove('hidden');
        }
    } catch (e) {}
}

async function applyInAppUpdate() {
    document.getElementById('update-modal').classList.add('hidden');
    try {
        const [cssRes, jsRes] = await Promise.all([
            fetch(`${RAW_BASE_URL}/style.css?t=${Date.now()}`, { cache: 'no-store' }),
            fetch(`${RAW_BASE_URL}/app.js?t=${Date.now()}`, { cache: 'no-store' })
        ]);
        localStorage.setItem('midparty_cached_css', await cssRes.text());
        localStorage.setItem('midparty_cached_js', await jsRes.text());
        if (window.latestRemoteVersion) localStorage.setItem('midparty_installed_version', window.latestRemoteVersion);
        alert("✅ Update Completed!");
        location.reload();
    } catch (err) { alert("⚠️ Update failed! Check internet."); }
}

function dismissUpdate() { document.getElementById('update-modal').classList.add('hidden'); }
const CURRENT_APP_VERSION = "1.1";
const RAW_BASE_URL = "https://githubusercontent.com";
let usersDB = JSON.parse(localStorage.getItem('midparty_users')) || [];
let currentUser = JSON.parse(localStorage.getItem('midparty_current_user')) || null;
let mySeatIndex = -1, isMicOn = false, micStream = null, seatsData = Array(35).fill(null);

window.onload = function() {
    initNetworkMonitor();
    checkForInAppUpdates();
    if (currentUser) enterPartyRoom();
};

function initNetworkMonitor() {
    const banner = document.getElementById('network-banner');
    if (!banner) return;
    function updateStatus() {
        if (!navigator.onLine) {
            banner.innerText = "⚠️ No Internet Connection! Showing offline screen.";
            banner.className = "network-banner";
            banner.classList.remove('hidden');
        } else {
            banner.classList.add('hidden');
        }
    }
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    updateStatus();
}

function runWithNet(msg, cb) {
    const loader = document.getElementById('loading-overlay');
    const txt = document.getElementById('loading-text');
    if (!navigator.onLine) { alert("⚠️ No Internet Connection!"); return; }
    if (loader && txt) { txt.innerText = msg; loader.classList.remove('hidden'); }
    setTimeout(() => { if (loader) loader.classList.add('hidden'); cb(); }, 400);
}

async function checkForInAppUpdates() {
    if (!navigator.onLine) return;
    const savedVer = localStorage.getItem('midparty_installed_version') || CURRENT_APP_VERSION;
    try {
        const res = await fetch(`${RAW_BASE_URL}/version.json?t=${Date.now()}`);
        const data = await res.json();
        if (data.version && data.version !== savedVer) {
            window.latestRemoteVersion = data.version;
            document.getElementById('update-msg').innerText = data.message || "New update ready!";
            document.getElementById('update-modal').classList.remove('hidden');
        }
    } catch (e) {}
}

async function applyInAppUpdate() {
    document.getElementById('update-modal').classList.add('hidden');
    try {
        const [cssRes, jsRes] = await Promise.all([
            fetch(`${RAW_BASE_URL}/style.css?t=${Date.now()}`),
            fetch(`${RAW_BASE_URL}/app.js?t=${Date.now()}`)
        ]);
        localStorage.setItem('midparty_cached_css', await cssRes.text());
        localStorage.setItem('midparty_cached_js', await jsRes.text());
        if (window.latestRemoteVersion) localStorage.setItem('midparty_installed_version', window.latestRemoteVersion);
        alert("✅ Update Completed!");
        location.reload();
    } catch (err) { alert("⚠️ Update failed!"); }
}

function dismissUpdate() { document.getElementById('update-modal').classList.add('hidden'); }
function showForm(id) {
    ['login-options', 'id-form', 'email-form', 'phone-form'].forEach(f => document.getElementById(f).classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
}
function backToOptions() { showForm('login-options'); }

function gen8DigitID() {
    let id;
    do { id = Math.floor(10000000 + Math.random() * 90000000).toString(); } while (usersDB.some(u => u.mpId === id));
    return id;
}

function loginWithID() {
    const id = document.getElementById('login-mp-id').value.trim();
    const pass = document.getElementById('login-mp-pass').value.trim();
    if (id.length !== 8 || !pass) { alert("Enter 8-Digit ID & Password."); return; }
    runWithNet("Verifying ID...", () => {
        const user = usersDB.find(u => u.mpId === id && u.password === pass);
        if (user) { currentUser = user; localStorage.setItem('midparty_current_user', JSON.stringify(user)); enterPartyRoom(); }
        else alert("Invalid ID or Password!");
    });
}

function loginWithEmail() {
    const name = document.getElementById('email-name').value.trim() || "User";
    const email = document.getElementById('user-email').value.trim().toLowerCase();
    const pass = document.getElementById('email-pass').value.trim();
    if (!email || !pass) { alert("Enter Email & Password."); return; }
    runWithNet("Connecting...", () => {
        let user = usersDB.find(u => u.email === email);
        if (user) { if (user.password !== pass) { alert("Wrong password!"); return; } }
        else {
            user = { mpId: gen8DigitID(), name, email, phone: "", password: pass };
            usersDB.push(user); localStorage.setItem('midparty_users', JSON.stringify(usersDB));
            alert(`🎉 Account Created! Your 8-Digit ID: ${user.mpId}`);
        }
        currentUser = user; localStorage.setItem('midparty_current_user', JSON.stringify(user)); enterPartyRoom();
    });
}

function loginWithPhone() {
    const name = document.getElementById('phone-name').value.trim() || "User";
    const phone = document.getElementById('user-phone').value.trim();
    const pass = document.getElementById('phone-pass').value.trim();
    if (phone.length < 10 || !pass) { alert("Enter Phone & Password."); return; }
    runWithNet("Connecting...", () => {
        let user = usersDB.find(u => u.phone === phone);
        if (user) { if (user.password !== pass) { alert("Wrong password!"); return; } }
        else {
            user = { mpId: gen8DigitID(), name, email: "", phone, password: pass };
            usersDB.push(user); localStorage.setItem('midparty_users', JSON.stringify(usersDB));
            alert(`🎉 Account Created! Your 8-Digit ID: ${user.mpId}`);
        }
        currentUser = user; localStorage.setItem('midparty_current_user', JSON.stringify(user)); enterPartyRoom();
    });
}

function enterPartyRoom() {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('party-room').classList.remove('hidden');
    if (currentUser) document.getElementById('user-badge').innerText = `ID: ${currentUser.mpId}`;
    renderSeats();
    addChat(`✨ ${currentUser ? currentUser.name : 'User'} joined!`, "system");
}

function logoutUser() {
    if (isMicOn) toggleMic();
    localStorage.removeItem('midparty_current_user');
    currentUser = null; mySeatIndex = -1; seatsData = Array(35).fill(null);
    document.getElementById('party-room').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    backToOptions();
}

function renderSeats() {
    const grid = document.getElementById('seats-grid');
    if (!grid) return;
    grid.innerHTML = '';
    for (let i = 0; i < 35; i++) {
        const div = document.createElement('div');
        const occ = seatsData[i];
        div.className = 'seat' + (occ ? ' occupied' : '');
        div.onclick = () => handleSeatClick(i);
        div.innerHTML = `<div class="seat-avatar">${occ ? '😎' : '💺'}</div><div class="seat-name">${occ ? occ.name : 'Seat ' + (i + 1)}</div>`;
        grid.appendChild(div);
    }
}

function handleSeatClick(i) {
    if (!currentUser) return;
    if (seatsData[i] && seatsData[i].mpId !== currentUser.mpId) { alert("Occupied!"); return; }
    runWithNet(`Connecting Seat ${i + 1}...`, () => {
        if (mySeatIndex === i) { seatsData[i] = null; mySeatIndex = -1; if (isMicOn) toggleMic(); }
        else { if (mySeatIndex !== -1) seatsData[mySeatIndex] = null; seatsData[i] = currentUser; mySeatIndex = i; }
        renderSeats();
    });
}

async function toggleMic() {
    if (mySeatIndex === -1) { alert("Tap a seat first!"); return; }
    const btn = document.getElementById('mic-btn');
    if (!isMicOn) {
        try { micStream = await navigator.mediaDevices.getUserMedia({ audio: true }); isMicOn = true; btn.innerText = "🎙️ Mic On"; btn.className = "control-btn mic-on"; }
        catch (e) { alert("Mic permission denied!"); }
    } else {
        if (micStream) micStream.getTracks().forEach(t => t.stop());
        isMicOn = false; btn.innerText = "🎤 Mic Off"; btn.className = "control-btn mic-off";
    }
}

function sendMessage() {
    const inp = document.getElementById('chat-input');
    if (!inp || !inp.value.trim()) return;
    addChat(`${currentUser ? currentUser.name : 'User'}: ${inp.value.trim()}`);
    inp.value = '';
}
function sendGift() { addChat(`🎁 ${currentUser ? currentUser.name : 'User'} sent a Gift! 🚀`, "gift"); }
function toggleMusic() { addChat(`🎵 Music toggled.`, "system"); }
function addChat(msg, type = "") {
    const box = document.getElementById('chat-box');
    if (!box) return;
    const div = document.createElement('div');
    div.className = 'chat-msg ' + type; div.innerText = msg;
    box.appendChild(div); box.scrollTop = box.scrollHeight;
}
