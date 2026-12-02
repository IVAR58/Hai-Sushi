# HAI SUSHI — Plateforme E-Commerce & Administration (Alger)

Application e-commerce full-stack complète et prête pour la production pour **HAI SUSHI**, enseigne spécialisée dans la préparation de sushis à la minute, fonctionnant **exclusivement en ligne avec livraison à domicile dans la wilaya d’Alger**.

---

## 1. Aperçu du Projet

- **Modèle économique 100 % en ligne** : Aucune boutique physique ni retrait sur place. Commande en ligne et livraison à domicile restreinte aux communes éligibles de la wilaya d’Alger.
- **Interface 100 % en français** : Identité visuelle d’inspiration japonaise contemporaine (rouge vermillon `#D92826`, gris washi `#F2F2F0`, blanc `#FFFFFF`, anthracite `#202020`).
- **Catalogue dynamique piloté par PostgreSQL** : Catégories, produits, prix en DZD, promotions, nombre de pièces, ingrédients, best-sellers et disponibilité en temps réel.
- **Paiements algériens dédiés uniquement** :
  1. **BaridiMob** : Affichage du RIP CCP configurable, calcul serveur du montant exact en DZD, téléversement sécurisé de la capture/reçu PDF (vérification des octets magiques), statut initial obligatoire **« En attente de vérification »**, validation ou rejet manuel par l’administrateur.
  2. **Paiement en espèces à la livraison** : Statut **« Paiement à la livraison »**.
- **Console d’administration privée (`/admin`)** : Non référencée et jamais liée publiquement sur le site vitrine, protégée par sessions serveur HTTP-only chiffrées et hachage `bcryptjs`.
- **Archivage comptable & nettoyage automatique transactionnel** : Tâche planifiée côté serveur (`src/instrumentation.ts` + `src/lib/cleanup.ts`) archivant les commandes **Livrées + Payées** dans `archived_orders` avant suppression opérationnelle, et purgeant les commandes **Annulées** après un délai configurable, sans jamais toucher aux commandes en attente ou en cours.

---

## 2. Stack Technologique

- **Framework** : Next.js 16 (App Router, Server Components, Route Handlers, Instrumentation Hook)
- **Langage** : TypeScript 5
- **Base de données** : PostgreSQL + **Drizzle ORM** (`drizzle-orm/node-postgres`, `drizzle-kit`)
- **Validation & Sécurité** : `zod`, `bcryptjs` (coût 12), cookies `HttpOnly` + `SameSite=Lax`, limitation de débit par IP (`rate-limit`), validation binaire des fichiers (JPG/PNG/WEBP/PDF)
- **Design & Animations** : Tailwind CSS 4, Framer Motion, typographies `Shippori Mincho`, `Plus Jakarta Sans` et `JetBrains Mono`

---

## 3. Architecture du Projet

```text
├── src/
│   ├── app/
│   │   ├── page.tsx                              # Page d’accueil & carte dynamique (SSR PostgreSQL)
│   │   ├── admin/
│   │   │   ├── page.tsx                          # Console d’administration protégée (/admin)
│   │   │   └── login/page.tsx                    # Authentification administrateur (/admin/login)
│   │   └── api/
│   │       ├── health/route.ts                   # Vérification santé PostgreSQL
│   │       ├── storefront/route.ts               # Données publiques catalogue & communes
│   │       ├── media/[id]/route.ts               # Diffusion d’images produits téléversées
│   │       ├── orders/route.ts                   # Création sécurisée de commande (calcul serveur)
│   │       ├── orders/[orderNumber]/             # Suivi client & renvoi de justificatif BaridiMob
│   │       └── admin/                            # Routes API protégées (auth, commandes, reçus privés, produits, catégories, livraison, paramètres, nettoyage)
│   ├── components/
│   │   ├── HaiSushiLogo.tsx                      # Logo vectoriel fidèle HAI SUSHI
│   │   ├── JapanesePatterns.tsx                  # Sceaux Hanko & séparateurs japonais
│   │   ├── storefront/                           # Composants boutique, panier & tunnel de commande
│   │   └── admin/                                # Composants du tableau de bord administrateur
│   ├── db/
│   │   ├── index.ts                              # Pool PostgreSQL & instance Drizzle
│   │   └── schema.ts                             # Schéma relationnel complet & index
│   ├── lib/
│   │   ├── auth.ts                               # Sessions administrateur & hachage bcrypt
│   │   ├── cleanup.ts                            # Moteur transactionnel d’archivage et rétention
│   │   ├── constants.ts                          # Statuts, formatage DZD, paramètres par défaut
│   │   ├── rate-limit.ts                         # Protection anti-abus par IP
│   │   ├── seed.ts                               # Initialisation idempotente (admin, communes d’Alger, menu)
│   │   ├── settings-service.ts                   # Persistance JSONB des configurations
│   │   └── validation.ts                         # Schémas Zod & vérification des signatures de fichiers
│   └── instrumentation.ts                        # Démarrage serveur & planificateur automatique de nettoyage
├── drizzle.config.json                           # Configuration Drizzle Kit
└── .env.example                                  # Modèle des variables d’environnement
```

---

## 4. Installation & Démarrage Local

### Prérequis
- **Node.js** >= 20
- **PostgreSQL** >= 14

