import { describe, expect, it } from "vitest";
import { parseCategory } from "../src/normalize/category";

describe("parseCategory", () => {
  it.each([
    ["Sincere Healthcare Group IVF packages", "health"],
    ["Sky Suites Airport Lounge access", "travel"],
    ["King Power Duty Free", "fashion"],
    ["Six Star Foot Massage Center", "leisure"],
    ["High tea platter at Sponge Pastry", "dining"],
    ["hotels", "hotels"],
    ["Dining", "dining"],
    ["Dining & Restaurants", "dining"],
    ["Supermarkets", "supermarket"],
    ["Keells Super", "supermarket"],
    ["Cargills Food City", "supermarket"],
    ["Hotels & Resorts", "hotels"],
    ["20% Discount on Double & Triple room bookings", "hotels"],
    ["Lunch & dinner buffet at Cinnamon Grand hotel", "dining"],
    ["Clothing & Fashion", "fashion"],
    ["Jewellery", "fashion"],
    ["Electronics & Appliances", "electronics"],
    ["Abans showrooms", "electronics"],
    ["Furniture", "home"],
    ["Hospitals & Healthcare", "health"],
    ["Travel & Airlines", "travel"],
    ["Spa & Salon", "leisure"],
    ["Online shopping on Daraz", "online"],
    ["Fuel", "fuel"],
    ["Vehicle service & tyres", "automotive"],
    ["Education", "other"],
  ])("%s -> %s", (input, expected) => {
    expect(parseCategory(input)).toBe(expected);
  });

  it("returns other for empty input", () => {
    expect(parseCategory("")).toBe("other");
    expect(parseCategory(null)).toBe("other");
  });
});
