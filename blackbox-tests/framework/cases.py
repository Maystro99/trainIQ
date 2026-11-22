"""Declared black-box objectives, independent of observed outcomes."""
from dataclasses import dataclass, field

@dataclass(frozen=True)
class Case:
    id: str
    feature: str
    objective: str
    inputs: object
    expected: str
    action: str = ""
    technique: str = "Equivalence partitioning / negative testing"
    mode: str = "API"
    options: dict = field(default_factory=dict)

def matrix(cases):
    import pytest
    return pytest.mark.parametrize("case", cases, ids=[c.id for c in cases])

PROFILE = dict(age=30, gender="male", height=180, weight=80, body_fat="0",
               target_weight=75, goal="weight_loss", activity_level="moderate",
               training_days=3, place="gym")

ROUTES = {
    "/api/login": ("POST",), "/api/register": ("POST",),
    "/api/verify": ("POST",), "/api/resend": ("POST",),
    "/api/logout": ("POST",), "/api/profile": ("POST", "QUERY"),
    "/api/plan": ("QUERY",), "/api/workout/plan": ("QUERY",),
    "/api/workout/days": ("QUERY",), "/api/workout/day/exercises": ("QUERY",),
    "/api/exercise": ("QUERY",), "/api/logs/weight": ("POST", "QUERY"),
    "/api/logs/workout": ("POST", "QUERY"), "/api/logs/exercise": ("POST", "QUERY"),
    "/api/chat": ("POST", "QUERY"),
}
PUBLIC = {"/api/login", "/api/register", "/api/verify", "/api/resend"}
