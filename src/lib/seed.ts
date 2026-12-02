import { db } from "@/db";
import {
  admins,
  categories,
  deliveryAreas,
  products,
  settings,
} from "@/db/schema";
import { eq } from "drizzle-orm";
import { DEFAULT_SETTINGS } from "./constants";
import { hashPassword } from "./auth";

let seedingPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedingPromise) {
    return seedingPromise;
  }

  seedingPromise = (async () => {
    try {
      // 1. Ensure at least one administrator exists
      const existingAdmins = await db.select({ id: admins.id }).from(admins).limit(1);
      if (existingAdmins.length === 0) {
        const username = process.env.ADMIN_INITIAL_USERNAME?.trim() || "admin";
        const email =
          process.env.ADMIN_INITIAL_EMAIL?.trim() || "contact@haisushi.dz";
        const initialPassword =
          process.env.ADMIN_INITIAL_PASSWORD || "HaiSushi@2026!";
        const passwordHash = await hashPassword(initialPassword);

        await db
          .insert(admins)
          .values({
            username,
            email,
            passwordHash,
            role: "superadmin",
          })
          .onConflictDoNothing();
      }

      // 2. Ensure default settings keys exist without overwriting admin changes
      for (const [key, defaultValue] of Object.entries(DEFAULT_SETTINGS)) {
        const existing = await db
          .select({ key: settings.key })
          .from(settings)
          .where(eq(settings.key, key))
          .limit(1);
        if (existing.length === 0) {
          await db
            .insert(settings)
            .values({ key, value: defaultValue, updatedAt: new Date() })
            .onConflictDoNothing();
        }
      }

      // 3. Check one-time catalog & communes seed marker
      const seedMarker = await db
        .select()
        .from(settings)
        .where(eq(settings.key, "catalog_seeded_v1"))
        .limit(1);

      if (seedMarker.length > 0) {
        return;
      }

      // Seed Algiers Communes (Wilaya d'Alger)
      const communesSeed = [
        { commune: "El Biar", fee: 300, time: "25 – 35 min", min: 1800 },
        { commune: "Hydra", fee: 350, time: "30 – 40 min", min: 1800 },
        { commune: "Ben Aknoun", fee: 350, time: "30 – 40 min", min: 1800 },
        { commune: "Dély Ibrahim", fee: 400, time: "30 – 45 min", min: 1800 },
        { commune: "Bir Mourad Raïs", fee: 350, time: "30 – 45 min", min: 1800 },
        { commune: "Alger Centre", fee: 350, time: "30 – 45 min", min: 1800 },
        { commune: "Sidi M’Hamed", fee: 350, time: "30 – 45 min", min: 1800 },
        { commune: "Chéraga", fee: 450, time: "35 – 50 min", min: 2000 },
        { commune: "Kouba", fee: 400, time: "35 – 50 min", min: 2000 },
        { commune: "Draria", fee: 450, time: "35 – 50 min", min: 2000 },
        { commune: "Ouled Fayet", fee: 450, time: "40 – 55 min", min: 2200 },
        { commune: "Bouchaoui", fee: 500, time: "40 – 55 min", min: 2200 },
        { commune: "Husseïn Dey", fee: 450, time: "35 – 50 min", min: 2000 },
        { commune: "Mohammadia", fee: 500, time: "40 – 55 min", min: 2200 },
        { commune: "Bab Ezzouar", fee: 500, time: "45 – 60 min", min: 2500 },
        { commune: "Bordj El Kiffan", fee: 600, time: "45 – 60 min", min: 2500 },
        { commune: "Dar El Beïda", fee: 600, time: "45 – 60 min", min: 2500 },
        { commune: "Birkhadem", fee: 400, time: "35 – 50 min", min: 2000 },
      ];

      for (const area of communesSeed) {
        await db
          .insert(deliveryAreas)
          .values({
            wilaya: "Alger",
            commune: area.commune,
            deliveryFeeDzd: area.fee,
            estimatedMinutes: area.time,
            minOrderDzd: area.min,
            isActive: true,
          })
          .onConflictDoNothing();
      }

      // Seed Categories
      const categorySeedData = [
        {
          name: "Sushi Rolls Signature",
          slug: "sushi-rolls-signature",
          description:
            "Créations contemporaines signées HAI SUSHI aux saveurs intenses et dressage soigné.",
          imageUrl:
            "https://images.pexels.com/photos/37260671/pexels-photo-37260671.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          displayOrder: 1,
        },
        {
          name: "California Rolls",
          slug: "california-rolls",
          description:
            "Rouleaux inversés enrobés de sésame torréfié ou tobiko, au cœur fondant et frais.",
          imageUrl:
            "https://images.pexels.com/photos/28291554/pexels-photo-28291554.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          displayOrder: 2,
        },
        {
          name: "Maki",
          slug: "maki",
          description:
            "L’essentiel de la tradition japonaise : feuille de nori croustillante et riz vinaigré.",
          imageUrl:
            "https://images.pexels.com/photos/681586/sushi-japan-soya-rice-681586.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          displayOrder: 3,
        },
        {
          name: "Nigiri",
          slug: "nigiri",
          description:
            "Tranches généreuses de poisson noble déposées sur un coussin de riz shari tiède.",
          imageUrl:
            "https://images.pexels.com/photos/32482533/pexels-photo-32482533.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          displayOrder: 4,
        },
        {
          name: "Sashimi",
          slug: "sashimi",
          description:
            "Découpes pures au couteau japonais pour apprécier toute la finesse du poisson cru.",
          imageUrl:
            "https://images.pexels.com/photos/28559483/pexels-photo-28559483.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          displayOrder: 5,
        },
        {
          name: "Special Boxes",
          slug: "special-boxes",
          description:
            "Coffrets dégustation exclusifs réunissant nos meilleures pièces en un écrin raffiné.",
          imageUrl:
            "https://images.pexels.com/photos/11463208/pexels-photo-11463208.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          displayOrder: 6,
        },
        {
          name: "Combos",
          slug: "combos",
          description:
            "Plateaux généreux à partager en duo, en famille ou entre convives à Alger.",
          imageUrl:
            "https://images.pexels.com/photos/11463203/pexels-photo-11463203.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          displayOrder: 7,
        },
        {
          name: "Boissons",
          slug: "boissons",
          description:
            "Infusions glacées japonaises, thés verts et boissons fraîches pour accompagner votre repas.",
          imageUrl:
            "https://images.pexels.com/photos/33166521/pexels-photo-33166521.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          displayOrder: 8,
        },
      ];

      const insertedCats = new Map<string, number>();
      for (const cat of categorySeedData) {
        const [inserted] = await db
          .insert(categories)
          .values({
            name: cat.name,
            slug: cat.slug,
            description: cat.description,
            imageUrl: cat.imageUrl,
            displayOrder: cat.displayOrder,
            isActive: true,
          })
          .onConflictDoNothing()
          .returning({ id: categories.id, slug: categories.slug });

        if (inserted) {
          insertedCats.set(inserted.slug, inserted.id);
        } else {
          const [existing] = await db
            .select({ id: categories.id })
            .from(categories)
            .where(eq(categories.slug, cat.slug))
            .limit(1);
          if (existing) insertedCats.set(cat.slug, existing.id);
        }
      }

      const productSeedData = [
        {
          categorySlug: "sushi-rolls-signature",
          name: "Dragon Rouge Aburi",
          slug: "dragon-rouge-aburi",
          description:
            "Crevette tempura croustillante et avocat fondant, recouvert de saumon snacké à la flamme, sauce kabayaki maison et éclats de piment doux.",
          ingredients:
            "Saumon frais snacké, crevette tempura, avocat, riz vinaigré, sauce unagi, mayonnaise épicée, ciboulette",
          pieceCount: 8,
          priceDzd: 1950,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/1893568/pexels-photo-1893568.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: true,
          isBestseller: true,
        },
        {
          categorySlug: "sushi-rolls-signature",
          name: "Crispy Hot Volcano",
          slug: "crispy-hot-volcano",
          description:
            "Rouleau chaud pané au panko doré, garni de saumon, cream cheese onctueux et nappé d’une réduction teriyaki caramélisée.",
          ingredients:
            "Saumon, fromage frais, chapelure panko japonaise, riz shari, sauce teriyaki, sésame blanc",
          pieceCount: 8,
          priceDzd: 1750,
          promoPriceDzd: 1550,
          imageUrl:
            "https://images.pexels.com/photos/11064614/pexels-photo-11064614.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: true,
          isBestseller: true,
        },
        {
          categorySlug: "sushi-rolls-signature",
          name: "Ebi Tempura Royal",
          slug: "ebi-tempura-royal",
          description:
            "Cœur de gambas en tempura légère, concombre croquant, avocat mûr à point et perles de tobiko rouge.",
          ingredients:
            "Gambas tempura, avocat, concombre, œufs de poisson volant tobiko, mayonnaise japonaise Kewpie",
          pieceCount: 8,
          priceDzd: 1850,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/38485707/pexels-photo-38485707.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: true,
        },
        {
          categorySlug: "california-rolls",
          name: "California Saumon Avocat",
          slug: "california-saumon-avocat",
          description:
            "Le grand classique tout en équilibre : saumon frais d’Écosse, avocat crémeux et graines de sésame torréfiées.",
          ingredients: "Saumon frais, avocat, riz vinaigré, algue nori, sésame grillé",
          pieceCount: 8,
          priceDzd: 1350,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/28291554/pexels-photo-28291554.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: true,
        },
        {
          categorySlug: "california-rolls",
          name: "California Thon Épicé",
          slug: "california-thon-epice",
          description:
            "Thon rouge finement coupé au couteau, relevé d’une sauce sriracha-yuzu délicate et concombre croquant.",
          ingredients: "Thon rouge, concombre, sauce spicy yuzu, sésame noir et blanc",
          pieceCount: 8,
          priceDzd: 1450,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/28291549/pexels-photo-28291549.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: false,
        },
        {
          categorySlug: "california-rolls",
          name: "California Surimi Tobiko",
          slug: "california-surimi-tobiko",
          description:
            "Chair de crabe préparée, avocat fondant et enrobage généreux d’œufs tobiko croquants.",
          ingredients: "Chair de surimi premium, avocat, mayonnaise japonaise, tobiko orange",
          pieceCount: 8,
          priceDzd: 1250,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/4353087/pexels-photo-4353087.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: false,
        },
        {
          categorySlug: "maki",
          name: "Maki Saumon Pur",
          slug: "maki-saumon-pur",
          description:
            "Six bouchées traditionnelles au cœur de saumon fondant enveloppé de riz shari et feuille de nori grillée.",
          ingredients: "Saumon frais, riz japonais vinaigré, feuille d’algue nori",
          pieceCount: 6,
          priceDzd: 850,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/12437580/pexels-photo-12437580.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: false,
        },
        {
          categorySlug: "maki",
          name: "Maki Thon Rouge Tekka",
          slug: "maki-thon-rouge-tekka",
          description:
            "Le véritable Tekka Maki japonais préparé avec du thon rouge sélectionné pour sa tendreté.",
          ingredients: "Thon rouge frais, riz japonais vinaigré, algue nori",
          pieceCount: 6,
          priceDzd: 950,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/681586/sushi-japan-soya-rice-681586.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: false,
        },
        {
          categorySlug: "maki",
          name: "Maki Avocat Cream Cheese",
          slug: "maki-avocat-cream-cheese",
          description:
            "Alliance végétarienne douce et veloutée d’avocat mûr et de fromage frais.",
          ingredients: "Avocat frais, cream cheese, riz vinaigré, algue nori",
          pieceCount: 6,
          priceDzd: 750,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/7029909/pexels-photo-7029909.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: false,
        },
        {
          categorySlug: "nigiri",
          name: "Nigiri Saumon Fondant",
          slug: "nigiri-saumon-fondant",
          description:
            "Quatre pièces de nigiri façonnées à la main, garnies de filets de saumon soyeux.",
          ingredients: "Filet de saumon frais, riz shari tiède, pointe de wasabi doux",
          pieceCount: 4,
          priceDzd: 1200,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/28574950/pexels-photo-28574950.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: true,
          isBestseller: true,
        },
        {
          categorySlug: "nigiri",
          name: "Nigiri Saumon Aburi Ponzu",
          slug: "nigiri-saumon-aburi-ponzu",
          description:
            "Saumon légèrement caramélisé au chalumeau, relevé d’une goutte de sauce ponzu aux agrumes et ciboule fine.",
          ingredients: "Saumon snacké, sauce ponzu yuzu, ciboule ciselée, riz shari",
          pieceCount: 4,
          priceDzd: 1350,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/28574968/pexels-photo-28574968.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: true,
          isBestseller: false,
        },
        {
          categorySlug: "sashimi",
          name: "Sashimi Saumon Impérial",
          slug: "sashimi-saumon-imperial",
          description:
            "Huit tranches épaisses de cœur de filet de saumon cru, accompagnées de gingembre mariné et wasabi.",
          ingredients: "Cœur de filet de saumon, radis daikon, feuille de shiso",
          pieceCount: 8,
          priceDzd: 2100,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/28992204/pexels-photo-28992204.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: false,
        },
        {
          categorySlug: "sashimi",
          name: "Duo Sashimi Saumon & Thon",
          slug: "duo-sashimi-saumon-thon",
          description:
            "Assortiment dégustation de dix tranches de saumon et thon rouge coupées à la commande.",
          ingredients: "Saumon frais (5 pces), thon rouge (5 pces), sésame torréfié",
          pieceCount: 10,
          priceDzd: 2550,
          promoPriceDzd: 2300,
          imageUrl:
            "https://images.pexels.com/photos/28559483/pexels-photo-28559483.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: true,
          isBestseller: false,
        },
        {
          categorySlug: "special-boxes",
          name: "Box HAI Signature — 24 Pièces",
          slug: "box-hai-signature-24",
          description:
            "Notre coffret emblématique : 8 Dragon Rouge Aburi, 8 California Saumon Avocat, 4 Nigiri Saumon et 4 Maki Thon.",
          ingredients:
            "Dragon Rouge (8), California Saumon (8), Nigiri Saumon (4), Maki Thon (4), sauces soja sucrée & salée incluses",
          pieceCount: 24,
          priceDzd: 4400,
          promoPriceDzd: 3850,
          imageUrl:
            "https://images.pexels.com/photos/11463208/pexels-photo-11463208.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: true,
          isBestseller: true,
        },
        {
          categorySlug: "special-boxes",
          name: "Box Salmon Lovers — 18 Pièces",
          slug: "box-salmon-lovers-18",
          description:
            "100 % saumon pour les amateurs exigeants : 6 Sashimi Saumon, 4 Nigiri Saumon, 8 California Saumon Avocat.",
          ingredients:
            "Sashimi Saumon (6), Nigiri Saumon (4), California Saumon Avocat (8)",
          pieceCount: 18,
          priceDzd: 3650,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/8165339/pexels-photo-8165339.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: true,
          isBestseller: true,
        },
        {
          categorySlug: "combos",
          name: "Plateau Prestige Alger — 42 Pièces",
          slug: "plateau-prestige-alger-42",
          description:
            "Grand plateau de réception pour 3 à 4 convives : créations signatures chaudes et froides, nigiris, sashimis et californias variés.",
          ingredients:
            "Dragon Rouge (8), Crispy Volcano (8), Ebi Tempura (8), California Thon (6), Maki Saumon (6), Nigiri (6)",
          pieceCount: 42,
          priceDzd: 7400,
          promoPriceDzd: 6600,
          imageUrl:
            "https://images.pexels.com/photos/11463203/pexels-photo-11463203.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: true,
          isBestseller: true,
        },
        {
          categorySlug: "combos",
          name: "Combo Duo Kyoto — 30 Pièces",
          slug: "combo-duo-kyoto-30",
          description:
            "L’accord idéal à partager à deux : sélection équilibrée de rolls croustillants, californias fondants et nigiris artisanaux.",
          ingredients:
            "California Saumon (8), Crispy Hot Volcano (8), Maki Avocat Cheese (6), Maki Saumon (4), Nigiri Saumon (4)",
          pieceCount: 30,
          priceDzd: 5200,
          promoPriceDzd: 4750,
          imageUrl:
            "https://images.pexels.com/photos/11463204/pexels-photo-11463204.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: true,
        },
        {
          categorySlug: "boissons",
          name: "Thé Vert Glacé Yuzu & Citron",
          slug: "the-vert-glace-yuzu-citron",
          description:
            "Infusion maison de thé vert sencha glacé aux zestes de yuzu et citron frais, légèrement sucrée (33 cl).",
          ingredients: "Thé vert sencha japonais, jus de yuzu, citron jaune, menthe fraîche",
          pieceCount: 1,
          priceDzd: 450,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/8619612/pexels-photo-8619612.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: false,
        },
        {
          categorySlug: "boissons",
          name: "Matcha Glacé Artisanal",
          slug: "matcha-glace-artisanal",
          description:
            "Matcha cérémonial fouetté minute et servi frappé sur glace pour une finale désaltérante (33 cl).",
          ingredients: "Poudre de thé vert Matcha Uji, lait végétal léger, glace",
          pieceCount: 1,
          priceDzd: 600,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/33166521/pexels-photo-33166521.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: false,
        },
        {
          categorySlug: "boissons",
          name: "Eau Minérale Fraîche / Gazeuse (50 cl)",
          slug: "eau-minerale-fraiche",
          description:
            "Bouteille rafraîchie pour accompagner avec pureté vos dégustations de sashimi et nigiri.",
          ingredients: "Eau minérale naturelle 50 cl",
          pieceCount: 1,
          priceDzd: 150,
          promoPriceDzd: null,
          imageUrl:
            "https://images.pexels.com/photos/37981025/pexels-photo-37981025.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200",
          isFeatured: false,
          isBestseller: false,
        },
      ];

      for (const prod of productSeedData) {
        const categoryId = insertedCats.get(prod.categorySlug) ?? null;
        await db
          .insert(products)
          .values({
            categoryId,
            name: prod.name,
            slug: prod.slug,
            description: prod.description,
            ingredients: prod.ingredients,
            pieceCount: prod.pieceCount,
            priceDzd: prod.priceDzd,
            promoPriceDzd: prod.promoPriceDzd,
            imageUrl: prod.imageUrl,
            isAvailable: true,
            isActive: true,
            isFeatured: prod.isFeatured,
            isBestseller: prod.isBestseller,
          })
          .onConflictDoNothing();
      }

      await db
        .insert(settings)
        .values({
          key: "catalog_seeded_v1",
          value: { seededAt: new Date().toISOString() },
          updatedAt: new Date(),
        })
        .onConflictDoNothing();
    } finally {
      seedingPromise = null;
    }
  })();

  return seedingPromise;
}
