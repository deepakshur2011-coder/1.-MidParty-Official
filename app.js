let peer = null;
let myStream = null;
let myName = "";
let roomId = "";
let isMicOn = true;
let isSeated = false;
const MAX_SEATS = 35;

const peers = {};
const calls = {};
const audioElements = {};
const memberInfo = {};

// UI Elements
const homeScreen = document.getElementById('home-screen');
const roomScreen = document.getElementById('room-screen');
const usernameInput = document.getElementById('username');
const roomInput = document.getElementById('room-input');
const createBtn = document.getElementById('create-btn');
const joinBtn = document.getElementById('join-btn');
const displayRoomId = document.getElementById('display-room-id');
const copyBtn = document.getElementById('copy-btn');
const participantsList = document.getElementById('participants-list');
const micBtn = document.getElementById('mic-btn');
const leaveBtn = document.getElementById('leave-btn');

// Status Badge
const statusBadge = document.createElement('div');
statusBadge.style.cssText = "font-size: 12px; color: #facc15; margin-bottom: 10px; font-weight: bold;";
roomScreen.insertBefore(statusBadge, document.querySelector('.room-info'));

// Seat Button
const seatBtn = document.createElement('button');
seatBtn.className = 'btn secondary';
seatBtn.style.marginBottom = '10px';
roomScreen.insertBefore(seatBtn, document.querySelector('.controls'));

// Get Microphone Access
async function getAudioStream() {
    try {
        myStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        return true;
    } catch (err) {
        alert("ମାଇକ୍ରୋଫୋନ୍ ଅନୁମତି (Microphone Permission) ଦିଅନ୍ତୁ!");
        return false;
    }
}

function generateRoomId() {
    return Math.floor(1000 + Math.random() * 9000).toString();
}

function getSeatedCount() {
    let count = isSeated ? 1 : 0;
    Object.values(memberInfo).forEach(m => {
        if (m.isSeated) count++;
    });
    return count;
}

function updateParticipantsUI() {
    const seatedCount = getSeatedCount();
    const totalRoomMembers = Object.keys(memberInfo).length + 1;

    participantsList.innerHTML = `
        <div style="grid-column: 1 / -1; color: #38bdf8; font-weight: bold; margin-bottom: 5px;">
            💺 Seats: ${seatedCount} / ${MAX_SEATS} &nbsp;|&nbsp; 👥 Room: ${totalRoomMembers}
        </div>
    `;

    if (isSeated) addMemberCard(`${myName} (You)`);
    Object.keys(memberInfo).forEach(id => {
        if (memberInfo[id].isSeated) addMemberCard(memberInfo[id].name);
    });

    const audienceList = [];
    if (!isSeated) audienceList.push(`${myName} (You)`);
    Object.keys(memberInfo).forEach(id => {
        if (!memberInfo[id].isSeated) audienceList.push(memberInfo[id].name);
    });

    if (audienceList.length > 0) {
        const audDiv = document.createElement('div');
        audDiv.style.cssText = "grid-column: 1 / -1; background: #0f172a; padding: 10px; border-radius: 10px; font-size: 13px; color: #94a3b8; text-align: left; margin-top: 5px;";
        audDiv.innerHTML = `<strong>👀 Audience:</strong> ${audienceList.join(', ')}`;
        participantsList.appendChild(audDiv);
    }

    if (isSeated) {
        seatBtn.innerText = "🚶 Leave Seat (ସିଟ୍ ଛାଡ଼ନ୍ତୁ)";
        micBtn.style.display = "block";
    } else {
        seatBtn.innerText = seatedCount >= MAX_SEATS ? "🚫 Seats Full (35/35)" : "🪑 Take Seat (ସିଟ୍ ରେ ବସନ୍ତୁ)";
        micBtn.style.display = "none";
    }
}

function addMemberCard(name) {
    const div = document.createElement('div');
    div.className = 'player-card active';
    div.innerText = `🎙️ ${name}`;
    participantsList.appendChild(div);
}

function broadcastStatus() {
    Object.values(peers).forEach(conn => {
        if (conn.open) {
            conn.send({ type: 'status', name: myName, isSeated: isSeated });
        }
    });
    updateParticipantsUI();
}

function setupDataConnection(conn) {
    peers[conn.peer] = conn;

    conn.on('open', () => {
        statusBadge.innerText = "🟢 Connected to Room";
        statusBadge.style.color = "#4ade80";
        conn.send({
            type: 'sync',
            name: myName,
            isSeated: isSeated,
            knownPeers: Object.keys(peers)
        });
    });

    conn.on('data', (data) => {
        if (data.type === 'sync') {
            memberInfo[conn.peer] = { name: data.name, isSeated: data.isSeated };
            updateParticipantsUI();

            if (data.knownPeers) {
                data.knownPeers.forEach(pId => {
                    if (pId !== peer.id && !peers[pId]) {
                        const newConn = peer.connect(pId);
                        setupDataConnection(newConn);
                    }
                });
            }

            if (isSeated && myStream && !calls[conn.peer]) {
                const call = peer.call(conn.peer, myStream);
                calls[conn.peer] = call;
            }
        } else if (data.type === 'status') {
            memberInfo[conn.peer] = { name: data.name, isSeated: data.isSeated };
            updateParticipantsUI();
        }
    });

    conn.on('close', () => {
        delete peers[conn.peer];
        delete memberInfo[conn.peer];
        if (audioElements[conn.peer]) {
            audioElements[conn.peer].remove();
            delete audioElements[conn.peer];
        }
        updateParticipantsUI();
    });
}