### Étapes d’installation
1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Configurer les variables d’environnement :
   ```bash
   cp .env.example .env
   ```
   Renseignez `DATABASE_URL` ainsi que les identifiants initiaux souhaités.

---

## 5. Variables d’Environnement

Consultez `.env.example` :

| Variable | Description |
| :--- | :--- |
| `DATABASE_URL` | Chaîne de connexion PostgreSQL (`postgresql://user:pass@host:5432/db`) |
| `ADMIN_INITIAL_USERNAME` | Identifiant du premier administrateur créé si la table `admins` est vide (défaut : `admin`) |
| `ADMIN_INITIAL_EMAIL` | E-mail du premier administrateur (défaut : `contact@haisushi.dz`) |
| `ADMIN_INITIAL_PASSWORD` | Mot de passe initial haché au premier démarrage (à modifier dès la première connexion) |
| `CRON_SECRET` | Jeton optionnel pour déclencher `/api/admin/cleanup` depuis un planificateur externe |

---

## 6. Configuration Base de Données & Migrations

Appliquer le schéma PostgreSQL avec Drizzle Kit :
```bash
npx drizzle-kit push
```
Pour générer des fichiers SQL de migration versionnés :
```bash
npx drizzle-kit generate
```
Au premier démarrage du serveur Next.js (`src/instrumentation.ts`), `ensureSeeded()` crée automatiquement de manière idempotente :
- Le premier compte administrateur (si aucun n’existe),
- Les 18 communes initiales de la wilaya d’Alger,
- Les catégories et produits initiaux en français,
- Les paramètres par défaut sans jamais écraser vos modifications ultérieures.

---

## 7. Exécution & Build de Production

- **Développement** :
  ```bash
  npm run dev
  ```
- **Vérification TypeScript & Lint** :
  ```bash
  npx next typegen
  npm exec tsc -- --noEmit
  npm run lint
  ```
- **Build de production & démarrage** :
  ```bash
  npm run build
  npm run start
  ```

---

## 8. Guides d’Administration (`/admin`)

L’interface d’administration est accessible uniquement via l’URL privée `/admin` (aucun lien public n’est affiché sur la boutique).

### A. Créer le premier administrateur & modifier le mot de passe
1. Définissez `ADMIN_INITIAL_USERNAME`, `ADMIN_INITIAL_EMAIL` et `ADMIN_INITIAL_PASSWORD` dans `.env` avant le premier lancement.
2. Connectez-vous sur `/admin/login`.
3. Ouvrez **Sécurité & Compte** dans la barre latérale, saisissez le mot de passe actuel puis le nouveau mot de passe (minimum 8 caractères avec majuscule, minuscule et chiffre). Toutes les autres sessions sont automatiquement révoquées.

### B. Configurer BaridiMob
1. Rendez-vous dans **Paiement BaridiMob**.
2. Saisissez votre **Numéro RIP CCP**, le **Titulaire du compte**, le **Téléphone** et vos **Instructions**.
3. Lorsqu’un client paie par BaridiMob et téléverse son reçu, la commande passe en **« Paiement à vérifier »** / **« En attente de vérification »** (jamais marquée payée automatiquement).
4. Dans **Commandes**, cliquez sur **Gérer** pour visualiser le reçu via le flux privé `/api/admin/payment-proofs/[id]` puis cliquez sur **Valider le paiement BaridiMob** ou **Rejeter**.

### C. Configurer les communes de livraison (Wilaya d’Alger)
1. Ouvrez **Livraison Alger**.
2. Modifiez le minimum de commande global, le seuil de livraison offerte, ou ajoutez/activez/désactivez les communes d’Alger et leurs tarifs en DZD.
3. Toute tentative de commande hors des communes actives d’Alger est bloquée côté client et côté serveur.

### D. Archivage comptable & nettoyage automatique des commandes
1. Ouvrez **Site & Rétention**.
2. Configurez :
   - **Rétention des commandes Livrées + Payées** (en heures, par défaut `72h`) : une fois ce délai écoulé, une transaction PostgreSQL copie l’enregistrement financier complet dans `archived_orders` avant de supprimer la commande active de `orders`. Le chiffre d’affaires et l’historique restent intégralement préservés.
   - **Rétention des commandes Annulées** (en heures, par défaut `24h`) : planifie la purge opérationnelle après annulation.
3. Règles de sécurité strictes :
   - Les commandes en attente, à vérifier, confirmées, en préparation, en livraison, ou payées mais non encore livrées ne reçoivent **aucune** date de suppression (`scheduled_cleanup_at = NULL`) et ne sont **jamais** supprimées.
   - Le planificateur tourne côté serveur toutes les 5 minutes via `src/instrumentation.ts` (et peut aussi être déclenché via `POST /api/admin/cleanup`).

---

## 9. Dépannage (Troubleshooting)

- **Erreur `DATABASE_URL is required`** : Vérifiez que `.env` contient une URL PostgreSQL valide et que le service PostgreSQL est démarré.
- **Tables manquantes** : Exécutez `npx drizzle-kit push` à la racine du projet.
- **Échec de téléversement d’un reçu BaridiMob** : Le fichier doit être un véritable JPG, PNG, WEBP ou PDF (les signatures binaires sont vérifiées côté serveur) et peser moins de 5 Mo.
- **Trop de tentatives (`429`)** : Patientez la durée indiquée par le limiteur anti-force-brute avant de réessayer.
