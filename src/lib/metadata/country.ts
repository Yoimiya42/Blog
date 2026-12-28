/** Regions that Chinese film catalogues name with their country. */
const OWN_LABELS: Record<string, string> = {
  CN: "中国",
  HK: "中国香港",
  MO: "中国澳门",
  TW: "中国台湾",
  SU: "苏联",
  CS: "捷克斯洛伐克",
  YU: "南斯拉夫",
  DD: "东德",
};

const chinese = new Intl.DisplayNames(["zh-Hans"], {
  type: "region",
  fallback: "none",
});

/** `KR` as 韩国. Text that is no code stays as it is: some records hold names. */
function toCountry(value: string): string {
  if (!/^[A-Z]{2}$/.test(value)) return value;
  return OWN_LABELS[value] ?? chinese.of(value) ?? value;
}

/** The main country first and the ones that shared the cost after it. */
export function toCountryLine(values: string[]): string {
  return [...new Set(values.map(toCountry))].slice(0, 3).join(" / ");
}
