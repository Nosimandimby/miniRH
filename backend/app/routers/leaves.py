from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_
from datetime import datetime, timedelta, date

from app.database import get_db
from app.models import (
    User,
    Leave,
    ROLE_ADMIN,
    ROLE_DIRECTION,
    ROLE_PERSONNEL,
    STATUS_PENDING,
    STATUS_VALIDATED,
    STATUS_REJECTED,
)
from app.schemas import (
    LeaveCreateBySelf,
    LeaveCreateByStaff,
    LeaveDecision,
    LeaveOut,
    BalanceOut,
    TimelineOut,
    TimelineUser,
    TimelineLeave,
)
from app.auth import require_any_role, require_direction_or_admin, get_current_user

router = APIRouter(prefix="/leaves", tags=["Congés"])
JOURS_ANNUELS = 25


def _is_staff(user: User) -> bool:
    return user.role in (ROLE_ADMIN, ROLE_DIRECTION)


def _check_overlap(db: Session, user_id: int, date_debut, date_fin, exclude_id: int | None = None):
    query = db.query(Leave).filter(
        Leave.user_id == user_id,
        Leave.statut == STATUS_VALIDATED,
        Leave.date_debut <= date_fin,
        Leave.date_fin >= date_debut,
    )
    if exclude_id:
        query = query.filter(Leave.id != exclude_id)
    overlap = query.first()
    if overlap:
        raise HTTPException(
            status_code=409,
            detail="Ce congé chevauche un congé déjà validé sur cette période",
        )


def _jours_utilises(db: Session, user_id: int) -> int:
    total = 0
    leaves = (
        db.query(Leave)
        .filter(Leave.user_id == user_id, Leave.statut == STATUS_VALIDATED, Leave.type_conge == "annuel")
        .all()
    )
    for lv in leaves:
        delta = (lv.date_fin - lv.date_debut).days + 1
        total += delta
    return total


@router.get("", response_model=list[LeaveOut])
def list_leaves(
    user_id: int | None = Query(None),
    statut: str | None = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_any_role),
):
    query = db.query(Leave)
    if not _is_staff(current_user):
        query = query.filter(Leave.user_id == current_user.id)
    else:
        if user_id:
            query = query.filter(Leave.user_id == user_id)
    if statut:
        query = query.filter(Leave.statut == statut)
    leaves = query.order_by(Leave.date_creation.desc()).all()
    result = []
    for lv in leaves:
        user = db.query(User).filter(User.id == lv.user_id).first()
        creator = db.query(User).filter(User.id == lv.created_by_id).first()
        result.append(LeaveOut(
            id=lv.id,
            user_id=lv.user_id,
            user_nom=user.nom if user else "?",
            created_by_id=lv.created_by_id,
            created_by_nom=creator.nom if creator else "?",
            date_debut=lv.date_debut,
            date_fin=lv.date_fin,
            type_conge=lv.type_conge,
            motif=lv.motif,
            statut=lv.statut,
            commentaire_direction=lv.commentaire_direction,
            date_creation=lv.date_creation,
            date_traitement=lv.date_traitement,
        ))
    return result


@router.post("", response_model=LeaveOut, status_code=201)
def create_leave_self(
    data: LeaveCreateBySelf,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_any_role),
):
    _check_overlap(db, current_user.id, data.date_debut, data.date_fin)
    lv = Leave(
        user_id=current_user.id,
        created_by_id=current_user.id,
        date_debut=data.date_debut,
        date_fin=data.date_fin,
        type_conge=data.type_conge,
        motif=data.motif,
        statut=STATUS_PENDING,
    )
    db.add(lv)
    db.commit()
    db.refresh(lv)
    return _enrich_leave(lv, db)


