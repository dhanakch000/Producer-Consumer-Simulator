
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const PORT = 3000;
const frontendPath = path.join(__dirname, "..", "frontend");
const executablePath = path.join(__dirname, "..", "simulator.exe");

let simulator = null;
let latestStats = {
    status: "ready",
    produced: 0,
    consumed: 0,
    bufferSize: 0,
    capacity: 5,
    speed: 700,
    items: []
};

let pendingCommands = [];
let inputBuffer = "";

function startSimulator() {
    if (simulator && simulator.exitCode === null) return;

    simulator = spawn(executablePath, [], {
        cwd: path.dirname(executablePath)
    });

    simulator.stdout.on("data", data => {
        inputBuffer += data.toString();

        const lines = inputBuffer.split(/\r?\n/);
        inputBuffer = lines.pop();

        for (const line of lines) {
            try {
                latestStats = JSON.parse(line);
            } catch {
                console.log("C++ output:", line);
            }
        }
    });

    simulator.stderr.on("data", data => {
        console.error("C++ error:", data.toString());
    });

    simulator.on("error", error => {
        console.error("Simulator launch error:", error.message);
        simulator = null;
    });

    simulator.on("exit", () => {
        simulator = null;
        inputBuffer = "";
    });

    for (const command of pendingCommands) {
        simulator.stdin.write(command + "\n");
    }

    pendingCommands = [];
}

function sendCommand(command) {
    if (!simulator || simulator.exitCode !== null) {
        startSimulator();
    }

    if (simulator) {
        simulator.stdin.write(command + "\n");
    } else {
        pendingCommands.push(command);
    }
}

async function resetSimulator() {
    const current = simulator;

    if (current && current.exitCode === null) {
        const exited = new Promise(resolve => {
            current.once("exit", resolve);
        });

        current.stdin.write("STOP\n");

        await exited;
    }

    simulator = null;
    inputBuffer = "";
    pendingCommands = [];

    latestStats = {
        status: "ready",
        produced: 0,
        consumed: 0,
        bufferSize: 0,
        capacity: 5,
        speed: 700,
        items: []
    };

    startSimulator();

    return latestStats;
}


const server = http.createServer((req, res) => {

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.url.split("?")[0] === "/api/health") {
        res.writeHead(200, {
            "Content-Type": "application/json"
        });

        return res.end(JSON.stringify({
            status: "success",
            message: "Node.js Server Running"
        }));
    }

    if (req.method === "GET" && req.url.split("?")[0] === "/api/stats") {
        res.writeHead(200, {
            "Content-Type": "application/json"
        });

        return res.end(JSON.stringify(latestStats));
    }

    if (req.method === "POST" && req.url.split("?")[0] === "/api/command") {
        let body = "";

        req.on("data", chunk => body += chunk);

        req.on("end", async () => {
            try {
                const { command } = JSON.parse(body);

                const allowed = [
                    "START",
                    "PAUSE",
                    "RESUME",
                    "SPEED_UP",
                    "SPEED_DOWN",
                    "STOP",
                    "RESET"
                ];

                if (!allowed.includes(command)) {
                    res.writeHead(400);
                    return res.end(JSON.stringify({
                        error: "Invalid command"
                    }));
                }

                if (command === "RESET") {
                    await resetSimulator();
                } else {
                     sendCommand(command);
                }

                res.writeHead(200, {
                    "Content-Type": "application/json"
                });

                res.end(JSON.stringify({
                    message: "Command sent",
                    command
                }));

            } catch {
                res.writeHead(400);
                res.end(JSON.stringify({
                    error: "Invalid request"
                }));
            }
        });

        return;
    }

    let requestedPath = req.url.split("?")[0];

    if (requestedPath === "/") {
        requestedPath = "/index.html";
    }

    const filePath = path.join(
        frontendPath,
        requestedPath.replace(/^\/+/, "")
    );

    if (!filePath.startsWith(frontendPath + path.sep)) {
        res.writeHead(403);
        return res.end("Forbidden");
    }

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404);
            return res.end("File Not Found");
        }

        const mimeTypes = {
            ".html": "text/html",
            ".css": "text/css",
            ".js": "application/javascript"
        };

        res.writeHead(200, {
            "Content-Type": mimeTypes[path.extname(filePath)]
                || "application/octet-stream"
        });

        res.end(data);
    });

});

server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
