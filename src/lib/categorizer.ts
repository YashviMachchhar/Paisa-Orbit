import { CategoryName } from "./types";

interface CategoryRule {
  category: CategoryName;
  keywords: RegExp;
}

const RULES: CategoryRule[] = [
  {
    category: "Self-Transfer",
    keywords:
      /\b(self\s*transfer|own\s*account|internal\s*transfer|to\s*self|from\s*self|sweep\s*in|sweep\s*out|neft\s*self|imps\s*own)\b/i,
  },
  {
    category: "Credit Card Bill",
    keywords:
      /\b(credit\s*card|cred\.?club|cred\s*pay|cc\s*bill|hdfc\s*card|icici\s*card|sbi\s*card|axis\s*card|amex\s*bill|billdesk\s*cc|card\s*payment)\b/i,
  },
  {
    category: "Investments & SIP",
    keywords:
      /\b(zerodha|groww|kuvera|coin\s*by\s*zerodha|sip|mutual\s*fund|iccl|indian\s*clearing|bse\s*star|cams|kfintech|smallcase|etmoney|indmoney|ppf|nps|epf|sgb|sovereign\s*gold|nifty\s*50|index\s*fund|rd\s*installment|fd\s*booking)\b/i,
  },
  {
    category: "Salary & Income",
    keywords:
      /\b(salary|payroll|sal\s*credit|stipend|dividend|interest\s*credit|int\.?\s*pd|reimbursement|freelance|consulting\s*fee|bonus)\b/i,
  },
  {
    category: "Rent & Housing",
    keywords:
      /\b(rent|nobroker|mygate|adda\s*maintenance|society\s*maint|housing|landlord|lease)\b/i,
  },
  {
    category: "Subscriptions",
    keywords:
      /\b(netflix|spotify|amazon\s*prime|youtube\s*premium|hotstar|disney\+|apple\.com\/bill|icloud|google\s*one|chatgpt|openai|adobe|microsoft\s*365|linkedin|cult\.?fit|curefit|sony\s*liv|zee5)\b/i,
  },
  {
    category: "Food & Dining",
    keywords:
      /\b(swiggy|zomato|starbucks|third\s*wave|blue\s*tokai|cafe|coffee|restaurant|mcdonald|dominos|pizza|kfc|burger\s*king|haldiram|barbeque|bikanervala|chai|biryani|bakery|dining|eatsure)\b/i,
  },
  {
    category: "Groceries",
    keywords:
      /\b(bigbasket|blinkit|zepto|instamart|dmart|d-mart|reliance\s*smart|nature'?s\s*basket|supermarket|kirana|milkbasket|bbdaily|more\s*retail|spencer|star\s*bazaar|grocer)\b/i,
  },
  {
    category: "Utilities & Bills",
    keywords:
      /\b(bescom|tata\s*power|adani\s*elec|msedcl|cesc|mahavitaran|mahanagar\s*gas|igl|airtel|jio|vodafone|vi\s*postpaid|bsnl|act\s*fibernet|broadband|electricity|water\s*bill|indane|bharat\s*gas|hp\s*gas|fastag|recharge|dth)\b/i,
  },
  {
    category: "Transport & Fuel",
    keywords:
      /\b(uber|ola|rapido|namma\s*yatri|metro|bmrcl|dmrc|mmrda|indian\s*oil|iocl|bpcl|hpcl|bharat\s*petroleum|shell\s*fuel|petrol|diesel|fuel|parking|toll|cab)\b/i,
  },
  {
    category: "Health & Medical",
    keywords:
      /\b(apollo|pharmeasy|1mg|tata\s*1mg|netmeds|medplus|hospital|clinic|diagnostic|lal\s*path|thyrocare|practo|dental|pharmacy|medical|chemist)\b/i,
  },
  {
    category: "Travel",
    keywords:
      /\b(indigo|air\s*india|vistara|akasa|spicejet|irctc|makemytrip|goibibo|cleartrip|ixigo|redbus|abhibus|hotel|oyo|airbnb|taj\s*hotel|flight|railway)\b/i,
  },
  {
    category: "Education",
    keywords:
      /\b(udemy|coursera|upgard|scaler|unacademy|kindle|crossword|bookstore|school|college|tuition|exam\s*fee|certification)\b/i,
  },
  {
    category: "Entertainment",
    keywords:
      /\b(bookmyshow|pvr|inox|cinepolis|steam|playstation|xbox|gaming|concert|bowling|amusement)\b/i,
  },
  {
    category: "Shopping",
    keywords:
      /\b(amazon|flipkart|myntra|ajio|nykaa|decathlon|ikea|uniqlo|zara|croma|reliance\s*digital|apple\s*store|meesho|tatacliq|lenskart|westside|pantaloons)\b/i,
  },
];

export function categorizeByRules(
  description: string,
  debit: number,
  credit: number,
): CategoryName {
  const text = description.trim();

  for (const rule of RULES) {
    if (rule.keywords.test(text)) {
      if (rule.category === "Salary & Income" && debit > 0 && credit === 0) {
        continue;
      }
      return rule.category;
    }
  }

  if (credit > 0 && debit === 0) {
    if (/\b(neft|imps|rtgs|ach|ecs|credit)\b/i.test(text)) {
      return "Salary & Income";
    }
  }

  return "Other";
}

export function isExcludedExpenseCategory(category: CategoryName): boolean {
  return category === "Self-Transfer" || category === "Credit Card Bill";
}

export function isInvestmentCategory(category: CategoryName): boolean {
  return category === "Investments & SIP";
}

export function extractMerchantName(description: string): string {
  const raw = description.trim();
  if (!raw) return "Unknown";

  const knownMerchants: Array<[RegExp, string]> = [
    [/swiggy/i, "Swiggy"],
    [/zomato/i, "Zomato"],
    [/blinkit/i, "Blinkit"],
    [/zepto/i, "Zepto"],
    [/bigbasket|bbdaily/i, "BigBasket"],
    [/dmart|d-mart/i, "DMart"],
    [/zerodha|coin/i, "Zerodha Coin"],
    [/groww/i, "Groww"],
    [/kuvera/i, "Kuvera"],
    [/iccl|bse\s*star/i, "Mutual Fund SIP"],
    [/cred/i, "CRED"],
    [/uber/i, "Uber"],
    [/ola/i, "Ola"],
    [/rapido/i, "Rapido"],
    [/amazon\s*prime/i, "Amazon Prime"],
    [/amazon/i, "Amazon"],
    [/flipkart/i, "Flipkart"],
    [/myntra/i, "Myntra"],
    [/netflix/i, "Netflix"],
    [/spotify/i, "Spotify"],
    [/youtube/i, "YouTube Premium"],
    [/hotstar|disney/i, "Disney+ Hotstar"],
    [/cult\.?fit|curefit/i, "Cult.fit"],
    [/airtel/i, "Airtel"],
    [/jio/i, "Jio"],
    [/bescom/i, "BESCOM"],
    [/tata\s*power/i, "Tata Power"],
    [/act\s*fibernet/i, "ACT Fibernet"],
    [/indigo/i, "IndiGo"],
    [/irctc/i, "IRCTC"],
    [/makemytrip/i, "MakeMyTrip"],
    [/apollo/i, "Apollo Pharmacy"],
    [/1mg/i, "Tata 1mg"],
    [/starbucks/i, "Starbucks"],
    [/third\s*wave/i, "Third Wave Coffee"],
    [/bookmyshow/i, "BookMyShow"],
    [/decathlon/i, "Decathlon"],
    [/nobroker/i, "NoBroker Rent"],
    [/shell|indian\s*oil|iocl|bpcl|hpcl/i, "Fuel Station"],
    [/salary|payroll/i, "Employer Payroll"],
  ];

  for (const [pattern, label] of knownMerchants) {
    if (pattern.test(raw)) return label;
  }

  // Strip UPI/NEFT/IMPS boilerplate
  const parts = raw
    .replace(/^(UPI|NEFT|IMPS|RTGS|POS|ATM|ACH)[-/:\s]+/i, "")
    .split(/[/|-]/)
    .map((p) => p.trim())
    .filter((p) => p.length > 2 && !/^\d+$/.test(p) && !/^(DR|CR|IN|UPI|PAY)$/i.test(p));

  const candidate = parts[0] || raw;
  const cleaned = candidate.replace(/\b\d{6,}\b/g, "").trim();
  if (!cleaned) return "Bank Entry";

  return cleaned
    .slice(0, 28)
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
