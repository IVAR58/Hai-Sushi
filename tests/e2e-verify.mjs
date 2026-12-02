import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";
const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

// Minimal valid 1x1 PNG buffer (real PNG magic bytes)
const VALID_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

let adminCookie = "";
let sampleProducts = [];
let createdCashOrder = null;
let createdBaridiOrder = null;
let pendingProtectedOrder = null;

test("1. Homepage loads in French without forbidden sections or public admin links", async () => {
  const res = await fetch(`${BASE_URL}/`);
  assert.equal(res.status, 200);
  const html = await res.text();

  assert.match(html, /Commander maintenant/);
  assert.match(html, /Découvrir le menu/);
  assert.match(html, /Wilaya d’Alger/i);
  assert.match(html, /<video/i);

  // Must NOT link /admin publicly
  assert.equal(html.includes('href="/admin"'), false);
  assert.equal(html.includes("Notre histoire"), false);
  assert.equal(html.includes("Our Story"), false);
  assert.equal(html.includes("PayPal"), false);
  assert.equal(html.includes("Stripe"), false);
});

test("2. Storefront API returns seeded French categories, products, Algiers communes & settings", async () => {
  const res = await fetch(`${BASE_URL}/api/storefront`);
  assert.equal(res.status, 200);
  const data = await res.json();

  assert.ok(data.categories.length >= 8, "Expected at least 8 categories");
  assert.ok(data.products.length >= 20, "Expected at least 20 products");
  assert.ok(data.deliveryAreas.length >= 18, "Expected Algiers communes");
  assert.equal(data.settings.website.contactPhone, "0784 03 46 77");
  assert.match(data.settings.website.instagramUrl, /hai\.sushi\.213/);

  sampleProducts = data.products;
});

