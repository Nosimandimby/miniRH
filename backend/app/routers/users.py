from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database import get_db
from app.models import User, Leave, ROLE_ADMIN
from app.schemas import UserCreate, UserUpdate, UserOut
from app.auth import hash_password, require_admin, require_direction_or_admin

router = APIRouter(prefix="/users", tags=["Utilisateurs"])


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _=Depends(require_direction_or_admin)):
    return db.query(User).order_by(User.id).all()


@router.post("", response_model=UserOut, status_code=201)
def create_user(data: UserCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    if db.query(User).filter(User.nom == data.nom).first():
        raise HTTPException(status_code=409, detail="Ce nom d'utilisateur existe déjà")
    email = data.email if data.email else None
    if email:
        existing = db.query(User).filter(User.email == email).first()
        if existing:
            raise HTTPException(status_code=409, detail="Cet email est déjà utilisé")
    user = User(
        nom=data.nom,
        email=email,
        password_hash=hash_password(data.password),
        role=data.role,
        actif=data.actif,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.patch("/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    data: UserUpdate,
    db: Session = Depends(get_db),
    _=Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")

    if data.nom is not None and data.nom != user.nom:
        if db.query(User).filter(User.nom == data.nom).first():
            raise HTTPException(status_code=409, detail="Ce nom d'utilisateur existe déjà")
        user.nom = data.nom

    if "email" in data.model_fields_set:
        email = data.email if data.email else None
        if email != user.email:
            if email:
                existing = db.query(User).filter(User.email == email).first()
                if existing:
                    raise HTTPException(status_code=409, detail="Cet email est déjà utilisé")
            user.email = email

    if data.password is not None:
        user.password_hash = hash_password(data.password)
    if data.role is not None:
        user.role = data.role
    if data.actif is not None:
        user.actif = data.actif

    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}")
def deactivate_user(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    if current_user.id == user_id:
        raise HTTPException(status_code=400, detail="Vous ne pouvez pas désactiver votre propre compte")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    # Supprime tous les congés de l'utilisateur
    db.query(Leave).filter(Leave.user_id == user_id).delete()
    # Supprime les congés créés par l'utilisateur
    db.query(Leave).filter(Leave.created_by_id == user_id).delete()
    db.delete(user)
    db.commit()
    return {"detail": "Utilisateur et ses congés supprimés définitivement"}