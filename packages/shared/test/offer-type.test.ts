import { describe, expect, it } from "vitest";
import { parseOfferType } from "../src/normalize/offer-type";

describe("parseOfferType", () => {
  it.each([
    ["20% Discount on total bill", { offerType: "percent", value: 20 }],
    ["24 Months 0% interest Extended Settlement Plan for Any One transaction", { offerType: "installment", value: 24 }],
    ["Rs. 5,000 off on bills above Rs. 25,000", { offerType: "fixed", value: 5000 }],
    ["LKR 1000 discount on your first order", { offerType: "fixed", value: 1000 }],
    ["Buy 1 Get 1 free on pizzas", { offerType: "bogo" }],
    ["0% interest installment plans up to 24 months", { offerType: "installment", value: 24 }],
    ["12 months 0% installment plan", { offerType: "installment", value: 12 }],
    ["Easy payment plans available", { offerType: "installment" }],
    ["10% cashback on fuel", { offerType: "cashback", value: 10 }],
    [
      "Up to 50% off on selected jewellery items + Up to 12 Months 0% Installments at Ashadi Jewellers",
      { offerType: "percent", value: 50 },
    ],
    ["Flash Offer", { offerType: "other" }],
    [null, { offerType: "other" }],
  ] as const)("%s", (input, expected) => {
    expect(parseOfferType(input)).toEqual(expected);
  });
});
