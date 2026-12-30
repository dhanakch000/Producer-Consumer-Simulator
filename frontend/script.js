
const API = "/api/simulator";

let simulationState = null;
let producerTimer = 0;
let consumerTimer = 0;
let lastUpdate = Date.now();
let busy = false;

async function apiRequest(command = null) {
    const options = command
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                command,
                state: simulationState
            })
        }
        : { method: "GET" };

    const response = await fetch(API, options);
    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.error || "API request failed");
    }

    return command ? result.state : result;
}

function updateDashboard() {
    if (!simulationState) return;

    const data = simulationState;

    document.getElementById("status").textContent =
        data.status.toUpperCase();

    document.getElementById("produced").textContent =
        data.produced;

    document.getElementById("consumed").textContent =
        data.consumed;

    document.getElementById("bufferCount").textContent =
        `${data.bufferSize}/${data.capacity}`;

    document.getElementById("speed").textContent =
        `${data.speed} ms`;

    const buffer = document.getElementById("buffer");
    buffer.innerHTML = "";

    for (let i = 0; i < data.capacity; i++) {
        const slot = document.createElement("div");
        slot.className = "buffer-slot";

        if (data.items[i] !== undefined) {
            slot.classList.add("filled");

            const item = document.createElement("strong");
            item.textContent = data.items[i];

            const label = document.createElement("small");
            label.textContent = "OCCUPIED";

            slot.append(item, label);
        } else {
            const label = document.createElement("small");
            label.textContent = "EMPTY";
            slot.appendChild(label);
        }

        buffer.appendChild(slot);
    }

    const percentage =
        (data.bufferSize / data.capacity) * 100;

    document.getElementById("progress").style.width =
        `${percentage}%`;

    let bufferStatus = "PARTIALLY FILLED";

    if (data.bufferSize === 0) {
        bufferStatus = "EMPTY";
    } else if (data.bufferSize === data.capacity) {
        bufferStatus = "FULL";
    }

    document.getElementById("bufferStatus").textContent =
        bufferStatus;
}

async function sendCommand(command) {
    if (busy) return;

    busy = true;

    try {
        simulationState = await apiRequest(command);
        updateDashboard();

        if (command === "RESET") {
            producerTimer = 0;
            consumerTimer = 0;
            lastUpdate = Date.now();
        }

    } catch (error) {
        console.error(error);
        alert("Backend connection error: " + error.message);
    } finally {
        busy = false;
    }
}

async function simulationLoop() {
    if (!simulationState || busy) return;

    if (
        !simulationState.started ||
        simulationState.paused ||
        simulationState.stopped ||
        simulationState.status === "completed"
    ) {
        lastUpdate = Date.now();
        return;
    }

    const now = Date.now();
    const elapsed = Math.min(now - lastUpdate, 100);
    lastUpdate = now;

    producerTimer += elapsed;
    consumerTimer += elapsed;

    busy = true;

    try {
        const producerDelay = Math.max(
            50,
            simulationState.speed / 2
        );

        const consumerDelay = simulationState.speed;

        if (
            producerTimer >= producerDelay &&
            !simulationState.producerDone &&
            simulationState.bufferSize < simulationState.capacity
        ) {
            producerTimer = 0;
            simulationState = await apiRequest("TICK_PRODUCER");
        }

        if (
            consumerTimer >= consumerDelay &&
            simulationState.bufferSize > 0
        ) {
            consumerTimer = 0;
            simulationState = await apiRequest("TICK_CONSUMER");
        }

        updateDashboard();

    } catch (error) {
        console.error("Simulation error:", error);
    } finally {
        busy = false;
    }
}

async function initializeDashboard() {
    try {
        simulationState = await apiRequest();
        updateDashboard();

        setInterval(simulationLoop, 50);

        console.log("Producer Consumer Simulator initialized.");

    } catch (error) {
        console.error(error);
        document.getElementById("status").textContent =
            "CONNECTION ERROR";
        alert("Unable to connect to backend API.");
    }
}

initializeDashboard();