function setupPeerEvents() {
    peer.on('connection', (conn) => {
        setupDataConnection(conn);
    });

    peer.on('call', (call) => {
        call.answer(isSeated ? myStream : null);
        call.on('stream', (remoteStream) => {
            if (!audioElements[call.peer]) {
                const audio = document.createElement('audio');
                audio.srcObject = remoteStream;
                audio.autoplay = true;
                document.body.appendChild(audio);
                audioElements[call.peer] = audio;
            }
        });
    });
}

// Seat Toggle
seatBtn.addEventListener('click', async () => {
    if (!isSeated) {
        if (getSeatedCount() >= MAX_SEATS) {
            alert("ସମସ୍ତ ୩୫ଟି ସିଟ୍ ପୂର୍ଣ୍ଣ ହୋଇଯାଇଛି!");
            return;
        }
        if (!myStream) {
            const ok = await getAudioStream();
            if (!ok) return;
        }
        isSeated = true;
        isMicOn = true;
        myStream.getAudioTracks()[0].enabled = true;
        micBtn.innerText = "🎤 Mic ON";
        micBtn.className = "btn mic-on";

        Object.keys(peers).forEach(pId => {
            const call = peer.call(pId, myStream);
            calls[pId] = call;
        });
    } else {
        isSeated = false;
        if (myStream) myStream.getAudioTracks()[0].enabled = false;
        Object.values(calls).forEach(c => c.close());
        for (let k in calls) delete calls[k];
    }
    broadcastStatus();
});

// Create New Room (Instant UI Open)
createBtn.addEventListener('click', async () => {
    createBtn.innerText = "⏳ Creating Room...";
    createBtn.disabled = true;

    myName = usernameInput.value.trim() || "Host";
    if (!(await getAudioStream())) {
        createBtn.innerText = "➕ Create New Room";
        createBtn.disabled = false;
        return;
    }

    isSeated = true;
    roomId = generateRoomId();

    // Open Room Screen Immediately
    homeScreen.classList.add('hidden');
    roomScreen.classList.remove('hidden');
    displayRoomId.innerText = roomId;
    statusBadge.innerText = "🟡 Connecting Server...";
    updateParticipantsUI();

    peer = new Peer(`midparty-v1-${roomId}`, {
        config: {
            iceServers: [
                { urls: 'stun:://google.com' },
                { urls: 'stun:://google.com' }
            ]
        }
    });

    setupPeerEvents();

    peer.on('open', () => {
        statusBadge.innerText = "🟢 Room Live & Ready";
        statusBadge.style.color = "#4ade80";
    });

    peer.on('error', (err) => {
        statusBadge.innerText = "🔴 Server Error: " + err.type;
        statusBadge.style.color = "#f87171";
    });
});

// Join Existing Room
joinBtn.addEventListener('click', async () => {
    myName = usernameInput.value.trim() || "Member";
    roomId = roomInput.value.trim();
    if (roomId.length !== 4) {
        alert("ଦୟାକରି 4-Digit Room ID ଦିଅନ୍ତୁ!");
        return;
    }

    joinBtn.innerText = "⏳ Joining...";
    joinBtn.disabled = true;

    homeScreen.classList.add('hidden');
    roomScreen.classList.remove('hidden');
    displayRoomId.innerText = roomId;
    statusBadge.innerText = "🟡 Joining Room...";
    updateParticipantsUI();

    peer = new Peer({
        config: {
            iceServers: [
                { urls: 'stun:://google.com' },
                { urls: 'stun:://google.com' }
            ]
        }
    });

    setupPeerEvents();

    peer.on('open', () => {
        const hostPeerId = `midparty-v1-${roomId}`;
        const conn = peer.connect(hostPeerId);
        setupDataConnection(conn);
    });

    peer.on('error', (err) => {
        statusBadge.innerText = "🔴 Room ମିଳିଲା ନାହିଁ (" + err.type + ")";
        statusBadge.style.color = "#f87171";
    });
});

// Mic Mute / Unmute
micBtn.addEventListener('click', () => {
    if (!myStream || !isSeated) return;
    isMicOn = !isMicOn;
    myStream.getAudioTracks()[0].enabled = isMicOn;
    micBtn.innerText = isMicOn ? "🎤 Mic ON" : "🔇 Mic OFF";
    micBtn.className = isMicOn ? "btn mic-on" : "btn mic-off";
});

// Copy Room ID
copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(displayRoomId.innerText);
    copyBtn.innerText = "Copied!";
    setTimeout(() => copyBtn.innerText = "Copy", 2000);
});

// Leave Room
leaveBtn.addEventListener('click', () => {
    location.reload();
});