test("3. Checkout validation blocks outside-Algiers orders, below-minimum orders, and spoofed files", async () => {
  const expensiveProduct = sampleProducts.find((p) => p.priceDzd >= 3500);
  assert.ok(expensiveProduct);

  // Reject outside Alger
  const outsideRes = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customerName: "Client Test Oran",
      customerPhone: "0784034677",
      wilaya: "Oran",
      commune: "Oran Centre",
      addressDetail: "12 Rue Principale Oran",
      paymentMethod: "cash_on_delivery",
      items: [{ productId: expensiveProduct.id, quantity: 1 }],
    }),
  });
  assert.equal(outsideRes.status, 400);

  // Reject unsupported commune
  const badCommuneRes = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customerName: "Client Blida",
      customerPhone: "0784034677",
      wilaya: "Alger",
      commune: "Blida Centre",
      addressDetail: "Rue des Roses num 14",
      paymentMethod: "cash_on_delivery",
      items: [{ productId: expensiveProduct.id, quantity: 1 }],
    }),
  });
  assert.equal(badCommuneRes.status, 400);

  // Reject below minimum order (e.g. 150 DZD water bottle)
  const cheapProduct = sampleProducts.find((p) => p.priceDzd <= 500);
  if (cheapProduct) {
    const minOrderRes = await fetch(`${BASE_URL}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName: "Client Min",
        customerPhone: "0784034677",
        wilaya: "Alger",
        commune: "El Biar",
        addressDetail: "14 Boulevard Mohamed V, El Biar",
        paymentMethod: "cash_on_delivery",
        items: [{ productId: cheapProduct.id, quantity: 1 }],
      }),
    });
    assert.equal(minOrderRes.status, 400);
  }

  // Reject BaridiMob with spoofed non-image bytes
  const fdSpoof = new FormData();
  fdSpoof.append(
    "order",
    JSON.stringify({
      customerName: "Client Spoof",
      customerPhone: "0784034677",
      wilaya: "Alger",
      commune: "El Biar",
      addressDetail: "14 Boulevard Mohamed V, El Biar",
      paymentMethod: "baridimob",
      items: [{ productId: expensiveProduct.id, quantity: 1 }],
    })
  );
  fdSpoof.append(
    "receipt",
    new Blob(["not-a-real-png-binary"], { type: "image/png" }),
    "fake.png"
  );
  const spoofRes = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    body: fdSpoof,
  });
  assert.equal(spoofRes.status, 400);
});

test("4. Cash-on-delivery & BaridiMob orders create properly and never auto-verify BaridiMob", async () => {
  const boxProduct = sampleProducts.find((p) => p.priceDzd >= 3500);
  assert.ok(boxProduct);
  const expectedUnit = boxProduct.promoPriceDzd ?? boxProduct.priceDzd;

  // A. Cash on delivery order
  const cashRes = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customerName: "Amine Test Cash",
      customerPhone: "0551234567",
      wilaya: "Alger",
      commune: "El Biar",
      addressDetail: "Résidence Panorama, Bâtiment B, El Biar",
      deliveryInstructions: "Sonner à l’interphone 4",
      paymentMethod: "cash_on_delivery",
      items: [{ productId: boxProduct.id, quantity: 1 }],
    }),
  });
  assert.equal(cashRes.status, 201);
  const cashJson = await cashRes.json();
  createdCashOrder = cashJson.order;
  assert.match(createdCashOrder.orderNumber, /^HAI-\d{8}-\d{5}$/);
  assert.equal(createdCashOrder.subtotalDzd, expectedUnit);
  assert.equal(createdCashOrder.deliveryFeeDzd, 300);
  assert.equal(createdCashOrder.totalDzd, expectedUnit + 300);
  assert.equal(createdCashOrder.paymentStatus, "Paiement à la livraison");
  assert.equal(createdCashOrder.orderStatus, "Nouvelle commande");

  // Customer order lookup works with matching phone & blocks wrong phone
  const trackOk = await fetch(
    `${BASE_URL}/api/orders/${createdCashOrder.orderNumber}?phone=0551234567`
  );
  assert.equal(trackOk.status, 200);
  const trackWrong = await fetch(
    `${BASE_URL}/api/orders/${createdCashOrder.orderNumber}?phone=0660000000`
  );
  assert.equal(trackWrong.status, 403);

  // B. BaridiMob order with real PNG receipt
  const fdBaridi = new FormData();
  fdBaridi.append(
    "order",
    JSON.stringify({
      customerName: "Selma Test BaridiMob",
      customerPhone: "0771234567",
      wilaya: "Alger",
      commune: "Hydra",
      addressDetail: "Rue Mackley, Hydra, Alger",
      paymentMethod: "baridimob",
      transactionReference: "BM-TEST-998877",
      senderInfo: "Selma K.",
      items: [{ productId: boxProduct.id, quantity: 1 }],
    })
  );
  fdBaridi.append(
    "receipt",
    new Blob([VALID_PNG_BUFFER], { type: "image/png" }),
    "recu_baridimob.png"
  );

  const baridiRes = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    body: fdBaridi,
  });
  assert.equal(baridiRes.status, 201);
  const baridiJson = await baridiRes.json();
  createdBaridiOrder = baridiJson.order;
  assert.equal(createdBaridiOrder.paymentStatus, "En attente de vérification");
  assert.equal(createdBaridiOrder.orderStatus, "Paiement à vérifier");

  // C. Third order kept pending verification to prove cleanup NEVER touches pending orders
  const fdPending = new FormData();
  fdPending.append(
    "order",
    JSON.stringify({
      customerName: "Nassim Pending Guard",
      customerPhone: "0661234567",
      wilaya: "Alger",
      commune: "Kouba",
      addressDetail: "Rue Ben Omar, Kouba, Alger",
      paymentMethod: "baridimob",
      items: [{ productId: boxProduct.id, quantity: 1 }],
    })
  );
  fdPending.append(
    "receipt",
    new Blob([VALID_PNG_BUFFER], { type: "image/png" }),
    "pending_proof.png"
  );
  const pendingRes = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    body: fdPending,
  });
  assert.equal(pendingRes.status, 201);
  pendingProtectedOrder = (await pendingRes.json()).order;
});

test("5. Admin routes reject unauthenticated access and support login + password change", async () => {
  const unauthPage = await fetch(`${BASE_URL}/admin`, { redirect: "manual" });
  assert.ok([307, 308].includes(unauthPage.status));

  const unauthApi = await fetch(`${BASE_URL}/api/admin/overview`);
  assert.equal(unauthApi.status, 401);

  const unauthProof = await fetch(`${BASE_URL}/api/admin/payment-proofs/1`);
  assert.equal(unauthProof.status, 401);

  // Login with initial admin credentials
  const loginRes = await fetch(`${BASE_URL}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: "admin",
      password: process.env.ADMIN_INITIAL_PASSWORD || "HaiSushi@2026!",
    }),
  });
  assert.equal(loginRes.status, 200);
  const setCookie = loginRes.headers.get("set-cookie");
  assert.ok(setCookie && setCookie.includes("hai_admin_session="));
  adminCookie = setCookie.split(";")[0];

  // Test password change validation & revert cleanly
  const badPwRes = await fetch(`${BASE_URL}/api/admin/auth/password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify({
      currentPassword: "WrongCurrentPassword123",
      newPassword: "NewStrongPassword2026!",
      confirmPassword: "NewStrongPassword2026!",
    }),
  });
  assert.equal(badPwRes.status, 400);

  const changePwRes = await fetch(`${BASE_URL}/api/admin/auth/password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify({
      currentPassword: process.env.ADMIN_INITIAL_PASSWORD || "HaiSushi@2026!",
      newPassword: "TempUpdatedPassword2026!",
      confirmPassword: "TempUpdatedPassword2026!",
    }),
  });
  assert.equal(changePwRes.status, 200);

  // Restore original password
  const restorePwRes = await fetch(`${BASE_URL}/api/admin/auth/password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify({
      currentPassword: "TempUpdatedPassword2026!",
      newPassword: process.env.ADMIN_INITIAL_PASSWORD || "HaiSushi@2026!",
      confirmPassword: process.env.ADMIN_INITIAL_PASSWORD || "HaiSushi@2026!",
    }),
  });
  assert.equal(restorePwRes.status, 200);
});

test("6. Category & Product CRUD + Image Upload + Safe Category Deletion preserve products", async () => {
  // Upload product image
  const uploadFd = new FormData();
  uploadFd.append(
    "file",
    new Blob([VALID_PNG_BUFFER], { type: "image/png" }),
    "sushi_test.png"
  );
  const upRes = await fetch(`${BASE_URL}/api/admin/upload`, {
    method: "POST",
    headers: { Cookie: adminCookie },
    body: uploadFd,
  });
  assert.equal(upRes.status, 200);
  const { url: uploadedMediaUrl, mediaId } = await upRes.json();

  // Verify media serves publicly
  const mediaGet = await fetch(`${BASE_URL}${uploadedMediaUrl}`);
  assert.equal(mediaGet.status, 200);

  // Create category
  const catRes = await fetch(`${BASE_URL}/api/admin/categories`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify({
      name: "Édition Éphémère Test",
      description: "Catégorie temporaire de test QA",
      displayOrder: 99,
      isActive: true,
    }),
  });
  assert.equal(catRes.status, 201);
  const testCat = (await catRes.json()).category;

  // Create product inside test category
  const prodRes = await fetch(`${BASE_URL}/api/admin/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify({
      name: "Roll Test Éphémère",
      categoryId: testCat.id,
      description: "Création test pour vérifier la préservation des produits.",
      pieceCount: 8,
      priceDzd: 2100,
      promoPriceDzd: 1850,
      imageUrl: uploadedMediaUrl,
      isAvailable: true,
      isActive: true,
      isFeatured: false,
      isBestseller: false,
    }),
  });
  assert.equal(prodRes.status, 201);
  const testProd = (await prodRes.json()).product;

  // Safely delete category -> product MUST NOT be lost!
  const delCatRes = await fetch(
    `${BASE_URL}/api/admin/categories/${testCat.id}`,
    {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    }
  );
  assert.equal(delCatRes.status, 200);
  const delCatData = await delCatRes.json();
  assert.equal(delCatData.preservedProductsCount, 1);

  // Verify product still exists with categoryId === null
  const allProdsRes = await fetch(`${BASE_URL}/api/admin/products`, {
    headers: { Cookie: adminCookie },
  });
  const allProds = (await allProdsRes.json()).products;
  const preserved = allProds.find((p) => p.id === testProd.id);
  assert.ok(preserved, "Product must still exist after category deletion");
  assert.equal(preserved.categoryId, null);

  // Clean up test product & test uploaded media
  const delProdRes = await fetch(
    `${BASE_URL}/api/admin/products/${testProd.id}`,
    {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    }
  );
  assert.equal(delProdRes.status, 200);

  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  await pool.query("DELETE FROM uploaded_media WHERE id = $1", [mediaId]);
  await pool.end();
});

