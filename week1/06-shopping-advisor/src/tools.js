/**
 * Three required custom tools + one bonus tool, each with tool() and a Zod schema.
 */
import { tool } from "langchain";
import * as z from "zod";
import { createCatalogue } from "./catalogue.js";

const logTool = (name, args, result) =>
  console.log(`[tool] ${name} ${JSON.stringify(args)} -> ${JSON.stringify(result).slice(0, 300)}`);

const productName = z.string().trim().min(1).max(100).describe("Product name as the user wrote it, e.g. 'MacBook Air'");

export function createStoreTools(catalogue = createCatalogue()) {
  const searchProductTool = tool(
    async ({ productName }) => {
      const result = catalogue.searchProduct(productName);
      logTool("search_product", { productName }, result);
      return JSON.stringify(result);
    },
    {
      name: "search_product",
      description:
        "Looks up ONE product in OUR store catalogue by name and returns its store price (INR), category, RAM and stock. Use for 'price of X' or details about a named product. Returns found:false (not found or ambiguous with candidates) when it cannot identify exactly one product.",
      schema: z.object({ productName }),
    },
  );

  const filterProductsTool = tool(
    async (args) => {
      const result = catalogue.filterProducts(args);
      logTool("filter_products", args, result);
      return JSON.stringify(result);
    },
    {
      name: "filter_products",
      description:
        "Lists OUR store products in a category (e.g. 'laptop', 'accessories'), optionally with a maximum price in INR (inclusive) and a minimum RAM in GB. Results include out-of-stock items with inStock:false. Use for budget- or spec-based recommendations.",
      schema: z.object({
        category: z.string().trim().min(1).max(50).describe("Product category: 'laptop' or 'accessories'"),
        maxPrice: z.number().nonnegative().max(1e9).optional().describe("Maximum price in INR, inclusive"),
        minRamGB: z.number().positive().max(1024).optional().describe("Minimum RAM in GB, e.g. 16"),
      }),
    },
  );

  const checkStockTool = tool(
    async ({ productName }) => {
      const result = catalogue.checkStock(productName);
      logTool("check_stock", { productName }, result);
      return JSON.stringify(result);
    },
    {
      name: "check_stock",
      description: "Checks whether ONE product is currently available in OUR store and how many units are in stock.",
      schema: z.object({ productName }),
    },
  );

  const bundleTool = tool(
    async (args) => {
      const result = catalogue.calculateBundle(args);
      logTool("calculate_bundle_price", args, result);
      return JSON.stringify(result);
    },
    {
      name: "calculate_bundle_price",
      description:
        "Calculates the exact combined store price of several selected products (with quantities) and, if a budget is given, whether it fits. Use whenever you suggest a combination of products, e.g. laptop + accessories within a budget.",
      schema: z.object({
        items: z
          .array(
            z.object({
              productName,
              quantity: z.number().int().min(1).max(100).optional().describe("Units, default 1"),
            }),
          )
          .min(1)
          .max(20),
        budget: z.number().nonnegative().max(1e9).optional().describe("User's total budget in INR"),
      }),
    },
  );

  return [searchProductTool, filterProductsTool, checkStockTool, bundleTool];
}
