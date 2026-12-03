# MiniRH

Application de gestion des congés (Mini Ressources Humaines).

## Stack technique

- **Backend** : Python 3.11+, FastAPI, SQLAlchemy 2.0, SQLite
- **Auth** : JWT (python-jose) + bcrypt (passlib)
- **Frontend** : React 18 + Vite, react-router-dom, axios

## Prérequis

- **Python 3.11+** — [Télécharger](https://python.org)
- **Node.js 18+** — [Télécharger](https://nodejs.org)
- **npm** (inclus avec Node.js)
- **Git** — [Télécharger](https://git-scm.com)

## Installation et lancement (1 commande)

```bash
git clone <url-du-depot> minirh
cd minirh
bash start.sh
```

Le script vérifie les prérequis, installe tout, et lance les deux serveurs :
- **Backend** → port auto-détecté (8000, 8001, …)
- **Frontend** → http://localhost:5173

> 💡 **Port automatique** : si le port 8000 est déjà utilisé, le script prend le premier port libre suivant (8001, 8002…).
> ⚠️ **Ubuntu/Debian 24+ (PEP 668)** : le script crée automatiquement un environnement virtuel (`venv/`) pour contourner la restriction système. Tout est isolé, rien n'est installé globalement.

Appuyez sur `Ctrl+C` pour tout arrêter.

## Installation manuelle

### Backend

```bash
cd minirh/backend

# Installer les dépendances Python
pip install -r requirements.txt

# Si vous êtes sur Ubuntu 24+ (PEP 668) :
pip install -r requirements.txt --break-system-packages --user

# Copier la configuration
cp .env.example .env

# Créer le compte admin
python seed.py

# Lancer le serveur
uvicorn app.main:app --reload
```

### Frontend

```bash
cd minirh/frontend
npm install
npm run dev
```

### Frontend

```bash
cd minirh/frontend
npm install
npm run dev
```

## Service au démarrage (systemd)

L'application peut être lancée automatiquement au démarrage du système avec systemd.

### 1. Première installation

Exécute `start.sh` une fois pour créer le venv et la base de données :

```bash
cd miniRH
bash start.sh
# Une fois les serveurs lancés, arrête avec Ctrl+C
```

### 2. Configuration des services

Remplace `USERNAME` par ton nom d'utilisateur dans les fichiers `.service` :

```bash
cd miniRH
sed -i "s/USERNAME/$(whoami)/g" minirh-backend.service minirh-frontend.service
```

### 3. Installation des services

```bash
sudo cp minirh-backend.service /etc/systemd/system/
sudo cp minirh-frontend.service /etc/systemd/system/
sudo systemctl daemon-reload
```

### 4. Démarrage et activation au boot

```bash
sudo systemctl enable minirh-backend minirh-frontend
sudo systemctl start minirh-backend minirh-frontend
```

### 5. Vérification

```bash
sudo systemctl status minirh-backend
sudo systemctl status minirh-frontend
```

### 6. Gestion

```bash
sudo systemctl stop minirh-backend    # Arrêter
sudo systemctl restart minirh-backend # Redémarrer
sudo journalctl -u minirh-backend     # Voir les logs
```

> ⚠️ Le backend écoute sur le **port 8000** en mode service (pas de détection automatique). Assure-toi qu'il est libre avant d'activer les services.

| Rôle       | Nom   | Mot de passe |
|------------|-------|-------------|
| Admin      | admin | admin123    |

Après connexion, créez d'autres utilisateurs depuis l'interface admin.

## Endpoints API

| Méthode | Endpoint                    | Rôle requis       | Description                              |
|---------|-----------------------------|-------------------|------------------------------------------|
| GET     | /health                     | Public            | Health check                             |
| POST    | /auth/login                 | Public            | Connexion et obtention du token JWT      |
| GET     | /auth/me                    | Authentifié       | Infos de l'utilisateur connecté          |
| GET     | /users                      | Direction/Admin   | Liste tous les utilisateurs              |
| POST    | /users                      | Admin             | Créer un utilisateur                     |
| PATCH   | /users/{id}                 | Admin             | Modifier un utilisateur                  |
| DELETE  | /users/{id}                 | Admin             | Supprimer un utilisateur et ses congés   |
| GET     | /leaves                     | Authentifié       | Lister congés (personnel : les siens)    |
| POST    | /leaves                     | Authentifié       | Créer une demande de congé (pour soi)    |
| POST    | /leaves/for-user            | Direction/Admin   | Créer un congé pour un personnel         |
| DELETE  | /leaves/{id}                | Direction/Admin   | Supprimer un congé                       |
| PATCH   | /leaves/{id}/validate       | Direction/Admin   | Valider un congé                         |
| PATCH   | /leaves/{id}/reject         | Direction/Admin   | Refuser un congé (commentaire requis)    |
| GET     | /leaves/balance/{user_id}   | Authentifié       | Solde de congés (personnel : le sien)    |
| GET     | /leaves/timeline            | Direction/Admin   | Planning Gantt des congés                |

## Scénario de test manuel

1. **Login admin** : `admin` / `admin123` → redirection vers `/admin`
2. **Créer un personnel** (onglet Utilisateurs) : nom `dupont`, rôle Personnel, mot de passe `pass123`
3. **Créer la direction** : nom `boss`, rôle Direction, mot de passe `pass123`
4. **Déconnexion** → login en tant que `dupont` / `pass123`
5. **Faire une demande** : sélectionner des dates et type → Envoyer
6. **Déconnexion** → login en tant que `boss` / `pass123`
7. **Valider la demande** depuis la section "Demandes en attente"
8. **Voir le planning** (onglet Planning) avec le diagramme de Gantt
9. **Déconnexion** → login en tant que `dupont`
10. **Voir le solde mis à jour** (congés utilisés qui augmentent)
11. **Déconnexion** → login en tant que `admin`
12. **Supprimer** `dupont` depuis l'onglet Utilisateurs

## Structure du projet

```
minirh/
├── .gitignore                   # Fichiers ignorés par Git
├── start.sh                     # Lancement en une commande
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py              # Point d'entrée FastAPI
│   │   ├── database.py          # Configuration SQLAlchemy
│   │   ├── models.py            # Modèles User et Leave
│   │   ├── schemas.py           # Schémas Pydantic
│   │   ├── auth.py              # Authentification JWT + dépendances
│   │   └── routers/
│   │       ├── __init__.py
│   │       ├── users.py         # CRUD utilisateurs
│   │       └── leaves.py        # Gestion des congés
│   ├── seed.py                  # Création admin par défaut
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── api.js
│       ├── auth.js
│       ├── styles.css
│       ├── components/
│       │   └── PrivateRoute.jsx
│       └── pages/
│           ├── Login.jsx
│           ├── DashboardPersonnel.jsx
│           ├── DashboardDirection.jsx
│           ├── DashboardAdmin.jsx
│           └── PlanningView.jsx
└── README.md
```