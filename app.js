let peer = null;
let myStream = null;
let myName = "";
let roomId = "";
let isMicOn = true;
let isSeated = false; // ସିଟ୍ ରେ ବସିଛନ୍ତି କି ନାହିଁ
const MAX_SEATS = 35; // ସର୍ବାଧିକ ୩୫ଟି ସିଟ୍

const peers = {}; // All connected peers (Data)
const calls = {}; // Active voice streams
const audioElements = {};
const memberInfo = {}; // { peerId: { name, isSeated } }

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

// Add Seat Toggle Button dynamically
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

// Generate 4-digit Room ID
function generateRoomId() {
    return Math.floor(1000 + Math.random() * 9000).toString();
}

// Count total seated members
function getSeatedCount() {
    let count = isSeated ? 1 : 0;
    Object.values(memberInfo).forEach(m => {
        if (m.isSeated) count++;
    });
    return count;
}

// Update Room UI (Seats & Audience)
function updateParticipantsUI() {
    const seatedCount = getSeatedCount();
    const totalRoomMembers = Object.keys(memberInfo).length + 1;

    participantsList.innerHTML = `
        <div style="grid-column: 1 / -1; color: #38bdf8; font-weight: bold; margin-bottom: 5px;">
            💺 Seats: ${seatedCount} / ${MAX_SEATS} &nbsp;|&nbsp; 👥 Room Members: ${totalRoomMembers}
        </div>
    `;

    // Show Seated Members first
    if (isSeated) {
        addMemberCard(`${myName} (You)`, true);
    }
    Object.keys(memberInfo).forEach(id => {
        if (memberInfo[id].isSeated) {
            addMemberCard(memberInfo[id].name, true);
        }
    });

    // Show Audience (Unseated) Members
    const audienceList = [];
    if (!isSeated) audienceList.push(`${myName} (You)`);
    Object.keys(memberInfo).forEach(id => {
        if (!memberInfo[id].isSeated) audienceList.push(memberInfo[id].name);
    });

    if (audienceList.length > 0) {
        const audDiv = document.createElement('div');
        audDiv.style.cssText = "grid-column: 1 / -1; background: #0f172a; padding: 10px; border-radius: 10px; font-size: 13px; color: #94a3b8; text-align: left; margin-top: 5px;";
        audDiv.innerHTML = `<strong>👀 Audience (ଶୁଣୁଛନ୍ତି):</strong> ${audienceList.join(', ')}`;
        participantsList.appendChild(audDiv);
    }

    // Update Seat & Mic Buttons
    if (isSeated) {
        seatBtn.innerText = "🚶 Leave Seat (ସିଟ୍ ଛାଡ଼ନ୍ତୁ)";
        micBtn.style.display = "block";
    } else {
        seatBtn.innerText = seatedCount >= MAX_SEATS ? "🚫 Seats Full (35/35)" : "🪑 Take Seat (ସିଟ୍ ରେ ବସନ୍ତୁ)";
        micBtn.style.display = "none";
    }
}

function addMemberCard(name, seated) {
    const div = document.createElement('div');
    div.className = 'player-card active';
    div.innerText = `🎙️ ${name}`;
    participantsList.appendChild(div);
}

// Broadcast my status (seated/unseated) to everyone
function broadcastStatus() {
    Object.values(peers).forEach(conn => {
        if (conn.open) {
            conn.send({ type: 'status', name: myName, isSeated: isSeated });
        }
    });
    updateParticipantsUI();
}

// Setup Data Connection with a peer
function setupDataConnection(conn) {
    peers[conn.peer] = conn;

    conn.on('open', () => {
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

            // Connect to any other members in the room
            if (data.knownPeers) {
                data.knownPeers.forEach(pId => {
                    if (pId !== peer.id && !peers[pId]) {
                        const newConn = peer.connect(pId);
                        setupDataConnection(newConn);
                    }
                });
            }

            // If I am seated, send my voice stream to this member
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

// Setup Peer Voice & Data Listeners
function setupPeerEvents() {
    peer.on('connection', (conn) => {
        setupDataConnection(conn);
    });

    // Receive voice stream from seated members (Audience can also listen!)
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

// Seat Button Click (Take Seat or Leave Seat)
seatBtn.addEventListener('click', async () => {
    if (!isSeated) {
        if (getSeatedCount() >= MAX_SEATS) {
            alert("ସମସ୍ତ ୩୫ଟି ସିଟ୍ ପୂର୍ଣ୍ଣ ହୋଇଯାଇଛି! ଆପଣ କେବଳ ରୁମ୍ ରେ ରହି ଶୁଣିପାରିବେ।");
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

        // Send voice to everyone in the room
        Object.keys(peers).forEach(pId => {
            const call = peer.call(pId, myStream);
            calls[pId] = call;
        });
    } else {
        isSeated = false;
        if (myStream) {
            myStream.getAudioTracks()[0].enabled = false;
        }
        Object.values(calls).forEach(c => c.close());
        for (let k in calls) delete calls[k];
    }
    broadcastStatus();
});

// Create New Room (Host automatically takes Seat #1)
createBtn.addEventListener('click', async () => {
    myName = usernameInput.value.trim() || "Host";
    if (!(await getAudioStream())) return;

    isSeated = true;
    roomId = generateRoomId();
    peer = new Peer(`midparty-${roomId}`);

    peer.on('open', () => {
        homeScreen.classList.add('hidden');
        roomScreen.classList.remove('hidden');
        displayRoomId.innerText = roomId;
        setupPeerEvents();
        updateParticipantsUI();
    });

    peer.on('error', () => {
        alert("Room ତିଆରି କରିବାରେ ତ୍ରୁଟି ହେଲା, ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।");
        location.reload();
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

    // If seats available, ask mic & take seat; otherwise join as Audience
    peer = new Peer();

    peer.on('open', () => {
        const hostPeerId = `midparty-${roomId}`;
        const conn = peer.connect(hostPeerId);
        setupDataConnection(conn);

        homeScreen.classList.add('hidden');
        roomScreen.classList.remove('hidden');
        displayRoomId.innerText = roomId;
        setupPeerEvents();
        updateParticipantsUI();
    });

    peer.on('error', () => {
        alert("Room ID ଭୁଲ୍ ଅଛି କିମ୍ବା Room ବନ୍ଦ ହୋଇଯାଇଛି।");
        location.reload();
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
