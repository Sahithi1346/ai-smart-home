from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from .models import SmartHomeState
from .planner import generic_search, calculate_utility, compare_algorithms
from .knowledge_base import get_recommendations
from typing import List, Dict

from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import os

app = FastAPI(title="Smart Home AI Planner")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static files setup
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "frontend"))

@app.get("/")
def read_root():
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))

# Mount the entire frontend directory to serve CSS, JS, etc.
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")

# If user accesses index.html directly
@app.get("/index.html")
def get_index():
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))

@app.post("/plan")
def get_plan(initial_state: SmartHomeState, goal_state: SmartHomeState, algorithm: str = "A*"):
    result = generic_search(initial_state, goal_state, algorithm)
    if result is None:
        raise HTTPException(status_code=404, detail="No plan found to reach goal state.")
        
    # Calculate utility for each step
    enhanced_path = []
    for step in result["path"]:
        state = SmartHomeState(**step["state"])
        utility = calculate_utility(state)
        enhanced_path.append({
            "action": step["action"],
            "description": step["description"],
            "icon": step["icon"],
            "cost": step["cost"],
            "state": step["state"],
            "utility": round(utility, 2)
        })
        
    return {
        "initial_state": initial_state.dict(),
        "goal_state": goal_state.dict(),
        "algorithm": algorithm,
        "plan": enhanced_path,
        "total_steps": len(enhanced_path),
        "total_cost": result["total_cost"],
        "nodes_expanded": result["nodes_expanded"],
        "nodes_generated": result["nodes_generated"],
        "triggered_rules": result["triggered_rules"]
    }

@app.post("/tree")
def get_tree(initial_state: SmartHomeState, goal_state: SmartHomeState, algorithm: str = "A*"):
    result = generic_search(initial_state, goal_state, algorithm)
    return {
        "nodes": result["all_nodes"],
        "total_nodes": len(result["all_nodes"]),
        "solution_depth": result["solution_depth"]
    }

@app.post("/compare")
def compare(initial_state: SmartHomeState, goal_state: SmartHomeState):
    comparison = compare_algorithms(initial_state, goal_state)
    return comparison

@app.post("/recommendations")
def recommendations(state: SmartHomeState):
    recs = get_recommendations(state)
    utility = calculate_utility(state)
    return {
        "state": state.dict(),
        "recommendations": recs,
        "utility": round(utility, 2)
    }

# Global exception handler to return JSON errors
@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"error": "Internal server error", "detail": str(exc)})