@router.post("/for-user", response_model=LeaveOut, status_code=201)
def create_leave_for_user(
    data: LeaveCreateByStaff,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_direction_or_admin),
):
    target = db.query(User).filter(User.id == data.user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Utilisateur cible introuvable")
    _check_overlap(db, data.user_id, data.date_debut, data.date_fin)
    lv = Leave(
        user_id=data.user_id,
        created_by_id=current_user.id,
        date_debut=data.date_debut,
        date_fin=data.date_fin,
        type_conge=data.type_conge,
        motif=data.motif,
        statut=data.statut,
    )
    if data.statut == STATUS_VALIDATED:
        lv.date_traitement = datetime.utcnow()
    db.add(lv)
    db.commit()
    db.refresh(lv)
    return _enrich_leave(lv, db)


@router.patch("/{leave_id}/validate", response_model=LeaveOut)
def validate_leave(
    leave_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_direction_or_admin),
):
    lv = db.query(Leave).filter(Leave.id == leave_id).first()
    if not lv:
        raise HTTPException(status_code=404, detail="Congé introuvable")
    if lv.statut != STATUS_PENDING:
        raise HTTPException(status_code=409, detail="Ce congé a déjà été traité")
    _check_overlap(db, lv.user_id, lv.date_debut, lv.date_fin, exclude_id=leave_id)
    lv.statut = STATUS_VALIDATED
    lv.date_traitement = datetime.utcnow()
    lv.commentaire_direction = None
    db.commit()
    db.refresh(lv)
    return _enrich_leave(lv, db)


@router.patch("/{leave_id}/reject", response_model=LeaveOut)
def reject_leave(
    leave_id: int,
    decision: LeaveDecision,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_direction_or_admin),
):
    if not decision.commentaire or not decision.commentaire.strip():
        raise HTTPException(status_code=400, detail="Un commentaire est obligatoire pour refuser un congé")
    lv = db.query(Leave).filter(Leave.id == leave_id).first()
    if not lv:
        raise HTTPException(status_code=404, detail="Congé introuvable")
    if lv.statut != STATUS_PENDING:
        raise HTTPException(status_code=409, detail="Ce congé a déjà été traité")
    lv.statut = STATUS_REJECTED
    lv.date_traitement = datetime.utcnow()
    lv.commentaire_direction = decision.commentaire.strip()
    db.commit()
    db.refresh(lv)
    return _enrich_leave(lv, db)


@router.delete("/{leave_id}", status_code=204)
def delete_leave(
    leave_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_direction_or_admin),
):
    lv = db.query(Leave).filter(Leave.id == leave_id).first()
    if not lv:
        raise HTTPException(status_code=404, detail="Congé introuvable")
    db.delete(lv)
    db.commit()


@router.get("/balance/{user_id}", response_model=BalanceOut)
def get_balance(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_any_role),
):
    if not _is_staff(current_user) and current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Vous ne pouvez voir que votre propre solde")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    jours_utilises = _jours_utilises(db, user_id)
    return BalanceOut(
        utilisateur_nom=user.nom,
        jours_annuels=JOURS_ANNUELS,
        jours_utilises=jours_utilises,
        jours_restants=JOURS_ANNUELS - jours_utilises,
    )


@router.get("/timeline", response_model=TimelineOut)
def get_timeline(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_direction_or_admin),
):
    today = date.today()
    date_min = today - timedelta(days=90)
    date_max = today + timedelta(days=365)
    users = (
        db.query(User)
        .filter(User.actif == 1)
        .order_by(User.nom)
        .all()
    )
    result_users = []
    for u in users:
        leaves = (
            db.query(Leave)
            .filter(
                Leave.user_id == u.id,
                Leave.statut.in_([STATUS_VALIDATED, STATUS_PENDING]),
                Leave.date_debut <= date_max,
                Leave.date_fin >= date_min,
            )
            .order_by(Leave.date_debut)
            .all()
        )
        if not leaves:
            continue
        result_users.append(TimelineUser(
            id=u.id,
            nom=u.nom,
            leaves=[TimelineLeave(
                id=lv.id,
                date_debut=lv.date_debut,
                date_fin=lv.date_fin,
                type_conge=lv.type_conge,
                statut=lv.statut,
            ) for lv in leaves],
        ))
    return TimelineOut(users=result_users, date_min=date_min, date_max=date_max)


def _enrich_leave(lv: Leave, db: Session) -> LeaveOut:
    user = db.query(User).filter(User.id == lv.user_id).first()
    creator = db.query(User).filter(User.id == lv.created_by_id).first()
    return LeaveOut(
        id=lv.id,
        user_id=lv.user_id,
        user_nom=user.nom if user else "?",
        created_by_id=lv.created_by_id,
        created_by_nom=creator.nom if creator else "?",
        date_debut=lv.date_debut,
        date_fin=lv.date_fin,
        type_conge=lv.type_conge,
        motif=lv.motif,
        statut=lv.statut,
        commentaire_direction=lv.commentaire_direction,
        date_creation=lv.date_creation,
        date_traitement=lv.date_traitement,
    )