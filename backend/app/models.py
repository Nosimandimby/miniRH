from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime, date

from app.database import Base

ROLE_ADMIN = "admin"
ROLE_PERSONNEL = "personnel"
ROLE_DIRECTION = "direction"

STATUS_PENDING = "en_attente"
STATUS_VALIDATED = "valide"
STATUS_REJECTED = "refuse"

ROLES = [ROLE_ADMIN, ROLE_PERSONNEL, ROLE_DIRECTION]
STATUSES = [STATUS_PENDING, STATUS_VALIDATED, STATUS_REJECTED]
TYPE_CONGE = ["annuel", "maladie", "sans solde"]


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    nom = Column(String(100), unique=True, nullable=False, index=True)
    email = Column(String(255), unique=True, nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default=ROLE_PERSONNEL)
    actif = Column(Integer, nullable=False, default=1)
    date_creation = Column(DateTime, nullable=False, default=datetime.utcnow)

    leaves = relationship("Leave", back_populates="user", foreign_keys="Leave.user_id")


class Leave(Base):
    __tablename__ = "leaves"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    date_debut = Column(Date, nullable=False)
    date_fin = Column(Date, nullable=False)
    type_conge = Column(String(20), nullable=False)
    motif = Column(Text, nullable=True)
    statut = Column(String(20), nullable=False, default=STATUS_PENDING)
    commentaire_direction = Column(Text, nullable=True)
    date_creation = Column(DateTime, nullable=False, default=datetime.utcnow)
    date_traitement = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="leaves", foreign_keys=[user_id])
    created_by = relationship("User", foreign_keys=[created_by_id])