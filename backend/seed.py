from app.database import SessionLocal, engine, Base
from app.models import User, ROLE_ADMIN
from app.auth import hash_password


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    admin = db.query(User).filter(User.nom == "admin").first()
    if not admin:
        admin = User(
            nom="admin",
            email=None,
            password_hash=hash_password("admin123"),
            role=ROLE_ADMIN,
            actif=1,
        )
        db.add(admin)
        db.commit()
        print("Admin créé : admin / admin123")
    else:
        print("Admin déjà existant")
    db.close()


if __name__ == "__main__":
    seed()