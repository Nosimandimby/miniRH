from pydantic import BaseModel, field_validator
from typing import Optional, List
from datetime import date, datetime

from app.models import ROLES, STATUSES, TYPE_CONGE, STATUS_PENDING, STATUS_VALIDATED


class LoginIn(BaseModel):
    nom: str
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    nom: str
    user_id: int


class UserBase(BaseModel):
    nom: str
    email: Optional[str] = None
    role: str = "personnel"
    actif: int = 1


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    nom: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None
    role: Optional[str] = None
    actif: Optional[int] = None


class UserOut(BaseModel):
    id: int
    nom: str
    email: Optional[str] = None
    role: str
    actif: int
    date_creation: datetime

    model_config = {"from_attributes": True}


class LeaveBase(BaseModel):
    date_debut: date
    date_fin: date
    type_conge: str
    motif: Optional[str] = None

    @field_validator("date_fin")
    @classmethod
    def check_dates(cls, v, info):
        date_debut = info.data.get("date_debut")
        if date_debut and v < date_debut:
            raise ValueError("date_fin doit être >= date_debut")
        return v

    @field_validator("type_conge")
    @classmethod
    def check_type(cls, v):
        if v not in TYPE_CONGE:
            raise ValueError(f"type_conge invalide. Choisir parmi {TYPE_CONGE}")
        return v


class LeaveCreateBySelf(LeaveBase):
    pass


class LeaveCreateByStaff(LeaveBase):
    user_id: int
    statut: str = "valide"

    @field_validator("statut")
    @classmethod
    def check_status(cls, v):
        if v not in (STATUS_PENDING, STATUS_VALIDATED):
            raise ValueError("statut doit être 'en_attente' ou 'valide'")
        return v


class LeaveDecision(BaseModel):
    commentaire: Optional[str] = None


class LeaveOut(BaseModel):
    id: int
    user_id: int
    user_nom: str = ""
    created_by_id: int
    created_by_nom: str = ""
    date_debut: date
    date_fin: date
    type_conge: str
    motif: Optional[str] = None
    statut: str
    commentaire_direction: Optional[str] = None
    date_creation: datetime
    date_traitement: Optional[datetime] = None

    model_config = {"from_attributes": True}


class BalanceOut(BaseModel):
    utilisateur_nom: str
    jours_annuels: int
    jours_utilises: int
    jours_restants: int


class TimelineLeave(BaseModel):
    id: int
    date_debut: date
    date_fin: date
    type_conge: str
    statut: str


class TimelineUser(BaseModel):
    id: int
    nom: str
    leaves: list[TimelineLeave]


class TimelineOut(BaseModel):
    users: list[TimelineUser]
    date_min: date
    date_max: date