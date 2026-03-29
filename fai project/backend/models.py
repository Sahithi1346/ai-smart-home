from pydantic import BaseModel, ConfigDict
from typing import List, Optional, Dict, Literal, Any

class SmartHomeState(BaseModel):
    temperature: int
    ac: Literal["OFF", "ON"]
    light: Literal["OFF", "ON"]
    curtain: Literal["OPEN", "CLOSED"]
    fan: Literal["OFF", "LOW", "MEDIUM", "HIGH"]
    time: Literal["Morning", "Afternoon", "Evening", "Night"]

    def __hash__(self):
        return hash((self.temperature, self.ac, self.light, self.curtain, self.fan, self.time))

    def __eq__(self, other):
        return (self.temperature, self.ac, self.light, self.curtain, self.fan, self.time) == \
               (other.temperature, other.ac, other.light, other.curtain, other.fan, other.time)

class Action(BaseModel):
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    name: str
    preconditions: Dict[str, Any]
    effects: Dict[str, Any]
    cost: int
    description: str
    icon: str
