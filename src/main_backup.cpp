#include <iostream>
#include <thread>
#include <mutex>
#include <condition_variable>
#include <deque>
#include <chrono>
#include <atomic>

using namespace std;

const int BUFFER_SIZE = 5;
const int TOTAL_ITEMS = 20;

deque<int> buffer;

mutex mtx;
condition_variable cv;

bool paused = false;
bool stopped = false;
bool producerDone = false;

int produced = 0;
int consumed = 0;

atomic<int> speed(700);

void producer()
{
    for (int i = 1; i <= TOTAL_ITEMS; i++)
    {
        unique_lock<mutex> lock(mtx);

        cv.wait(lock, [] {
            return stopped || (!paused && buffer.size() < BUFFER_SIZE);
        });

        if (stopped)
            break;

        buffer.push_back(i);
        produced++;

        cout << "\n[PRODUCER] Produced Item: " << i;
        cout << " | Buffer Size: " << buffer.size() << endl;

        lock.unlock();
        cv.notify_all();

        this_thread::sleep_for(chrono::milliseconds(speed.load()));
    }

    {
        lock_guard<mutex> lock(mtx);
        producerDone = true;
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
                  (!paused && !buffer.empty()) ||
                  (producerDone && buffer.empty());
        });

        if (stopped)
            break;

        if (buffer.empty() && producerDone)
            break;

        int item = buffer.front();
        buffer.pop_front();
        consumed++;

        cout << "\n[CONSUMER] Consumed Item: " << item;
        cout << " | Buffer Size: " << buffer.size() << endl;

        lock.unlock();
        cv.notify_all();

        this_thread::sleep_for(chrono::milliseconds(speed.load()));
    }
}

void showStatistics()
{
    lock_guard<mutex> lock(mtx);

    cout << "\n========== LIVE STATISTICS ==========\n";
    cout << "Produced Items : " << produced << endl;
    cout << "Consumed Items : " << consumed << endl;
    cout << "Buffer Size    : " << buffer.size() << "/" << BUFFER_SIZE << endl;
    cout << "Remaining Items: " << produced - consumed << endl;
    cout << "Current Speed  : " << speed.load() << " ms\n";
    cout << "Buffer Status  : "
         << (buffer.empty() ? "EMPTY" :
             buffer.size() == BUFFER_SIZE ? "FULL" : "PARTIALLY FILLED")
         << endl;
    cout << "=====================================\n";
}

int main()
{
    cout << "=====================================\n";
    cout << " PRODUCER-CONSUMER SIMULATOR\n";
    cout << " PHASE 6: SIMULATION CONTROL\n";
    cout << "=====================================\n";

    cout << "\nCommands:\n";
    cout << "P = Pause Simulation\n";
    cout << "R = Resume Simulation\n";
    cout << "+ = Increase Speed\n";
    cout << "- = Decrease Speed\n";
    cout << "S = Show Statistics\n";
    cout << "Q = Stop and Exit\n";

    cout << "\nStarting Simulation...\n";

    thread producerThread(producer);
    thread consumerThread(consumer);

    char command;

    while (cin >> command)
    {
        if (command == 'P' || command == 'p')
        {
            {
                lock_guard<mutex> lock(mtx);
                paused = true;
            }

            cout << "\n[SYSTEM] Simulation Paused.\n";
        }

        else if (command == 'R' || command == 'r')
        {
            {
                lock_guard<mutex> lock(mtx);
                paused = false;
            }

            cv.notify_all();
            cout << "\n[SYSTEM] Simulation Resumed.\n";
        }

        else if (command == '+')
        {
            int current = speed.load();

            if (current > 100)
                speed.store(current - 100);

            cout << "\n[SYSTEM] Speed Increased: "
                 << speed.load() << " ms\n";
        }

        else if (command == '-')
        {
            int current = speed.load();

            if (current < 2000)
                speed.store(current + 100);

            cout << "\n[SYSTEM] Speed Decreased: "
                 << speed.load() << " ms\n";
        }

        else if (command == 'S' || command == 's')
        {
            showStatistics();
        }

        else if (command == 'Q' || command == 'q')
        {
            {
                lock_guard<mutex> lock(mtx);
                stopped = true;
                paused = false;
            }

            cv.notify_all();
            cout << "\n[SYSTEM] Stopping Simulation...\n";
            break;
        }
    }

    producerThread.join();
    consumerThread.join();

    showStatistics();

    cout << "\n=====================================\n";
    cout << " SIMULATION TERMINATED\n";
    cout << "=====================================\n";

    return 0;
}