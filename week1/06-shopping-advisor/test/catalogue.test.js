/**
 * Business-rule and tool tests. No AI involved. Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCatalogue, parseRamGB } from "../src/catalogue.js";
import { createStoreTools } from "../src/tools.js";

const cat = createCatalogue();
const names = (r) => r.products.map((p) => p.name);

test("parseRamGB", () => {
  assert.equal(parseRamGB("16GB"), 16);
  assert.equal(parseRamGB(" 8 gb "), 8);
  assert.equal(parseRamGB(undefined), null);
  assert.equal(parseRamGB("lots"), null);
});

test("search_product: exact, case-insensitive, partial, unknown, ambiguous", () => {
  assert.equal(cat.searchProduct("MacBook Air").product.price, 90000);
  assert.equal(cat.searchProduct("  macbook   air ").product.name, "MacBook Air");
  assert.equal(cat.searchProduct("vivobook").product.name, "ASUS Vivobook");
  assert.equal(cat.searchProduct("iPhone 15").found, false);
  const mouse = cat.searchProduct("mouse");
  assert.equal(mouse.product.name, "Logitech Mouse");
});

test("ambiguous query returns candidates", () => {
  const c = createCatalogue([
    { id: 1, name: "Dell Inspiron 14", category: "laptop", price: 1, stock: 1, ram: "8GB" },
    { id: 2, name: "Dell Inspiron 16", category: "laptop", price: 2, stock: 1, ram: "16GB" },
  ]);
  const r = c.searchProduct("Dell Inspiron");
  assert.equal(r.ambiguous, true);
  assert.deepEqual(r.candidates, ["Dell Inspiron 14", "Dell Inspiron 16"]);
});

test("filter: maxPrice is inclusive and out-of-stock items are disclosed", () => {
  const r = cat.filterProducts({ category: "laptop", maxPrice: 60000 });
  assert.deepEqual(names(r), ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]);
  assert.equal(r.products.find((p) => p.name === "Dell Inspiron").inStock, false);
  assert.equal(r.inStockCount, 2);
});

test("filter: 16GB within 60000 -> ASUS (in stock) + Dell (out of stock)", () => {
  const r = cat.filterProducts({ category: "laptops", maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(names(r), ["ASUS Vivobook", "Dell Inspiron"]);
  assert.deepEqual(r.products.filter((p) => p.inStock).map((p) => p.name), ["ASUS Vivobook"]);
});

test("filter: RAM requirement excludes accessories without RAM; impossible RAM -> empty", () => {
  assert.equal(cat.filterProducts({ category: "accessories", minRamGB: 8 }).count, 0);
  assert.equal(cat.filterProducts({ category: "accessories" }).count, 2);
  assert.equal(cat.filterProducts({ category: "laptop", minRamGB: 64 }).count, 0);
  assert.equal(cat.filterProducts({ category: "phones" }).found, false);
  assert.equal(cat.filterProducts({ category: "laptop", maxPrice: 0 }).count, 0);
});

test("check_stock", () => {
  assert.equal(cat.checkStock("Dell Inspiron").available, false);
  assert.equal(cat.checkStock("Dell Inspiron").status, "out of stock");
  assert.equal(cat.checkStock("Lenovo IdeaPad").stock, 8);
  assert.equal(cat.checkStock("Surface Pro").found, false);
});

test("bonus bundle: totals, budget and stock", () => {
  const r = cat.calculateBundle({
    items: [{ productName: "ASUS Vivobook" }, { productName: "Logitech Mouse", quantity: 2 }],
    budget: 60000,
  });
  assert.equal(r.total, 58000);
  assert.equal(r.withinBudget, true);
  assert.equal(r.remainingBudget, 2000);

  const over = cat.calculateBundle({ items: [{ productName: "ASUS Vivobook" }, { productName: "Mechanical Keyboard", quantity: 2 }], budget: 60000 });
  assert.equal(over.total, 62000);
  assert.equal(over.exceedsBudgetBy, 2000);

  assert.equal(cat.calculateBundle({ items: [{ productName: "Dell Inspiron" }] }).allInStock, false);
  assert.equal(cat.calculateBundle({ items: [{ productName: "Unknown thing" }] }).ok, false);
});

test("data is never mutated", async () => {
  const { products } = await import("../src/data.js");
  assert.ok(Object.isFrozen(products) && Object.isFrozen(products[0]));
});

test("tools: names, invoke, and Zod validation", async () => {
  const [search, filter, stock, bundle] = createStoreTools();
  assert.deepEqual([search.name, filter.name, stock.name, bundle.name], ["search_product", "filter_products", "check_stock", "calculate_bundle_price"]);
  assert.equal(JSON.parse(await search.invoke({ productName: "MacBook Air" })).product.price, 90000);
  assert.equal(JSON.parse(await filter.invoke({ category: "laptop", maxPrice: 60000, minRamGB: 16 })).count, 2);
  assert.equal(JSON.parse(await stock.invoke({ productName: "Dell Inspiron" })).available, false);
  assert.equal(JSON.parse(await bundle.invoke({ items: [{ productName: "Logitech Mouse", quantity: 3 }] })).total, 4500);

  await assert.rejects(filter.invoke({ category: "laptop", maxPrice: -1 }));
  await assert.rejects(filter.invoke({ category: "laptop", minRamGB: 0 }));
  await assert.rejects(filter.invoke({ category: "laptop", maxPrice: "60000" }));
  await assert.rejects(search.invoke({ productName: "" }));
  await assert.rejects(bundle.invoke({ items: [] }));
  await assert.rejects(bundle.invoke({ items: [{ productName: "Logitech Mouse", quantity: 0 }] }));
});
