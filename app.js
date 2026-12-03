// --- DATABASE & USER STATE ---
let usersDB = JSON.parse(localStorage.getItem('midparty_users')) || [];
let currentUser = JSON.parse(localStorage.getItem('midparty_current_user')) || null;
let mySeatIndex = -1;
let isMicOn = false;
let micStream = null;
let seatsData = Array(35).fill(null);

// Auto-check if already logged in
window.onload = function() {
    if (currentUser) {
        enterPartyRoom();
    }
};

// --- NAVIGATION BETWEEN LOGIN OPTIONS ---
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

// --- GENERATE UNIQUE FIXED 8-DIGIT ID ---
function generateUnique8DigitID() {
    let newId;
    let exists = true;
    while (exists) {
        newId = Math.floor(10000000 + Math.random() * 90000000).toString();
        exists = usersDB.some(u => u.mpId === newId);
    }
    return newId;
}

// --- 1. LOGIN WITH 8-DIGIT MIDPARTY ID ---
function loginWithID() {
    const idInput = document.getElementById('login-mp-id').value.trim();
    const passInput = document.getElementById('login-mp-pass').value.trim();

    if (idInput.length !== 8 || !passInput) {
        alert("Please enter your valid 8-Digit MidParty ID and Password.");
        return;
    }

    const user = usersDB.find(u => u.mpId === idInput && u.password === passInput);
    if (user) {
        currentUser = user;
        localStorage.setItem('midparty_current_user', JSON.stringify(currentUser));
        enterPartyRoom();
    } else {
        alert("Invalid 8-Digit ID or Password!");
    }
}

// --- 2. LOGIN OR CREATE ACCOUNT WITH EMAIL ---
function loginWithEmail() {
    const name = document.getElementById('email-name').value.trim() || "User";
    const email = document.getElementById('user-email').value.trim().toLowerCase();
    const pass = document.getElementById('email-pass').value.trim();

    if (!email || !pass) {
        alert("Please enter Email and Password.");
        return;
    }

    let user = usersDB.find(u => u.email === email);
    if (user) {
        if (user.password === pass) {
            currentUser = user;
        } else {
            alert("Wrong password for this Email!");
            return;
        }
    } else {
        // Create New Account with Fixed 8-Digit ID
        const fixedId = generateUnique8DigitID();
        user = { mpId: fixedId, name: name, email: email, phone: "", password: pass };
        usersDB.push(user);
        localStorage.setItem('midparty_users', JSON.stringify(usersDB));
        currentUser = user;
        alert(`🎉 Account Created!\nYour Fixed 8-Digit MidParty ID is: ${fixedId}\nSave this ID to login anytime!`);
    }

    localStorage.setItem('midparty_current_user', JSON.stringify(currentUser));
    enterPartyRoom();
}

// --- 3. LOGIN OR CREATE ACCOUNT WITH PHONE ---
function loginWithPhone() {
    const name = document.getElementById('phone-name').value.trim() || "User";
    const phone = document.getElementById('user-phone').value.trim();
    const pass = document.getElementById('phone-pass').value.trim();

    if (phone.length < 10 || !pass) {
        alert("Please enter a valid 10-digit Phone Number and Password.");
        return;
    }

    let user = usersDB.find(u => u.phone === phone);
    if (user) {
        if (user.password === pass) {
            currentUser = user;
        } else {
            alert("Wrong password for this Phone Number!");
            return;
        }
    } else {
        // Create New Account with Fixed 8-Digit ID
        const fixedId = generateUnique8DigitID();
        user = { mpId: fixedId, name: name, email: "", phone: phone, password: pass };
        usersDB.push(user);
        localStorage.setItem('midparty_users', JSON.stringify(usersDB));
        currentUser = user;
        alert(`🎉 Account Created!\nYour Fixed 8-Digit MidParty ID is: ${fixedId}\nSave this ID to login anytime!`);
    }

    localStorage.setItem('midparty_current_user', JSON.stringify(currentUser));
    enterPartyRoom();
}

// --- ENTER 35-SEAT PARTY ROOM ---
function enterPartyRoom() {
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('party-room').classList.remove('hidden');
    document.getElementById('user-badge').innerText = `ID: ${currentUser.mpId}`;
    renderSeats();
    addChatMessage(`✨ ${currentUser.name} (ID: ${currentUser.mpId}) joined the room!`, "system");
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

// --- RENDER 35 SEATS ---
function renderSeats() {
    const grid = document.getElementById('seats-grid');
    grid.innerHTML = '';

    for (let i = 0; i < 35; i++) {
        const seatDiv = document.createElement('div');
        const occupant = seatsData[i];
        seatDiv.className = 'seat' + (occupant ? ' occupied' : '') + (occupant && isMicOn && i === mySeatIndex ? ' speaking' : '');
        seatDiv.onclick = () => handleSeatClick(i);

        seatDiv.innerHTML = `
            <div class="seat-avatar">${occupant ? '😎' : '💺'}</div>
            <div class="seat-name">${occupant ? occupant.name : 'Seat ' + (i + 1)}</div>
        `;
        grid.appendChild(seatDiv);
    }
}

function handleSeatClick(index) {
    if (seatsData[index] && seatsData[index].mpId !== currentUser.mpId) {
        alert("This seat is already occupied!");
        return;
    }

    if (mySeatIndex === index) {
        // Leave seat
        seatsData[index] = null;
        mySeatIndex = -1;
        if (isMicOn) toggleMic();
        addChatMessage(`${currentUser.name} left Seat ${index + 1}.`, "system");
    } else {
        // Move to new seat
        if (mySeatIndex !== -1) seatsData[mySeatIndex] = null;
        seatsData[index] = currentUser;
        mySeatIndex = index;
        addChatMessage(`${currentUser.name} sat on Seat ${index + 1}.`, "system");
    }
    renderSeats();
}

// --- MICROPHONE PERMISSION & TOGGLE ---
async function toggleMic() {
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

// --- CHAT, GIFT & MUSIC ---
function sendMessage() {
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text) return;
    addChatMessage(`${currentUser.name}: ${text}`);
    input.value = '';
}

function sendGift() {
    addChatMessage(`🎁 ${currentUser.name} sent a Super Rocket Gift to the room! 🚀`, "gift");
}

function toggleMusic() {
    addChatMessage(`🎵 Background Party Music toggled by ${currentUser.name}.`, "system");
}

function addChatMessage(msg, type = "") {
    const chatBox = document.getElementById('chat-box');
    const div = document.createElement('div');
    div.className = 'chat-msg ' + type;
    div.innerText = msg;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
}
