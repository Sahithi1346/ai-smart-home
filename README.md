# 🏠 AI Smart Home Planner

An intelligent home automation planning system that uses state-space search algorithms to optimize comfort and energy efficiency. This project demonstrates various search strategies applied to a "Goal-Based Intelligent Agent" for controlling smart home devices (AC, Lights, Curtains, Fans).

## 🚀 Overview

The **AI Smart Home Planner** simulates a smart home environment where an AI agent must transition from an **Initial State** to a **Goal State** using the most efficient sequence of actions. It evaluates performance based on path cost, search depth, and nodes expanded across multiple artificial intelligence algorithms.

### Key Features
- **Interactive Dashboard**: Real-time control over initial and target home environments.
- **Multiple AI Algorithms**: Compare BFS, UCS, A*, and Greedy Best-First Search.
- **State Tree Visualization**: Explore the search space through an interactive graphical tree.
- **Performance Analytics**: Detailed metrics on search efficiency, pruning ratios, and cost breakdowns.
- **Knowledge Base**: rule-based inferences that provide contextual recommendations for home automation.
- **Utility Scoring**: Dynamically calculates comfort level and energy efficiency based on current states.

## 🧠 Implemented Algorithms

| Algorithm | Type | Best For | Description |
| :--- | :--- | :--- | :--- |
| **BFS** | Uninformed | Finding the shortest path (in steps) | Explores all neighbor nodes at the current depth before moving to the next level. |
| **UCS** | Uninformed | Finding the least-cost path | Uniform-Cost Search focuses on the cumulative cost from the start to the current node. |
| **A\*** | Informed | Optimal balance of cost & speed | (Recommended) Uses both path cost and a heuristic function to find the optimal path efficiently. |
| **GBFS** | Informed | Rapid goal discovery | Greedy Best-First Search uses only the heuristic to reach the goal as fast as possible. |

## 🛠️ Technology Stack

- **Backend**: Python, FastAPI, Pydantic, Uvicorn
- **Frontend**: JavaScript (Vanilla), HTML5, CSS3
- **Styling**: Modern CSS with Glassmorphism and responsive design.

## 📁 Project Structure

```text
ai-smart-home/
├── fai project/
│   ├── backend/
│   │   ├── main.py            # FastAPI entry point & routes
│   │   ├── planner.py         # Search algorithms & state-space engine
│   │   ├── models.py          # Data structures (Pydantic models)
│   │   └── knowledge_base.py  # AI rules & recommendations
│   ├── frontend/
│   │   ├── index.html         # Main dashboard UI
│   │   ├── style.css          # Styling & Animations
│   │   └── app.js             # Logic for UI-backend interaction
│   ├── requirements.txt       # Python dependencies
│   └── run_app.bat            # Quick launch script (Windows)
└── README.md
```

## ⚙️ Installation & Setup

### 1. Prerequisites
- Python 3.8+
- Modern Web Browser (Chrome, Firefox, or Edge)

### 2. Install Dependencies
Navigate to the `fai project` directory and install the required Python packages:
```bash
pip install -r "fai project/requirements.txt"
```

### 3. Running the Application
You can start the server using one of the following methods:

**Method A: Using the Batch script (Windows)**
Simply run the `run_app.bat` file in the `fai project` directory.

**Method B: Manual Command**
Run the following command from the `fai project` directory:
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

### 4. Access the Dashboard
Once the server is running, open your browser and go to:
[http://127.0.0.1:8000](http://127.0.0.1:8000)

## 📊 Evaluation Criteria
The system evaluates each search based on:
- **Total Cost**: Cumulative cost of all actions in the plan.
- **Nodes Expanded**: Memory and processing efficiency.
- **Solution Depth**: The number of steps required to reach the goal.
- **Search Efficiency**: The ratio of path nodes to total expanded nodes.

---
*Created for the Fondations of AI Project (FAI)*
