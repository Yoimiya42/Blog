/**
 * Old cinema tickets were colour-coded stock. Here the paper says which part of
 * the world a film comes from (Issue #231). The colours are in tickets.css.
 */
const STOCKS = [
  {
    id: "zh",
    label: "华语",
    countries: ["中国", "中国香港", "中国台湾", "中国澳门", "新加坡"],
  },
  { id: "ea", label: "日韩", countries: ["日本", "韩国"] },
  {
    id: "en",
    label: "英美",
    countries: ["美国", "英国", "澳大利亚", "加拿大", "爱尔兰", "新西兰"],
  },
] as const;

const REST = { id: "eu", label: "欧陆与其他" } as const;

export interface Stock {
  id: "zh" | "ea" | "en" | "eu" | "none";
  label: string;
}

/** The main country stands first in the line (`toCountryLine`). */
export function mainCountry(country: string): string {
  return country.split("/")[0].trim();
}

export function stockOf(country: string): Stock {
  const main = mainCountry(country);
  if (main === "") return { id: "none", label: "" };

  return (
    STOCKS.find(({ countries }) =>
      (countries as readonly string[]).includes(main),
    ) ?? REST
  );
}
