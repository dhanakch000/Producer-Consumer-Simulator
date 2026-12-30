
const CAPACITY = 5;
const TOTAL_ITEMS = 20;

function initialState() {
    return {
        status: "ready",
        started: false,
        paused: false,
        stopped: false,
        producerDone: false,
        produced: 0,
        consumed: 0,
        bufferSize: 0,
        capacity: CAPACITY,
        speed: 700,
        items: []
    };
}

function processCommand(state, command) {
    let next = {
        ...initialState(),
        ...state,
        items: [...(state.items || [])]
    };

    switch (command) {
        case "START":
            if (!next.stopped && !next.producerDone) {
                next.started = true;
                next.paused = false;
            }
            break;

        case "PAUSE":
            if (next.started && !next.stopped) {
                next.paused = true;
            }
            break;

        case "RESUME":
            if (next.started && !next.stopped) {
                next.paused = false;
            }
            break;

        case "STOP":
            next.stopped = true;
            next.paused = false;
            break;

        case "RESET":
            return initialState();

        case "SPEED_UP":
            next.speed = Math.max(100, next.speed - 100);
            break;

        case "SPEED_DOWN":
            next.speed = Math.min(2000, next.speed + 100);
            break;

        case "TICK_PRODUCER":
            if (
                next.started &&
                !next.paused &&
                !next.stopped &&
                !next.producerDone &&
                next.items.length < CAPACITY
            ) {
                next.produced++;
                next.items.push(next.produced);

                if (next.produced >= TOTAL_ITEMS) {
                    next.producerDone = true;
                }
            }
            break;

        case "TICK_CONSUMER":
            if (
                next.started &&
                !next.paused &&
                !next.stopped &&
                next.items.length > 0
            ) {
                next.items.shift();
                next.consumed++;
            }
            break;

        default:
            throw new Error("Invalid command");
    }

    next.bufferSize = next.items.length;

    if (next.stopped) {
        next.status = "stopped";
    } else if (!next.started) {
        next.status = "ready";
    } else if (next.paused) {
        next.status = "paused";
    } else if (next.producerDone && next.items.length === 0) {
        next.status = "completed";
    } else {
        next.status = "running";
    }

    return next;
}

module.exports = (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        return res.status(204).end();
    }

    if (req.method === "GET") {
        return res.status(200).json(initialState());
    }

    if (req.method !== "POST") {
        return res.status(405).json({
            error: "Method not allowed"
        });
    }

    try {
        const { command, state } = req.body || {};

        if (!command) {
            return res.status(400).json({
                error: "Command is required"
            });
        }

        const allowed = [
            "START",
            "PAUSE",
            "RESUME",
            "STOP",
            "RESET",
            "SPEED_UP",
            "SPEED_DOWN",
            "TICK_PRODUCER",
            "TICK_CONSUMER"
        ];

        if (!allowed.includes(command)) {
            return res.status(400).json({
                error: "Invalid command"
            });
        }

        const currentState = state || initialState();
        const updatedState = processCommand(currentState, command);

        return res.status(200).json({
            success: true,
            command,
            state: updatedState
        });

    } catch (error) {
        return res.status(400).json({
            error: error.message
        });
    }
};
