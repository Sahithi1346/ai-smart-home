from typing import List, Dict
from .models import SmartHomeState

def get_recommendations(state: SmartHomeState) -> List[Dict]:
    recommendations = []
    
    if state.temperature > 30:
        recommendations.append({"id": "R2", "condition": "Temperature > 30&deg;C", "action": "AC Recommended", "priority": "P:3"})
    
    if state.temperature > 28 and state.ac == "OFF":
        recommendations.append({"id": "R7", "condition": "Temperature > 28&deg;C &and; AC = OFF", "action": "Set Fan to High", "priority": "P:2"})
        
    if state.time == "Evening":
        recommendations.append({"id": "R8", "condition": "Time = Evening", "action": "Turn On Lights", "priority": "P:1"})
        
    return recommendations
