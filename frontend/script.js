
const API = "http://localhost:3000/api";

async function sendCommand(command) {
    try {
        const response = await fetch(`${API}/command`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ command })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Command failed");
        }

        console.log("Command:", result.command);

        setTimeout(updateDashboard, 300);

    } catch (error) {
        console.error(error);
        alert("Backend connection error: " + error.message);
    }
}

async function updateDashboard() {
    try {
        const response = await fetch(`${API}/stats`);

        if (!response.ok) {
            throw new Error("Unable to fetch statistics");
        }

        const data = await response.json();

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

    } catch (error) {
        console.error("Dashboard update error:", error);
    }
}

// Update dashboard every 100 milliseconds
updateDashboard();
setInterval(updateDashboard, 100);
