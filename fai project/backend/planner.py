from typing import List, Tuple, Dict, Optional, Set
import heapq
from .models import SmartHomeState, Action
from .knowledge_base import get_recommendations

# Define Actions
# Define Actions with descriptions and icons
ACTIONS = [
    Action(name="TurnOnAC", preconditions={"ac": "OFF"}, effects={"ac": "ON"}, cost=3, description="Turn on air conditioning", icon="❄️"),
    Action(name="TurnOffAC", preconditions={"ac": "ON"}, effects={"ac": "OFF"}, cost=1, description="Turn off air conditioning", icon="⏹️"),
    Action(name="TurnOnLight", preconditions={"light": "OFF"}, effects={"light": "ON"}, cost=1, description="Turn on lights", icon="💡"),
    Action(name="TurnOffLight", preconditions={"light": "ON"}, effects={"light": "OFF"}, cost=1, description="Turn off lights", icon="🌑"),
    Action(name="OpenCurtain", preconditions={"curtain": "CLOSED"}, effects={"curtain": "OPEN"}, cost=1, description="Open window curtains", icon="☀️"),
    Action(name="CloseCurtain", preconditions={"curtain": "OPEN"}, effects={"curtain": "CLOSED"}, cost=1, description="Close window curtains", icon="⬛"),
    Action(name="SetFanOFF", preconditions={}, effects={"fan": "OFF"}, cost=1, description="Set fan to off", icon="🌀"),
    Action(name="SetFanLOW", preconditions={}, effects={"fan": "LOW"}, cost=1, description="Set fan to low", icon="🌀"),
    Action(name="SetFanMEDIUM", preconditions={}, effects={"fan": "MEDIUM"}, cost=2, description="Set fan to medium", icon="🌀"),
    Action(name="SetFanHIGH", preconditions={}, effects={"fan": "HIGH"}, cost=3, description="Set fan to high", icon="🌀"),
    Action(name="ReduceTemp2", preconditions={"ac": "ON"}, effects={"temperature": -2}, cost=2, description="Reduce temperature by 2°C", icon="❄️"),
    Action(name="ReduceTemp4", preconditions={"ac": "ON"}, effects={"temperature": -4}, cost=3, description="Reduce temperature by 4°C", icon="❄️"),
    Action(name="IncreaseTemp2", preconditions={"ac": "OFF"}, effects={"temperature": 2}, cost=1, description="Increase temperature by 2°C", icon="🔼"),
    Action(name="IncreaseTemp4", preconditions={"ac": "OFF"}, effects={"temperature": 4}, cost=2, description="Increase temperature by 4°C", icon="🔼"),
    Action(name="AmbientWarming", preconditions={}, effects={"temperature": 1}, cost=1, description="Natural temperature rise", icon="🔥"),
]

def heuristic(state: SmartHomeState, goal: SmartHomeState) -> int:
    h = 0
    # Temperature difference (normalized by max change per step)
    h += abs(state.temperature - goal.temperature) // 2 
    if state.ac != goal.ac: h += 1
    if state.light != goal.light: h += 1
    if state.curtain != goal.curtain: h += 1
    if state.fan != goal.fan: h += 1
    return h

def get_successors(state: SmartHomeState) -> List[Tuple[SmartHomeState, Action]]:
    successors = []
    
    for action in ACTIONS:
        match = True
        state_dict = state.dict()
        for key, value in action.preconditions.items():
            if state_dict.get(key) != value:
                match = False
                break
        
        if match:
            new_state_dict = state_dict.copy()
            for key, value in action.effects.items():
                if key == "temperature":
                    new_state_dict[key] += value
                else:
                    new_state_dict[key] = value
            
            new_state_dict["temperature"] = max(16, min(40, new_state_dict["temperature"]))
            successors.append((SmartHomeState(**new_state_dict), action))
            
    return successors

def is_goal(state: SmartHomeState, goal: SmartHomeState) -> bool:
    return state.ac == goal.ac and state.light == goal.light and \
           state.curtain == goal.curtain and state.fan == goal.fan and \
           abs(state.temperature - goal.temperature) <= 1

