import { PrismaClient, BaseUnit, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('bakery123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@bakery.local' },
    update: {},
    create: {
      name: 'Bakery Owner',
      email: 'admin@bakery.local',
      passwordHash,
      role: UserRole.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'baker@bakery.local' },
    update: {},
    create: {
      name: 'Head Baker',
      email: 'baker@bakery.local',
      passwordHash,
      role: UserRole.BAKER,
    },
  });

  await prisma.user.upsert({
    where: { email: 'cashier@bakery.local' },
    update: {},
    create: {
      name: 'Front Cashier',
      email: 'cashier@bakery.local',
      passwordHash,
      role: UserRole.CASHIER,
    },
  });

  const supplier = await prisma.supplier.upsert({
    where: { id: 'seed-supplier-mill' },
    update: {},
    create: {
      id: 'seed-supplier-mill',
      name: 'Golden Harvest Mill & Dairy',
      contactName: 'Sarah Jenkins',
      phone: '555-0142',
      email: 'orders@goldenharvest.example',
    },
  });

  const ingredientsData = [
    { sku: 'ING-FLOUR-01', name: 'Bread Flour', baseUnit: BaseUnit.GRAM, stock: 25000, reorder: 5000, cost: '0.1800' },
    { sku: 'ING-BUTTER-01', name: 'Unsalted Butter', baseUnit: BaseUnit.GRAM, stock: 10000, reorder: 2000, cost: '1.1000' },
    { sku: 'ING-SUGAR-01', name: 'Granulated Sugar', baseUnit: BaseUnit.GRAM, stock: 15000, reorder: 3000, cost: '0.2200' },
    { sku: 'ING-MILK-01', name: 'Whole Milk', baseUnit: BaseUnit.MILLILITER, stock: 12000, reorder: 3000, cost: '0.1600' },
    { sku: 'ING-CREAM-01', name: 'Heavy Whipping Cream', baseUnit: BaseUnit.MILLILITER, stock: 8000, reorder: 2000, cost: '0.4500' },
    { sku: 'ING-COCOA-01', name: 'Dutch Cocoa Powder', baseUnit: BaseUnit.GRAM, stock: 4000, reorder: 800, cost: '0.9500' },
    { sku: 'ING-YEAST-01', name: 'Instant Dry Yeast', baseUnit: BaseUnit.GRAM, stock: 1000, reorder: 250, cost: '1.8000' },
    { sku: 'ING-EGG-01', name: 'Large Eggs', baseUnit: BaseUnit.PIECE, stock: 120, reorder: 30, cost: '35.0000' },
  ];

  const ingredientsBySku: Record<string, string> = {};
  for (const item of ingredientsData) {
    const ing = await prisma.ingredient.upsert({
      where: { sku: item.sku },
      update: {},
      create: {
        sku: item.sku,
        name: item.name,
        baseUnit: item.baseUnit,
        currentStock: item.stock,
        reorderLevel: item.reorder,
        avgCostPerUnitCents: item.cost,
        supplierId: supplier.id,
      },
    });
    ingredientsBySku[item.sku] = ing.id;

    const existingLot = await prisma.stockLot.findFirst({
      where: { ingredientId: ing.id },
    });
    if (!existingLot) {
      await prisma.stockLot.create({
        data: {
          ingredientId: ing.id,
          supplierId: supplier.id,
          lotCode: `INIT-${item.sku}`,
          quantityReceived: item.stock,
          quantityRemaining: item.stock,
          unitCostCents: item.cost,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });
    }
  }

  const categoryDefs = [
    { slug: 'breads', name: 'Artisan Breads', sortOrder: 1 },
    { slug: 'pastries', name: 'Pastries & Viennoiserie', sortOrder: 2 },
    { slug: 'cakes', name: 'Cakes (All Formats)', sortOrder: 3 },
    { slug: 'ice-cream', name: 'Ice Cream', sortOrder: 4 },
    { slug: 'bongo-milk', name: 'Bongo Milk & Dairy', sortOrder: 5 },
    { slug: 'soft-drinks', name: 'Soft Drinks', sortOrder: 6 },
    { slug: 'bottled-water', name: 'Bottled Water', sortOrder: 7 },
  ];

  const categoriesBySlug: Record<string, string> = {};
  for (const cat of categoryDefs) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder },
      create: cat,
    });
    categoriesBySlug[cat.slug] = saved.id;
  }

  const productsData = [
    // Breads & Pastries
    {
      sku: 'PRD-SOUR-01',
      name: 'Country Sourdough Loaf',
      categorySlug: 'breads',
      sellingPriceCents: 750,
      currentStock: 12,
      description: 'Naturally leavened crusty country loaf (800g)',
    },
    {
      sku: 'PRD-BAG-01',
      name: 'French Baguette',
      categorySlug: 'breads',
      sellingPriceCents: 375,
      currentStock: 18,
      description: 'Crisp golden traditional baguette',
    },
    {
      sku: 'PRD-CROIS-01',
      name: 'Butter Croissant',
      categorySlug: 'pastries',
      sellingPriceCents: 425,
      currentStock: 24,
      description: 'Flaky laminated French-style butter croissant',
    },
    // Cakes (All Formats: Cupcake, Slice, Loaf, Whole 8", Custom Tiered, Bento)
    {
      sku: 'PRD-CAKE-CUP-01',
      name: 'Red Velvet Cupcake (Single)',
      categorySlug: 'cakes',
      sellingPriceCents: 350,
      currentStock: 24,
      description: 'Individual frosted cupcake format',
    },
    {
      sku: 'PRD-CAKE-SLC-01',
      name: 'Chocolate Fudge Cake Slice',
      categorySlug: 'cakes',
      sellingPriceCents: 550,
      currentStock: 16,
      description: 'Rich layered chocolate cake by the slice',
    },
    {
      sku: 'PRD-CAKE-LOAF-01',
      name: 'Lemon Drizzle Loaf Cake',
      categorySlug: 'cakes',
      sellingPriceCents: 1400,
      currentStock: 8,
      description: 'Whole loaf-format tea cake',
    },
    {
      sku: 'PRD-CAKE-BENTO-01',
      name: 'Mini Bento Cake (4-Inch)',
      categorySlug: 'cakes',
      sellingPriceCents: 1800,
      currentStock: 6,
      description: 'Lunchbox mini celebration cake format',
    },
    {
      sku: 'PRD-CAKE-WHL-08',
      name: 'Classic Celebration Cake (8-Inch Whole)',
      categorySlug: 'cakes',
      sellingPriceCents: 4200,
      currentStock: 4,
      description: 'Whole 8-inch double-layer sponge cake',
    },
    {
      sku: 'PRD-CAKE-TIER-02',
      name: 'Custom Two-Tier Event Cake',
      categorySlug: 'cakes',
      sellingPriceCents: 12500,
      currentStock: 2,
      description: 'Multi-tier wedding/birthday celebration cake format',
    },
    // Ice Cream
    {
      sku: 'PRD-ICE-SCOOP-01',
      name: 'Vanilla Bean Ice Cream (Single Scoop)',
      categorySlug: 'ice-cream',
      sellingPriceCents: 375,
      currentStock: 30,
      description: 'Cup or waffle cone single scoop',
    },
    {
      sku: 'PRD-ICE-CONE-02',
      name: 'Belgian Chocolate Ice Cream (Double Cone)',
      categorySlug: 'ice-cream',
      sellingPriceCents: 575,
      currentStock: 25,
      description: 'Crisp waffle cone with two scoops',
    },
    {
      sku: 'PRD-ICE-TUB-500',
      name: 'Strawberry Swirl Ice Cream Tub (500ml)',
      categorySlug: 'ice-cream',
      sellingPriceCents: 895,
      currentStock: 15,
      description: 'Take-home 500ml pint tub',
    },
    // Bongo Milk
    {
      sku: 'PRD-BONGO-300',
      name: 'Bongo Milk Flavored (300ml)',
      categorySlug: 'bongo-milk',
      sellingPriceCents: 180,
      currentStock: 40,
      description: 'Chilled 300ml Bongo flavored milk bottle',
    },
    {
      sku: 'PRD-BONGO-500',
      name: 'Bongo Milk Fresh (500ml)',
      categorySlug: 'bongo-milk',
      sellingPriceCents: 250,
      currentStock: 36,
      description: 'Fresh chilled Bongo Milk 500ml pack',
    },
    {
      sku: 'PRD-BONGO-1000',
      name: 'Bongo Milk Family Pack (1L)',
      categorySlug: 'bongo-milk',
      sellingPriceCents: 450,
      currentStock: 20,
      description: 'Bongo Milk 1-liter carton',
    },
    // Soft Drinks
    {
      sku: 'PRD-SODA-COLA',
      name: 'Classic Cola Soft Drink (330ml)',
      categorySlug: 'soft-drinks',
      sellingPriceCents: 200,
      currentStock: 48,
      description: 'Chilled 330ml cola can',
    },
    {
      sku: 'PRD-SODA-ORNG',
      name: 'Sparkling Orange Soda (330ml)',
      categorySlug: 'soft-drinks',
      sellingPriceCents: 200,
      currentStock: 48,
      description: 'Chilled 330ml orange soda',
    },
    {
      sku: 'PRD-SODA-LEM',
      name: 'Lemon-Lime Soft Drink (500ml)',
      categorySlug: 'soft-drinks',
      sellingPriceCents: 250,
      currentStock: 36,
      description: 'Chilled 500ml lemon-lime bottle',
    },
    // Bottled Water
    {
      sku: 'PRD-WAT-500',
      name: 'Still Bottled Water (500ml)',
      categorySlug: 'bottled-water',
      sellingPriceCents: 125,
      currentStock: 60,
      description: 'Pure still spring water 500ml',
    },
    {
      sku: 'PRD-WAT-1500',
      name: 'Still Bottled Water (1.5L)',
      categorySlug: 'bottled-water',
      sellingPriceCents: 225,
      currentStock: 30,
      description: 'Large still mineral water 1.5L',
    },
    {
      sku: 'PRD-WAT-SPK-500',
      name: 'Sparkling Bottled Water (500ml)',
      categorySlug: 'bottled-water',
      sellingPriceCents: 175,
      currentStock: 36,
      description: 'Chilled sparkling mineral water 500ml',
    },
  ];

  const productsBySku: Record<string, string> = {};
  for (const p of productsData) {
    const saved = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {},
      create: {
        sku: p.sku,
        name: p.name,
        categoryId: categoriesBySlug[p.categorySlug],
        sellingPriceCents: p.sellingPriceCents,
        currentStock: p.currentStock,
        description: p.description,
      },
    });
    productsBySku[p.sku] = saved.id;
  }

  await prisma.recipe.upsert({
    where: { productId: productsBySku['PRD-SOUR-01'] },
    update: {},
    create: {
      productId: productsBySku['PRD-SOUR-01'],
      yieldQuantity: 6,
      prepMinutes: 45,
      bakeMinutes: 40,
      instructions:
        'Mix flour and water, autolyse 45 min, fold, cold proof overnight, bake at 245C with steam.',
      items: {
        create: [
          { ingredientId: ingredientsBySku['ING-FLOUR-01'], quantity: 3000 },
          { ingredientId: ingredientsBySku['ING-YEAST-01'], quantity: 15 },
        ],
      },
    },
  });

  await prisma.recipe.upsert({
    where: { productId: productsBySku['PRD-CROIS-01'] },
    update: {},
    create: {
      productId: productsBySku['PRD-CROIS-01'],
      yieldQuantity: 12,
      prepMinutes: 90,
      bakeMinutes: 18,
      instructions:
        'Prepare detrempe, laminate with butter block (3x3 folds), proof 2h at 26C, egg wash and bake at 200C.',
      items: {
        create: [
          { ingredientId: ingredientsBySku['ING-FLOUR-01'], quantity: 600 },
          { ingredientId: ingredientsBySku['ING-BUTTER-01'], quantity: 350 },
          { ingredientId: ingredientsBySku['ING-MILK-01'], quantity: 300 },
          { ingredientId: ingredientsBySku['ING-SUGAR-01'], quantity: 70 },
          { ingredientId: ingredientsBySku['ING-YEAST-01'], quantity: 12 },
          { ingredientId: ingredientsBySku['ING-EGG-01'], quantity: 2 },
        ],
      },
    },
  });

  await prisma.recipe.upsert({
    where: { productId: productsBySku['PRD-CAKE-WHL-08'] },
    update: {},
    create: {
      productId: productsBySku['PRD-CAKE-WHL-08'],
      yieldQuantity: 2,
      prepMinutes: 35,
      bakeMinutes: 32,
      instructions:
        'Cream butter and sugar, beat in eggs, fold flour and milk, bake in 8-inch pans at 175C and frost.',
      items: {
        create: [
          { ingredientId: ingredientsBySku['ING-FLOUR-01'], quantity: 600 },
          { ingredientId: ingredientsBySku['ING-BUTTER-01'], quantity: 400 },
          { ingredientId: ingredientsBySku['ING-SUGAR-01'], quantity: 500 },
          { ingredientId: ingredientsBySku['ING-MILK-01'], quantity: 350 },
          { ingredientId: ingredientsBySku['ING-CREAM-01'], quantity: 400 },
          { ingredientId: ingredientsBySku['ING-EGG-01'], quantity: 8 },
        ],
      },
    },
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