test("7. BaridiMob verification, Order status updates, and Automatic Archiving/Retention rules", async () => {
  const listRes = await fetch(`${BASE_URL}/api/admin/orders`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(listRes.status, 200);
  const ordersList = (await listRes.json()).orders;

  const baridiRow = ordersList.find(
    (o) => o.orderNumber === createdBaridiOrder.orderNumber
  );
  const cashRow = ordersList.find(
    (o) => o.orderNumber === createdCashOrder.orderNumber
  );
  const pendingRow = ordersList.find(
    (o) => o.orderNumber === pendingProtectedOrder.orderNumber
  );
  assert.ok(baridiRow && cashRow && pendingRow);
  assert.equal(baridiRow.paymentProofs.length, 1);

  // Admin can securely view private BaridiMob receipt
  const proofRes = await fetch(
    `${BASE_URL}/api/admin/payment-proofs/${baridiRow.paymentProofs[0].id}`,
    { headers: { Cookie: adminCookie } }
  );
  assert.equal(proofRes.status, 200);
  assert.equal(proofRes.headers.get("content-type"), "image/png");

  // Verify BaridiMob payment -> becomes Payée + Confirmée, NOT scheduled for deletion yet!
  const verifyRes = await fetch(`${BASE_URL}/api/admin/orders/${baridiRow.id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify({ proofAction: "verify" }),
  });
  assert.equal(verifyRes.status, 200);
  const verifiedOrder = (await verifyRes.json()).order;
  assert.equal(verifiedOrder.paymentStatus, "Payée");
  assert.equal(verifiedOrder.orderStatus, "Confirmée");
  assert.equal(
    verifiedOrder.scheduledCleanupAt,
    null,
    "Paid-only order not yet delivered must NEVER be scheduled for cleanup"
  );

  // Temporarily set retention to 0 hours so eligible closed orders archive/purge immediately
  const setZeroRes = await fetch(`${BASE_URL}/api/admin/settings`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify({
      retention: {
        autoCleanupEnabled: true,
        deliveredPaidRetentionHours: 0,
        cancelledRetentionHours: 0,
      },
    }),
  });
  assert.equal(setZeroRes.status, 200);

  // Mark BaridiMob order as Livrée (now Livrée + Payée -> eligible!)
  const deliverRes = await fetch(
    `${BASE_URL}/api/admin/orders/${baridiRow.id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
      },
      body: JSON.stringify({ orderStatus: "Livrée" }),
    }
  );
  assert.equal(deliverRes.status, 200);

  // Mark Cash order as Annulée (eligible for cancelled purge!)
  const cancelRes = await fetch(`${BASE_URL}/api/admin/orders/${cashRow.id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify({ orderStatus: "Annulée" }),
  });
  assert.equal(cancelRes.status, 200);

  // Run server cleanup
  const cleanupRes = await fetch(`${BASE_URL}/api/admin/cleanup`, {
    method: "POST",
    headers: { Cookie: adminCookie },
  });
  assert.equal(cleanupRes.status, 200);
  const cleanupData = await cleanupRes.json();
  assert.ok(cleanupData.result.archivedDeliveredCount >= 1);
  assert.ok(cleanupData.result.deletedCancelledCount >= 1);

  // Verify active orders: pendingRow MUST still exist, baridiRow & cashRow removed from active
  const afterActiveRes = await fetch(`${BASE_URL}/api/admin/orders`, {
    headers: { Cookie: adminCookie },
  });
  const afterActive = (await afterActiveRes.json()).orders;
  assert.ok(
    afterActive.some(
      (o) => o.orderNumber === pendingProtectedOrder.orderNumber
    ),
    "Pending verification order must NEVER be automatically deleted"
  );
  assert.equal(
    afterActive.some((o) => o.orderNumber === createdBaridiOrder.orderNumber),
    false,
    "Delivered+Paid order operational row should be archived and removed"
  );
  assert.equal(
    afterActive.some((o) => o.orderNumber === createdCashOrder.orderNumber),
    false,
    "Cancelled order operational row should be removed"
  );

  // Verify archived_orders preserved the financial record
  const archRes = await fetch(`${BASE_URL}/api/admin/orders?tab=archived`, {
    headers: { Cookie: adminCookie },
  });
  const archivedRows = (await archRes.json()).archivedOrders;
  const archivedBaridi = archivedRows.find(
    (a) => a.orderNumber === createdBaridiOrder.orderNumber
  );
  assert.ok(archivedBaridi, "Delivered+Paid order must exist in archived_orders");
  assert.equal(archivedBaridi.totalDzd, createdBaridiOrder.totalDzd);
  assert.equal(archivedBaridi.finalOrderStatus, "Livrée");

  // Restore default 72h / 24h retention settings
  const restoreRetention = await fetch(`${BASE_URL}/api/admin/settings`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify({
      retention: {
        autoCleanupEnabled: true,
        deliveredPaidRetentionHours: 72,
        cancelledRetentionHours: 24,
      },
    }),
  });
  assert.equal(restoreRetention.status, 200);

  // Clean up test orders & logs so production DB starts pristine
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  await pool.query("DELETE FROM orders WHERE order_number = ANY($1)", [
    [
      createdCashOrder.orderNumber,
      createdBaridiOrder.orderNumber,
      pendingProtectedOrder.orderNumber,
    ],
  ]);
  await pool.query("DELETE FROM archived_orders WHERE order_number = ANY($1)", [
    [createdCashOrder.orderNumber, createdBaridiOrder.orderNumber],
  ]);
  await pool.query("DELETE FROM cleanup_logs");
  await pool.end();
});

test("8. Admin logout revokes session cleanly", async () => {
  const logoutRes = await fetch(`${BASE_URL}/api/admin/auth/logout`, {
    method: "POST",
    headers: { Cookie: adminCookie },
  });
  assert.equal(logoutRes.status, 200);

  const checkAfterLogout = await fetch(`${BASE_URL}/api/admin/overview`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(checkAfterLogout.status, 401);
});