def generic_search(start: SmartHomeState, goal: SmartHomeState, algo: str = "A*") -> Optional[Dict]:
    # (priority, order_added, g_cost, state, path, parent_state)
    pq = []
    initial_priority = heuristic(start, goal) if algo in ["A*", "GBFS"] else 0
    # Add parent_state as None for the start node
    heapq.heappush(pq, (initial_priority, 0, 0, start, [], None))
    
    visited = {start: 0}
    nodes_expanded = 0
    all_nodes = [] # To store (state, parent, is_path)
    
    counter = 1
    
    # Record initial state
    all_nodes.append({
        "state": start.dict(),
        "parent": None,
        "g": 0,
        "h": heuristic(start, goal),
        "depth": 0
    })

    while pq:
        priority, _, g, current_state, path, parent_state = heapq.heappop(pq)
        nodes_expanded += 1
        
        if is_goal(current_state, goal):
            # Identify path states for highlighting in the tree
            path_states = {start}
            for step in path:
                path_states.add(SmartHomeState(**step["state"]))
            
            for node in all_nodes:
                node["is_path"] = SmartHomeState(**node["state"]) in path_states
                node["is_goal"] = is_goal(SmartHomeState(**node["state"]), goal)

            # Get triggered rules for the path
            triggered_rules_dict = {}
            for step in path:
                rules = get_recommendations(SmartHomeState(**step["state"]))
                for r in rules:
                    triggered_rules_dict[r["id"]] = r

            return {
                "path": path,
                "total_cost": g,
                "nodes_expanded": nodes_expanded,
                "nodes_generated": counter,
                "all_nodes": all_nodes,
                "solution_depth": len(path),
                "triggered_rules": list(triggered_rules_dict.values())
            }
        
        for next_state, action in get_successors(current_state):
            new_g = g + action.cost
            
            if next_state not in visited or (algo in ["A*", "UCS"] and new_g < visited[next_state]):
                visited[next_state] = new_g
                
                if algo == "BFS":
                    priority = len(path) + 1
                elif algo == "UCS":
                    priority = new_g
                elif algo == "GBFS":
                    priority = heuristic(next_state, goal)
                else: # A*
                    priority = new_g + heuristic(next_state, goal)
                
                new_path = path + [{
                    "action": action.name, 
                    "description": action.description,
                    "icon": action.icon,
                    "cost": action.cost,
                    "state": next_state.dict()
                }]
                heapq.heappush(pq, (priority, counter, new_g, next_state, new_path, current_state))
                
                # Add depth to the all_nodes info
                all_nodes.append({
                    "state": next_state.dict(),
                    "parent": current_state.dict(),
                    "g": new_g,
                    "h": heuristic(next_state, goal),
                    "depth": len(new_path)
                })
                counter += 1
                
    return {
        "path": [],
        "total_cost": 0,
        "nodes_expanded": nodes_expanded,
        "nodes_generated": counter,
        "all_nodes": all_nodes,
        "solution_depth": 0,
        "triggered_rules": []
    }

def compare_algorithms(start: SmartHomeState, goal: SmartHomeState):
    algos = ["BFS", "UCS", "A*", "GBFS"]
    comparison = {}
    for algo in algos:
        result = generic_search(start, goal, algo)
        comparison[algo] = {
            "found": len(result["path"]) > 0 or is_goal(start, goal),
            "path_length": len(result["path"]),
            "total_cost": result["total_cost"],
            "nodes_expanded": result["nodes_expanded"],
            "tree_size": len(result["all_nodes"])
        }
    return comparison

def calculate_utility(state: SmartHomeState) -> float:
    # Comfort Score (normalized 0-1)
    # Ideal temp is 24
    temp_diff = abs(state.temperature - 24)
    comfort = max(0, 100 - (temp_diff * 10))
    
    # Energy Cost (normalized 0-1)
    energy = 0
    if state.ac == "ON": energy += 0.5
    if state.fan == "LOW": energy += 0.1
    elif state.fan == "MEDIUM": energy += 0.2
    elif state.fan == "HIGH": energy += 0.3
    if state.light == "ON": energy += 0.1
    
    energy_score = max(0, 100 - (energy * 100))
    
    # Utility = weighted average of Comfort (60%) and Energy Savings (40%)
    return (comfort * 0.6) + (energy_score * 0.4)
