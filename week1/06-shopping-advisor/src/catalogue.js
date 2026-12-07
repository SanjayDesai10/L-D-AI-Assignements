/**
 * Deterministic store logic: lookup, filtering, stock and bundle pricing.
 * Filtering/arithmetic happen here in JavaScript; the LLM only recommends and explains.
 */
import { products as defaultProducts } from "./data.js";

export const CURRENCY = "INR";

const CATEGORY_ALIASES = {
  laptop: "laptop",
  laptops: "laptop",
  notebook: "laptop",
  notebooks: "laptop",
  accessory: "accessories",
  accessories: "accessories",
};

/** "16GB" / "16 gb" -> 16; missing or unparsable -> null. */
export function parseRamGB(ram) {
  if (typeof ram !== "string") return null;
  const match = ram.trim().match(/^(\d+(?:\.\d+)?)\s*gb$/i);
  return match ? Number(match[1]) : null;
}

export function normalizeName(name) {
  return String(name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Public view of a product, with explicit units and availability. */
function view(p) {
  const ramGB = parseRamGB(p.ram);
  return {
    name: p.name,
    category: p.category,
    price: p.price,
    currency: CURRENCY,
    ...(ramGB !== null ? { ramGB } : {}),
    stock: p.stock,
    inStock: p.stock > 0,
  };
}

export function createCatalogue(products = defaultProducts) {
  /** Exact normalized match first, then every query word contained in the name. */
  function resolve(productName) {
    const q = normalizeName(productName);
    if (!q) return [];
    const exact = products.filter((p) => normalizeName(p.name) === q);
    if (exact.length) return exact;
    const words = q.split(" ");
    return products.filter((p) => {
      const n = normalizeName(p.name);
      return words.every((w) => n.split(" ").includes(w)) || n.includes(q);
    });
  }

  function notFound(productName) {
    return {
      found: false,
      query: String(productName ?? "").trim(),
      message: "This product is not in the store catalogue.",
      availableProducts: products.map((p) => p.name),
    };
  }

  function ambiguous(productName, matches) {
    return {
      found: false,
      ambiguous: true,
      query: String(productName ?? "").trim(),
      message: "Several products match; ask the user which one they mean.",
      candidates: matches.map((p) => p.name),
    };
  }

  function searchProduct(productName) {
    const matches = resolve(productName);
    if (matches.length === 0) return notFound(productName);
    if (matches.length > 1) return ambiguous(productName, matches);
    return { found: true, source: "store catalogue", product: view(matches[0]) };
  }

  function checkStock(productName) {
    const matches = resolve(productName);
    if (matches.length === 0) return notFound(productName);
    if (matches.length > 1) return ambiguous(productName, matches);
    const p = matches[0];
    return {
      found: true,
      source: "store catalogue",
      name: p.name,
      stock: p.stock,
      available: p.stock > 0,
      status: p.stock > 0 ? "in stock" : "out of stock",
    };
  }

  /**
   * @param {{category: string, maxPrice?: number, minRamGB?: number}} criteria
   * maxPrice is inclusive. With minRamGB, products without a RAM spec are excluded.
   * Out-of-stock products ARE returned (with inStock:false) so the agent can disclose them.
   */
  function filterProducts({ category, maxPrice, minRamGB }) {
    const key = normalizeName(category);
    const canonical = CATEGORY_ALIASES[key] ?? key;
    const categories = [...new Set(products.map((p) => p.category))];
    if (!categories.includes(canonical)) {
      return { found: false, category: key, message: "No such category in the store.", availableCategories: categories };
    }

    const matches = products
      .filter((p) => p.category === canonical)
      .filter((p) => maxPrice === undefined || p.price <= maxPrice)
      .filter((p) => {
        if (minRamGB === undefined) return true;
        const ram = parseRamGB(p.ram);
        return ram !== null && ram >= minRamGB;
      })
      .sort((a, b) => a.price - b.price)
      .map(view);

    return {
      found: true,
      source: "store catalogue",
      criteria: { category: canonical, ...(maxPrice !== undefined && { maxPrice }), ...(minRamGB !== undefined && { minRamGB }) },
      count: matches.length,
      inStockCount: matches.filter((p) => p.inStock).length,
      products: matches,
      note: "Products with inStock:false are out of stock and must not be recommended as purchasable now.",
    };
  }

  /** BONUS: combined price of selected products (with quantities) and budget check. */
  function calculateBundle({ items, budget }) {
    const lines = [];
    const problems = [];
    for (const { productName, quantity = 1 } of items) {
      const matches = resolve(productName);
      if (matches.length !== 1) {
        problems.push(matches.length === 0
          ? { productName, issue: "not found" }
          : { productName, issue: "ambiguous", candidates: matches.map((p) => p.name) });
        continue;
      }
      const p = matches[0];
      lines.push({
        name: p.name,
        unitPrice: p.price,
        quantity,
        lineTotal: p.price * quantity,
        stock: p.stock,
        enoughStock: p.stock >= quantity,
      });
    }

    if (problems.length) {
      return { ok: false, message: "Some items could not be identified; no total calculated.", problems };
    }

    const total = lines.reduce((s, l) => s + l.lineTotal, 0);
    const result = {
      ok: true,
      source: "store catalogue",
      currency: CURRENCY,
      items: lines,
      total,
      allInStock: lines.every((l) => l.enoughStock),
    };
    if (budget !== undefined) {
      result.budget = budget;
      result.withinBudget = total <= budget;
      result.remainingBudget = budget - total >= 0 ? budget - total : 0;
      result.exceedsBudgetBy = total > budget ? total - budget : 0;
    }
    return result;
  }

  return { searchProduct, checkStock, filterProducts, calculateBundle };
}
