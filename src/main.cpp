
#include <iostream>
#include <thread>
#include <mutex>
#include <condition_variable>
#include <deque>
#include <chrono>
#include <atomic>
#include <string>

using namespace std;

const int BUFFER_SIZE = 5;
const int TOTAL_ITEMS = 20;

deque<int> buffer;

mutex mtx;
mutex outputMutex;
condition_variable cv;

bool started = false;
bool paused = false;
bool stopped = false;
bool producerDone = false;

int produced = 0;
int consumed = 0;

atomic<int> speed(700);

string getStatus()
{
    if (stopped) return "stopped";
    if (!started) return "ready";
    if (paused) return "paused";
    if (producerDone && buffer.empty()) return "completed";
    return "running";
}

// Must be called while holding mtx.
void sendUpdate()
{
    lock_guard<mutex> outputLock(outputMutex);

    cout << "{\"status\":\"" << getStatus()
         << "\",\"produced\":" << produced
         << ",\"consumed\":" << consumed
         << ",\"bufferSize\":" << buffer.size()
         << ",\"capacity\":" << BUFFER_SIZE
         << ",\"speed\":" << speed.load()
         << ",\"items\":[";

    for (size_t i = 0; i < buffer.size(); i++)
    {
        if (i > 0) cout << ",";
        cout << buffer[i];
    }

    cout << "]}" << endl;
}

void producer()
{
    for (int i = 1; i <= TOTAL_ITEMS; i++)
    {
        unique_lock<mutex> lock(mtx);

        cv.wait(lock, [] {
            return stopped ||
                   (started && !paused &&
                    buffer.size() < BUFFER_SIZE);
        });

        if (stopped) break;

        buffer.push_back(i);
        produced++;

        sendUpdate();

        lock.unlock();
        cv.notify_all();

        this_thread::sleep_for(
            chrono::milliseconds(speed.load() / 2)
        );

    }

    {
        lock_guard<mutex> lock(mtx);
        producerDone = true;
        sendUpdate();
    }

    cv.notify_all();
}

void consumer()
{
    while (true)
    {
        unique_lock<mutex> lock(mtx);

        cv.wait(lock, [] {
            return stopped ||
                   (started && !paused && !buffer.empty()) ||
                   (producerDone && buffer.empty());
        });

        if (stopped) break;

        if (buffer.empty() && producerDone) break;

        int item = buffer.front();
        buffer.pop_front();
        consumed++;

        sendUpdate();

        lock.unlock();
        cv.notify_all();

        this_thread::sleep_for(
            chrono::milliseconds(speed.load())
        );
    }
}

int main()
{
    thread producerThread(producer);
    thread consumerThread(consumer);

    string command;

    while (cin >> command)
    {
        unique_lock<mutex> lock(mtx);

        if (command == "START")
        {
            started = true;
            paused = false;
        }
        else if (command == "PAUSE")
        {
            paused = true;
        }
        else if (command == "RESUME")
        {
            paused = false;
        }
        else if (command == "SPEED_UP")
        {
            if (speed.load() > 100)
                speed.fetch_sub(100);
        }
        else if (command == "SPEED_DOWN")
        {
            if (speed.load() < 2000)
                speed.fetch_add(100);
        }
        else if (command == "STOP")
        {
            stopped = true;
            paused = false;
        }
        else
        {
            continue;
        }

        sendUpdate();

        lock.unlock();
        cv.notify_all();

        if (command == "STOP")
            break;
    }

    {
        lock_guard<mutex> lock(mtx);
        stopped = true;
        paused = false;
    }

    cv.notify_all();

    producerThread.join();
    consumerThread.join();

    return 0;
}
